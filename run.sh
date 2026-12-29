#!/usr/bin/env bash
# =============================================================
#  CacheForge — build_and_run.sh
#  One-command script to compile and start the server.
#
#  Usage:
#    chmod +x build_and_run.sh      # (only needed once)
#    ./build_and_run.sh             # capacity=5, port=8080
#    ./build_and_run.sh 10          # capacity=10
#    ./build_and_run.sh 10 9090     # capacity=10, port=9090
# =============================================================

CAPACITY=${1:-4}
PORT=${2:-8080}

cd "$(dirname "$0")/backend/src" || { echo "Cannot find backend/src"; exit 1; }

echo "======================================"
echo "  Building CacheForge..."
echo "======================================"

g++ -std=c++17 -O2 \
    -I../include \
    server.cpp \
    -o server

if [ $? -ne 0 ]; then
    echo ""
    echo "Build FAILED. Check the error messages above."
    exit 1
fi

echo "Build successful!"
echo ""
echo "======================================"
echo "  Starting server on port $PORT"
echo "  Cache capacity: $CAPACITY"
echo "  Open: frontend/index.html in your browser"
echo "======================================"
echo ""

./server "$CAPACITY" "$PORT"
