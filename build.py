#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 lunar.min.js 与 data.json 内联进 template.html，输出单文件网页（含局域网访问二维码）"""
import json
import os
import socket
import subprocess

HERE = os.path.dirname(os.path.abspath(__file__))
PORT = os.environ.get('ALMANAC_PORT', '8799')
OUT_NAME = os.environ.get('ALMANAC_OUT', 'index.html')
WRITE_QR_PNG = os.environ.get('ALMANAC_WRITE_QR_PNG', '0') == '1'


def lan_ip():
    """本机局域网 IP（Wi-Fi 优先）"""
    for iface in ('en0', 'en1'):
        try:
            out = subprocess.check_output(['ipconfig', 'getifaddr', iface],
                                          text=True, stderr=subprocess.DEVNULL).strip()
            if out:
                return out
        except Exception:
            pass
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(('223.5.5.5', 80))
        return s.getsockname()[0]
    except Exception:
        return '127.0.0.1'
    finally:
        s.close()


def local_name():
    """Bonjour 名称（不随 IP 变，iOS 可解析）"""
    try:
        n = subprocess.check_output(['scutil', '--get', 'LocalHostName'],
                                    text=True).strip()
        if n:
            return n
    except Exception:
        pass
    return socket.gethostname().split('.')[0]


# 部署到公网/GitHub Pages/NAS 时用 ALMANAC_URL 覆盖二维码指向的地址（不探测本机内网 IP）
url = os.environ.get('ALMANAC_URL') or f'http://{lan_ip()}:{PORT}/'
alt = '' if os.environ.get('ALMANAC_URL') else f'http://{local_name().lower()}.local:{PORT}/'

qr_svg = ''
try:
    import qrcode
    import qrcode.image.svg
    img = qrcode.make(url, image_factory=qrcode.image.svg.SvgPathImage, box_size=10, border=2)
    raw = img.to_string().decode('utf-8')
    qr_svg = raw[raw.index('<svg'):]
    if WRITE_QR_PNG:
        qrcode.make(url, box_size=10, border=3).save(os.path.join(HERE, 'qr-access.png'))
except Exception as e:  # 二维码失败不影响页面
    print('二维码生成跳过（可选依赖 qrcode 未安装）:', e)

tpl = open(os.path.join(HERE, 'template.html'), encoding='utf-8').read()
data = open(os.path.join(HERE, 'data.json'), encoding='utf-8').read()
json.loads(data)  # 校验

# 手工维护的放假表（holidays.json），补 lunar-javascript 那张只到 2026 年的表。
# 以「_」开头的键是给人看的说明，剔掉；格式不对的条目直接丢弃，不让页面开不了。
hol_path = os.path.join(HERE, 'holidays.json')
hol = {}
try:
    raw_hol = json.load(open(hol_path, encoding='utf-8'))
    if not isinstance(raw_hol, dict):
        raise ValueError('顶层不是对象')
    for k, v in raw_hol.items():
        if k.startswith('_'):
            continue
        if (isinstance(v, list) and len(v) >= 2 and isinstance(v[0], str)
                and not isinstance(v[1], bool) and isinstance(v[1], int)):
            hol[k] = [v[0], 1 if v[1] else 0]
        else:
            print('放假表里有条目格式不对，已忽略：%r -> %r' % (k, v))
except FileNotFoundError:
    pass
except (ValueError, OSError) as e:
    print('节假日表读取失败（继续，不影响页面）：%s' % e)
print('手工放假表：%d 条' % len(hol))
# 历法推算库：lunar-javascript，与 gen_data.py 用的 lunar-python 同作者同源，
# 两边输出已逐字段比对一致（1096 天 × 33 字段零差异）
lunar = open(os.path.join(HERE, 'vendor', 'lunar.min.js'), encoding='utf-8').read()
# 命理引擎：命主档案、四柱十神、命理神煞、大运流年、结合生辰的择日
mingli = open(os.path.join(HERE, 'js', 'mingli.js'), encoding='utf-8').read()
# 解读层：把命盘翻译成人话 + 合婚/起名/号码/择时（同为本机推算，不联网）
reading = open(os.path.join(HERE, 'js', 'reading.js'), encoding='utf-8').read()

html = (tpl.replace('__LUNAR__', lunar)
           .replace('__MINGLI__', mingli)
           .replace('__READING__', reading)
           .replace('__DATA__', data)
           .replace('__HOLIDAYS__', json.dumps(hol, ensure_ascii=False, separators=(',', ':')))
           .replace('__QR__', qr_svg)
           .replace('__URL__', url))

path = os.path.join(HERE, OUT_NAME)
with open(path, 'w', encoding='utf-8') as f:
    f.write(html)

print(f'已生成 {path}  {os.path.getsize(path)/1024:.0f} KB')
print(f'访问地址：{url}')
if alt:
    print(f'（备用地址）{alt}')
