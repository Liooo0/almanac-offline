#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""生成前端算不出来的那部分数据（data.json）。

页面其余历法字段（农历、干支、节气、建除、值神、冲煞、星宿、吉时、宜忌、
方位、九星……）全部由前端 lunar-javascript 实时推算——两者同源，输出逐字段
一致（见 README「数据口径」）。这里只预生成两样：

  1. `lv` —— 1900-2099 每天「宜忌等第(0-3) + 是否德日(0/1)」，来自 cnlunar
     的港式口径（《协纪辨方书》体例）。前端复现不了，故预生成。
     编码：chr(48 + lv*2 + de)，一个字符一天，按 `start` 起算的天数索引取用。

  2. `items` —— 全范围宜事词频，供「要办的事」下拉按常见度排序。

跑一次约 50 秒（7 秒等第 + 42 秒词频），生成后长期有效。
"""
import collections
import datetime
import json
import os
import time

import cnlunar
from lunar_python import Solar

START = datetime.date(1900, 1, 1)
END = datetime.date(2099, 12, 31)          # cnlunar 到 2099 为止（2100 会 IndexError）

HERE = os.path.dirname(os.path.abspath(__file__))


def main():
    total = (END - START).days + 1
    print(f'生成 {START} ~ {END}（{total} 天）…')

    lv_chars = []
    items = collections.Counter()
    d = START
    t0 = time.time()
    while d <= END:
        # —— 宜忌等第 / 德日（cnlunar 港式口径）——
        lv, de = 1, 0
        try:
            a = cnlunar.Lunar(datetime.datetime(d.year, d.month, d.day), godType='8char')
            lv = a.getTodayThingLevel()
            de = 1 if a.isDe else 0
        except Exception:
            pass                                   # 个别日期算不出就退回默认等第
        lv_chars.append(chr(48 + (lv & 3) * 2 + (de & 1)))

        # —— 宜事词频（与页面「宜」列同源：lunar-python）——
        try:
            yi = Solar.fromYmd(d.year, d.month, d.day).getLunar().getDayYi()
            for x in yi:
                if x not in ('诸事不宜', '馀事勿取', '无'):
                    items[x] += 1
        except Exception:
            pass

        done = (d - START).days + 1
        if done % 10000 == 0:
            print(f'  {done}/{total}  {time.time()-t0:.0f}s')
        d += datetime.timedelta(days=1)

    data = {
        'start': START.isoformat(),
        'end': END.isoformat(),
        'lv': ''.join(lv_chars),
        'items': dict(items),
    }
    path = os.path.join(HERE, 'data.json')
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))

    print(f'\n生成完毕 -> {path}  {os.path.getsize(path)/1024:.0f} KB  （{time.time()-t0:.0f}s）')
    print(f'宜事词条 {len(items)} 个，最常见：'
          + '、'.join(f'{k}{v}' for k, v in items.most_common(8)))


if __name__ == '__main__':
    main()
