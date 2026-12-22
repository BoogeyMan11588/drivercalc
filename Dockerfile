FROM node:22-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci --legacy-peer-deps

COPY . .
ARG BUILD_VERSION=
ENV NEXT_OUTPUT_MODE=export
ENV NEXT_TELEMETRY_DISABLED=1
RUN BUILD_VERSION="${BUILD_VERSION:-$(date -u +%Y%m%d%H%M%S)}" && printf '{"version":"%s"}\n' "$BUILD_VERSION" > public/version.json && NEXT_PUBLIC_BUILD_VERSION="$BUILD_VERSION" npm run build

FROM nginx:1.27-alpine AS runner
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/out /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1
