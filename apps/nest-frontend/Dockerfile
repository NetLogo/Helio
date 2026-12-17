# syntax=docker/dockerfile:1
FROM node:24.22.1-slim
RUN apt-get update && apt-get install -y --no-install-recommends dumb-init \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production HOST=0.0.0.0 NITRO_PORT=3005

# Sensible default values
ARG NUXT_PUBLIC_API_BASE="https://packages.netlogo.org"
ARG NUXT_PUBLIC_AUTH_BASE="https://packages.netlogo.org/api/auth"
ARG NUXT_PUBLIC_APP_URL="https://packages.netlogo.org"
ARG NUXT_PUBLIC_APP_VERSION="dev"
ARG NUXT_PUBLIC_TURNSTILE_SITE_KEY

# Pass build args as environment variables to be used in the application
ENV NUXT_PUBLIC_API_BASE=${NUXT_PUBLIC_API_BASE}
ENV NUXT_PUBLIC_AUTH_BASE=${NUXT_PUBLIC_AUTH_BASE}
ENV NUXT_PUBLIC_APP_URL=${NUXT_PUBLIC_APP_URL}
ENV NUXT_PUBLIC_APP_VERSION=${NUXT_PUBLIC_APP_VERSION}
ENV NUXT_PUBLIC_TURNSTILE_SITE_KEY=${NUXT_PUBLIC_TURNSTILE_SITE_KEY}

RUN groupadd -r -g 1001 nodejs && useradd -r -u 1001 -g nodejs -s /usr/sbin/nologin nuxt
WORKDIR /app
COPY .output .output

USER nuxt
EXPOSE 3005
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:3005/health',{redirect:'error'}).then(async r=>process.exit(r.status===200 && await r.text()==='OK' ? 0 : 1)).catch(()=>process.exit(1))"]
CMD ["dumb-init", "node", ".output/server/index.mjs"]
