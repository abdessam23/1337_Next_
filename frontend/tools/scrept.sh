#!/bin/sh
set -eu

if [ ! -f "project_app/package.json" ]; then
    echo "Creating Vite React project..."
    npm create -y vite@latest project_app -- --template react
fi
cd project_app
if [ ! -x "node_modules/.bin/vite" ] || ! node --input-type=module -e "await import('rolldown')" >/dev/null 2>&1; then
    echo "Dependencies missing or incomplete. Installing locked frontend dependencies..."
    npm ci --include=optional --no-audit --no-fund
fi

echo "Starting Vite server..."
exec npm run dev -- --host 0.0.0.0
