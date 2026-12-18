# syntax=docker/dockerfile:1

ARG NGINX_IMAGE=nginx:1.30.3-alpine-slim@sha256:d5b51cfc7d55fc7a7bcf4d1d577b9c3738331df56d68f0b1d8ac9795b9470a5a

FROM oven/bun:1.4.5 AS build
WORKDIR /app
COPY package.json bun.lock ./
COPY patches/ patches/
# --ignore-scripts: "prepare" installs git hooks, and the build context has no .git
RUN bun install --frozen-lockfile --ignore-scripts
COPY . .
RUN bun run build

FROM ${NGINX_IMAGE} AS runtime
RUN apk upgrade --no-cache
COPY nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/

LABEL org.opencontainers.image.title="Watchman"
LABEL org.opencontainers.image.description="Interactive browser screensaver to reduce OLED burn-in risk"
LABEL org.opencontainers.image.url="https://github.com/diaszano/watchman"
LABEL org.opencontainers.image.source="https://github.com/diaszano/watchman"
LABEL org.opencontainers.image.licenses="MIT"

USER nginx
EXPOSE 8080
STOPSIGNAL SIGQUIT
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD ["wget", "--quiet", "--spider", "http://127.0.0.1:8080/health"]

ENTRYPOINT []
CMD ["nginx", "-g", "daemon off;"]
