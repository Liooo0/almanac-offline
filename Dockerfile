# 择吉万年历 · 局域网服务（可选：做成自包含镜像）
#
# 日常部署**不需要这个文件** —— docker-compose.yml 是直接挂载文件跑官方 python 镜像的，
# 少了构建这一步就少一类问题。这里留着是为了「打包成一个能拷走的镜像」这种场景：
#
#     docker build --platform linux/amd64 -t almanac:latest .
#     docker run -d --name almanac --restart unless-stopped -p 8799:8799 almanac:latest
#
# 页面是 500 KB 的单文件，历法推算全在浏览器里算，这个容器只负责把它发出去。
# 没有第三方依赖，所以不需要 pip install —— 换来的好处是镜像几十 MB、永远不会
# 因为某个依赖升级而跑不起来。
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    ALMANAC_PORT=8799 \
    ALMANAC_PAGE=index.html \
    ALMANAC_HOST=0.0.0.0

WORKDIR /app

COPY build.py serve.py template.html data.json holidays.json ./
COPY js ./js
COPY vendor ./vendor
RUN ALMANAC_URL="http://127.0.0.1:8799/" python3 build.py

# 不用 root 跑。65534 是 nobody，基础镜像里本来就有，不用额外建用户。
USER 65534:65534

EXPOSE 8799

HEALTHCHECK --interval=60s --timeout=5s --start-period=5s --retries=3 \
  CMD ["python3", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8799/', timeout=4).status == 200 else 1)"]

CMD ["python3", "serve.py"]
