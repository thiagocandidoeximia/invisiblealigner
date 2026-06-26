#!/bin/sh
set -e

# Migrations + seed agora rodam pelo hook de instrumentação do Next.js
# (src/instrumentation.ts) no boot do server. Entrypoint só executa o CMD.
exec "$@"
