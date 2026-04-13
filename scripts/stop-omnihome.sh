#!/bin/bash
# OmniHome Stop Script
# Gracefully stops all OmniHome services

echo "🛑 Stopping OmniHome System..."

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Function to kill process on port
kill_port() {
    if lsof -ti:$1 > /dev/null 2>&1; then
        echo -e "${YELLOW}Stopping service on port $1...${NC}"
        lsof -ti:$1 | xargs kill -9 2>/dev/null
    fi
}

# Stop Token Server
if [ -f "logs/token-server.pid" ]; then
    PID=$(cat logs/token-server.pid)
    if ps -p $PID > /dev/null 2>&1; then
        echo -e "${YELLOW}Stopping Token Server (PID: $PID)...${NC}"
        kill $PID 2>/dev/null
    fi
    rm logs/token-server.pid
fi
kill_port 3002

# Stop MainControl (Vite)
if [ -f "logs/vite.pid" ]; then
    PID=$(cat logs/vite.pid)
    if ps -p $PID > /dev/null 2>&1; then
        echo -e "${YELLOW}Stopping MainControl (PID: $PID)...${NC}"
        kill $PID 2>/dev/null
    fi
    rm logs/vite.pid
fi
kill_port 5173
kill_port 8766

# Stop Omini Voice Assistant
if [ -f "logs/omini.pid" ]; then
    PID=$(cat logs/omini.pid)
    if ps -p $PID > /dev/null 2>&1; then
        echo -e "${YELLOW}Stopping Omini (PID: $PID)...${NC}"
        kill $PID 2>/dev/null
    fi
    rm logs/omini.pid
fi

# Stop LiveKit Docker container
if docker ps | grep -q "omnihome-livekit"; then
    echo -e "${YELLOW}Stopping LiveKit server...${NC}"
    docker stop omnihome-livekit > /dev/null 2>&1
fi

echo ""
echo -e "${GREEN}✓ OmniHome system stopped${NC}"
