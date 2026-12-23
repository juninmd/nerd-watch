# syntax=docker/dockerfile:1

# Imagens base fixas por versão e digest (issue #40): a tag `oven/bun:1` andou de 1.4.5 para 1.5.0 em
# 18/12/2026 sem nenhum commit aqui. O digest é o que `docker buildx imagetools inspect oven/bun:1.5.0`
# (e `:1.5.0-slim`) devolvia em 23/12/2026. Quem atualiza é o Dependabot (ecossistema docker), por PR;
# `bun run check:pins` falha se alguém voltar para tag sem digest.

# Build: instala tudo e compila o cliente (public/). Nada daqui sobe para a imagem final.
FROM oven/bun:1.5.0@sha256:01967713f1169462f5d7a800801b3371a1061262bb44b9425a9049cee5d8eed8 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run build:client

# Runtime: só dependências de produção, o servidor e o bundle do cliente.
FROM oven/bun:1.5.0-slim@sha256:87bb0c95059d336a4f0eeb75385e4035a6027e7323ac0d91587c2fa83e44123d AS runtime
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=7799 \
    DB_PATH=data/nerd-watch.db \
    TORRENT_PATH=data/torrents
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY --from=build /app/public ./public
COPY src ./src

# Usuário sem privilégio; só o diretório de dados é gravável.
# ffmpeg (com ffprobe) do repositório Debian, assinado pelo apt: conversão de MKV/AVI/etc. Sem ele o app segue igual.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg \
 && rm -rf /var/lib/apt/lists/*

RUN groupadd --system app \
 && useradd --system --gid app --home-dir /app --shell /usr/sbin/nologin app \
 && mkdir -p /app/data \
 && chown -R app:app /app/data
USER app

VOLUME ["/app/data"]
EXPOSE 7799

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 7799) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

CMD ["bun", "src/server/index.ts"]
