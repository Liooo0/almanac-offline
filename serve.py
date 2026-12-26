#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""择吉万年历 · 局域网服务

两件事：
  1. 发页面（页面是全静态的，历法推算全在浏览器里算完）
  2. 跨设备同步命主档案的唯一接口 /api/profiles

除了标准库什么都不 import，Docker 镜像里不需要 pip install。

    python3 serve.py                      # http://0.0.0.0:8799/
    ALMANAC_PORT=9000 python3 serve.py    # 换端口
    ALMANAC_DATA=/data python3 serve.py    # 档案存哪（容器里挂个可写目录）

发文件做了两件事：
  · 文本类走 gzip 即时压缩（页面 501 KB → 约 149 KB），压好的字节按 mtime 缓存
  · 带 ETag，浏览器第二次来只回 304（几百字节），不用重下 149 KB
"""
import gzip
import http.server
import json
import os
import socketserver
import threading
import time
import urllib.parse

ROOT = os.path.dirname(os.path.abspath(__file__))

# 容器里文件可能被改名成 index.html（中文名过 File Station 偶尔会被转码），
# 所以指名的文件不存在时自动认一遍，指哪份发哪份。
PAGE = os.environ.get('ALMANAC_PAGE', '择吉万年历.html')
if not os.path.isfile(os.path.join(ROOT, PAGE)):
    for _cand in ('择吉万年历.html', 'index.html'):
        if os.path.isfile(os.path.join(ROOT, _cand)):
            PAGE = _cand
            break

HOST = os.environ.get('ALMANAC_HOST', '0.0.0.0')
PORT = int(os.environ.get('ALMANAC_PORT', '8799'))
DATA_DIR = os.environ.get('ALMANAC_DATA', os.path.join(ROOT, 'data'))
STORE = os.path.join(DATA_DIR, 'profiles.json')

# 值得压的 MIME 前缀
GZ_TYPES = ('text/', 'application/json', 'application/javascript',
            'application/xml', 'image/svg')
GZ_MIN = 1024                       # 小于 1 KB 就别压了

_gz_cache = {}                      # fs_path -> ((mtime, size), body)
_lock = threading.Lock()
_store_lock = threading.Lock()

TOMB_KEEP_DAYS = 180                # 删除标记保留多久
MAX_BODY = 2 * 1024 * 1024


# ══════════════════════════════════════════════════════════════════════════
#  命主档案的存储与合并
# ══════════════════════════════════════════════════════════════════════════
#
# 存储格式：
#   { "rev": 12,
#     "profiles":   [ {id, name, date, time, gender, updatedAt}, ... ],
#     "tombstones": { "<id>": <删掉的时间戳>, ... },
#     "favs":       [ "2026-10-01", ... ],           # 标记的日子
#     "favStamps":  { "2026-10-01": <最后动过的时间戳>, ... } }
#
# 合并规则只有一条：**同一条内容，时间戳大的赢**。
#   · 档案：靠 id 认人，删除靠墓碑（tombstone），否则在 A 设备删掉的人会被
#     B 设备上的旧副本「复活」。
#   · 收藏：按日期逐条比 favStamps，取消收藏也更新时间戳，所以不需要墓碑。
#
# 合并放在服务端做，是因为它手上的副本一定是「所有设备里最全的那个」；
# 让客户端自己合，两台同时改就会各说各话。

def _now_ms():
    return int(time.time() * 1000)


def load_store():
    try:
        with open(STORE, encoding='utf-8') as f:
            d = json.load(f)
        if not isinstance(d, dict):
            raise ValueError('not an object')
    except (OSError, ValueError):
        return {'rev': 0, 'profiles': [], 'tombstones': {}, 'favs': [], 'favStamps': {}}
    d.setdefault('rev', 0)
    if not isinstance(d.get('profiles'), list):
        d['profiles'] = []
    if not isinstance(d.get('tombstones'), dict):
        d['tombstones'] = {}
    if not isinstance(d.get('favs'), list):
        d['favs'] = []
    if not isinstance(d.get('favStamps'), dict):
        d['favStamps'] = {}
    return d


def _fav_view(favs, stamps):
    """把「收藏了哪些天」+「每天最后动过的时间」整理成两份能直接查的表。"""
    on = set(x for x in (favs or []) if isinstance(x, str))
    st = {k: v for k, v in (stamps or {}).items()
          if isinstance(k, str) and isinstance(v, (int, float)) and not isinstance(v, bool)}
    return on, st


def _fav_state(on, st, day):
    """某一边对这一天的意见：(收了没, 时间戳)；没意见就是 (None, 0)。"""
    if day in on:
        return True, st.get(day, 0)
    if day in st:
        return False, st[day]      # 取消收藏也留时间戳，所以「取消」这件事传得出去
    return None, 0


def merge_favs(a, b):
    """逐天按时间戳取新的那份。

    收藏不需要墓碑：取消收藏时把时间戳一起更新，本身就是一条「明确的否定」。
    这跟档案不一样——档案删掉了就没对象可挂时间戳，所以才要墓碑。
    """
    a_on, a_st = a
    b_on, b_st = b
    out_on, out_st = {}, {}
    for day in set(a_on) | set(a_st) | set(b_on) | set(b_st):
        sa, ta = _fav_state(a_on, a_st, day)
        sb, tb = _fav_state(b_on, b_st, day)
        if sa is None and sb is None:
            continue
        if sa is None:
            keep, t = sb, tb
        elif sb is None:
            keep, t = sa, ta
        else:
            keep, t = (sa, ta) if ta >= tb else (sb, tb)
        out_st[day] = t
        if keep:
            out_on[day] = True
    # 「取消收藏」的旧记录定期清掉，跟墓碑一个规矩
    cutoff = _now_ms() - TOMB_KEEP_DAYS * 86400000
    out_st = {k: v for k, v in out_st.items() if k in out_on or (v or 0) >= cutoff}
    return sorted(out_on), out_st


def merge_store(store, incoming):
    if not isinstance(incoming, dict):
        incoming = {}

    by_id = {}
    for p in list(store.get('profiles') or []) + list(incoming.get('profiles') or []):
        if not isinstance(p, dict):
            continue
        pid = p.get('id')
        if not pid:
            continue
        cur = by_id.get(pid)
        if cur is None or (p.get('updatedAt') or 0) > (cur.get('updatedAt') or 0):
            by_id[pid] = p

    tomb = dict(store.get('tombstones') or {})
    for k, v in (incoming.get('tombstones') or {}).items():
        if (v or 0) > (tomb.get(k) or 0):
            tomb[k] = v

    # 墓碑比档案新 → 这条是被删掉的
    live = [p for pid, p in by_id.items()
            if (tomb.get(pid) or 0) <= (p.get('updatedAt') or 0)]

    # 老墓碑定期清掉，不然文件只涨不消
    cutoff = _now_ms() - TOMB_KEEP_DAYS * 86400000
    tomb = {k: v for k, v in tomb.items() if (v or 0) >= cutoff}

    favs, fav_st = merge_favs(_fav_view(store.get('favs'), store.get('favStamps')),
                              _fav_view(incoming.get('favs'), incoming.get('favStamps')))

    live.sort(key=lambda p: (p.get('updatedAt') or 0, str(p.get('name') or '')))
    return {'rev': int(store.get('rev') or 0) + 1,
            'profiles': live, 'tombstones': tomb,
            'favs': favs, 'favStamps': fav_st, 'updatedAt': _now_ms()}


def save_store(store):
    """先写临时文件再 rename —— 中途断电也不会留下半个 JSON。"""
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = STORE + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(store, f, ensure_ascii=False, indent=1)
    os.replace(tmp, STORE)


# ══════════════════════════════════════════════════════════════════════════

class Handler(http.server.SimpleHTTPRequestHandler):
    server_version = 'almanac/3'

    # 页面里有 <meta charset>，但响应头里也写明更保险（头优先于 meta）
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.html': 'text/html; charset=utf-8',
        '.js': 'application/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    # ---------- 路由 ----------
    def do_GET(self):
        self._head = False
        self._dispatch()

    def do_HEAD(self):
        self._head = True
        self._dispatch()

    def do_POST(self):
        if urllib.parse.urlparse(self.path).path == '/api/profiles':
            return self.api_profiles_post()
        self.send_error(404, 'Not Found')

    def do_OPTIONS(self):
        # 页面在 nginx 上、接口在 8799 上，属于跨域，POST JSON 前会先来一发预检
        self.send_response(204)
        self._cors()
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Max-Age', '86400')
        self.end_headers()

    def _dispatch(self):
        path = urllib.parse.unquote(urllib.parse.urlparse(self.path).path)
        if path == '/api/profiles':
            return self.api_profiles_get()
        if path.startswith('/api/'):
            return self.send_error(404, 'No such API')
        if path in ('', '/', '/index.html'):
            path = '/' + PAGE
        if self.serve_gzip(path):
            return
        self.path = path
        return super().do_HEAD() if self._head else super().do_GET()

    # ---------- 接口 ----------
    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')

    def send_json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self._api = True
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self._cors()
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if not getattr(self, '_head', False):
            self.wfile.write(body)

    def api_profiles_get(self):
        with _store_lock:
            store = load_store()
        return self.send_json(store)

    def api_profiles_post(self):
        try:
            n = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            return self.send_json({'error': 'bad Content-Length'}, 400)
        if n > MAX_BODY:
            return self.send_json({'error': 'too large'}, 413)
        try:
            incoming = json.loads(self.rfile.read(n).decode('utf-8')) if n else {}
        except (ValueError, UnicodeDecodeError) as e:
            return self.send_json({'error': 'bad json: %s' % e}, 400)

        with _store_lock:
            old = load_store()
            store = merge_store(old, incoming)
            # 客户端每次打开页面都会推一次，绝大多数时候推上来的东西早就有了。
            # 内容没变就别写盘 —— 少一次无谓的磁盘写入，文件也不至于被反复改时间戳。
            if (store['profiles'] != old.get('profiles')
                    or store['tombstones'] != old.get('tombstones')
                    or store['favs'] != old.get('favs')
                    or store['favStamps'] != old.get('favStamps')):
                try:
                    save_store(store)
                except OSError as e:
                    return self.send_json({'error': 'write failed: %s' % e}, 500)
            else:
                store = old
        return self.send_json(store)

    # ---------- gzip + ETag ----------
    def serve_gzip(self, urlpath):
        """返回 True 表示响应已发完；False 表示交给父类按原样发。"""
        fs_path = self.translate_path(urlpath)
        if not os.path.isfile(fs_path):
            return False
        ctype = self.guess_type(fs_path)
        if not any(ctype.startswith(t) for t in GZ_TYPES):
            return False
        try:
            st = os.stat(fs_path)
        except OSError:
            return False

        etag = '"%x-%x"' % (int(st.st_mtime), st.st_size)
        if self.headers.get('If-None-Match') == etag:
            self.send_response(304)
            self.send_header('ETag', etag)
            self.end_headers()
            return True

        if st.st_size < GZ_MIN:
            return False
        if 'gzip' not in self.headers.get('Accept-Encoding', '').lower():
            return False

        key = (st.st_mtime, st.st_size)
        with _lock:
            hit = _gz_cache.get(fs_path)
        if hit and hit[0] == key:
            body = hit[1]
        else:
            try:
                with open(fs_path, 'rb') as f:
                    raw = f.read()
            except OSError:
                return False
            body = gzip.compress(raw, 6)
            if len(body) >= len(raw):        # 压不动就别压
                return False
            with _lock:
                _gz_cache[fs_path] = (key, body)

        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Encoding', 'gzip')
        self.send_header('Vary', 'Accept-Encoding')
        self.send_header('ETag', etag)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if not self._head:
            self.wfile.write(body)
        return True

    # ---------- 收尾 ----------
    def list_directory(self, path):
        self.send_error(403, 'Forbidden')      # 不列目录
        return None

    def end_headers(self):
        # 档案接口绝不能缓存，不然改动看不见
        self.send_header('Cache-Control', 'no-store' if getattr(self, '_api', False) else 'no-cache')
        self._api = False
        super().end_headers()

    def log_message(self, fmt, *args):
        if os.environ.get('ALMANAC_QUIET'):
            return
        super().log_message(fmt, *args)


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == '__main__':
    if not os.path.isfile(os.path.join(ROOT, PAGE)):
        # 早说清楚，省得容器起来了却只回 404，还得去猜
        try:
            have = ', '.join(sorted(os.listdir(ROOT)))
        except OSError as e:
            have = '(目录都读不到: %s)' % e
        print('!! 找不到页面文件：%s\n   目录 %s 里有：%s\n'
              '   用 ALMANAC_PAGE=<文件名> 指定，或把文件放进去。' % (PAGE, ROOT, have),
              flush=True)
    else:
        print('页面：%s（%.0f KB）' % (PAGE, os.path.getsize(os.path.join(ROOT, PAGE)) / 1024),
              flush=True)

    n = len(load_store().get('profiles') or [])
    print('档案库：%s（%d 人）' % (STORE, n), flush=True)
    if not os.access(DATA_DIR if os.path.isdir(DATA_DIR) else ROOT, os.W_OK):
        print('!! %s 不可写，同步会失败 —— 容器里要挂一个可写目录给它。' % DATA_DIR, flush=True)

    print('serving http://%s:%d/' % (HOST, PORT), flush=True)
    Server((HOST, PORT), Handler).serve_forever()
