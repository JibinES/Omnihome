#!/bin/bash
# OmniHome Quick Restart Script

echo "🔧 Killing processes on ports 8766, 5173..."
lsof -ti:8766 | xargs kill -9 2>/dev/null
lsof -ti:5173 | xargs kill -9 2>/dev/null

echo "🚀 Starting MainControl..."
bun dev
