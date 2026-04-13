#!/bin/bash
# Quick LiveKit Startup Script

echo "🚀 Starting LiveKit server..."

# Remove old container if exists
docker rm -f omnihome-livekit 2>/dev/null || true

# Start LiveKit
docker run -d \
  --name omnihome-livekit \
  --rm \
  -p 7880:7880 \
  -p 7881:7881 \
  -p 7882:7882/udp \
  -e LIVEKIT_KEYS="devkey: secret" \
  livekit/livekit-server:latest \
  --dev

echo "✓ LiveKit started on ws://localhost:7880"
echo ""
echo "Now run: ./start-omnihome.sh"
