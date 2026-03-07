#!/usr/bin/env bash
set -euo pipefail

npm install
npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
