# 📅 Almanac Offline — 纯离线择吉万年历（1900–2099）

[![CI](https://github.com/Liooo0/almanac-offline/actions/workflows/ci.yml/badge.svg)](https://github.com/Liooo0/almanac-offline/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-0f766e?style=flat-square)](https://liooo0.github.io/almanac-offline/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

单文件纯离线中国传统黄历与择吉万年历：**覆盖 1900–2099 全 200 年**，无广告、无跟踪、生辰档案仅存本地浏览器（或自托管局域网同步），支持在线直接体验、双击本地 HTML 使用及 Docker 零依赖部署。

> 👉 **在线直接使用（GitHub Pages）**：[https://liooo0.github.io/almanac-offline/](https://liooo0.github.io/almanac-offline/)

---

## 核心特性

- **200 年全量历法（1900–2099）**：前端基于 `lunar-javascript` 实时推算（曾与 Python `lunar-python` 逐字段比对 **1,096 天 × 33 字段零差异**）；无法前端复现的宜忌等第位串打包为 **73 KB**（gzip 后 9 KB），三层缓存 + `requestIdleCallback` 预热，切换页签 ~4 ms。
- **零联网、隐私优先**：所有生辰档案与择日筛选均在浏览器本地 `localStorage` 计算完成，**绝不上传任何第三方服务器或大模型**。
- **择吉 + 命理规则引擎（`js/mingli.js` & `js/reading.js`）**：四柱十神、命理神煞、大运流年、结合生辰硬排除/加权择日、13 时辰择时打分、合婚/起名/81 数理、公农历生日提醒。
- **智能 `.ics` 日历导出**：将公历/农历生日（含闰月、除夕、2 月 29 日边界处理）及收藏吉日展开为未来 10 年单次事件，一键导入 Apple / Google / 系统日历。
- **可选零依赖局域网同步服务（`serve.py` + Docker）**：纯 Python 标准库提供 gzip + ETag 304 静态托管及 `/api/profiles` LWW（带 tombstone 防删后复活）跨设备同步接口。

---

## 快速开始

### 方式一：直接打开单文件（零安装）

下载仓库里的 `index.html`，双击用任意现代浏览器打开即可完整离线使用；或直接访问 [GitHub Pages 在线版](https://liooo0.github.io/almanac-offline/)。

### 方式二：本地 / 局域网自托管（零 Python 依赖）

```bash
git clone https://github.com/Liooo0/almanac-offline.git
cd almanac-offline

# 可选：修改 template.html / js/*.js / holidays.json 后重新打包单文件 index.html
ALMANAC_URL="http://127.0.0.1:8799/" python3 build.py

# 纯标准库启动（支持手机/电脑同局域网跨设备同步档案）
python3 serve.py
# 打开 http://127.0.0.1:8799/
```

### 方式三：Docker Compose 一键部署（适合 NAS）

```bash
mkdir -p data
docker compose up -d
# 默认监听 http://localhost:8799/，只读挂载代码 + ./data 持久化档案
```

---

## 自动化测试

```bash
# 1. 命理引擎 + 解读层 + ICS 导出边界单测（94 项断言）
node test_mingli.js

# 2. 纯标准库服务零依赖校验 + 跨设备 LWW 合并与 HTTP 测试
python3 -S -c "import serve"
python3 -m unittest discover -s tests -v
```

---

## 致谢与许可

- 历法计算内核：`vendor/lunar.min.js` 来自 [6tail/lunar-javascript](https://github.com/6tail/lunar-javascript)（MIT License）。
- 本项目代码采用 [MIT License](LICENSE) 开源。
