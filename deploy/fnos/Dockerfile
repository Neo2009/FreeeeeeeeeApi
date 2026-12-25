# syntax=docker/dockerfile:1.7
FROM oven/bun:1.5.0-slim AS bun
FROM node:24.24-bookworm-slim

COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun

LABEL org.opencontainers.image.title="FreeeeeeeeeApi" \
      org.opencontainers.image.description="FreeeeeeeeeApi (福瑞免费API) — fnOS LAN gateway distribution" \
      org.opencontainers.image.source="https://github.com/Neo2009/FreeeeeeeeeApi" \
      org.opencontainers.image.version="3.2.6-fnos1" \
      org.opencontainers.image.licenses="MIT"

RUN apt-get update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates gosu tzdata \
 && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    OFM_HOME=/data \
    OUR_FREE_MODEL_BUN=/usr/local/bin/bun \
    HOME=/home/node

WORKDIR /app
COPY --chown=node:node . .
COPY deploy/fnos/container-entrypoint.sh /usr/local/bin/ofm-entrypoint
RUN chmod 0755 /usr/local/bin/ofm-entrypoint \
 && mkdir -p /data \
 && chown node:node /data

EXPOSE 18900 18901
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=8s --start-period=90s --retries=4 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:18900/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]

ENTRYPOINT ["/usr/local/bin/ofm-entrypoint"]
CMD ["node", "packages/standalone/cli.mjs", "--port", "18900", "--lan-admin", "--lan-default", "--lan-port", "18901"]
