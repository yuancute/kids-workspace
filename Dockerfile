# 小小成长工作台（打卡勋章 + 零花钱 + 国际象棋）容器镜像
FROM node:22-alpine

# 安装轻量工具：东八区时区与官方海量题库流式解压支持
RUN apk add --no-cache tzdata curl zstd

ENV TZ=Asia/Shanghai \
    NODE_ENV=production \
    KIDS_WORKSPACE_HOST=0.0.0.0 \
    KIDS_WORKSPACE_PORT=8780 \
    KIDS_WORKSPACE_DATA_DIR=/data

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

COPY server ./server
COPY scripts ./scripts
COPY seed ./seed
COPY public ./public

RUN mkdir -p /data/imports

EXPOSE 8780

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8780/healthz || exit 1

CMD ["node", "--no-warnings", "server/index.mjs"]
