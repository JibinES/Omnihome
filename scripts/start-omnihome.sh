#!/bin/bash
# OmniHome Complete Startup Script
# Starts LiveKit server, Omini voice assistant, and MainControl UI

set -e  # Exit on error

echo "🏠 Starting OmniHome Complete System..."
echo ""

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if running from project root
if [ ! -f "package.json" ]; then
    echo -e "${RED}❌ Error: Must run from omnihome project root${NC}"
    exit 1
fi

# Function to check if port is in use
check_port() {
    lsof -i:$1 > /dev/null 2>&1
    return $?
}

# Function to kill process on port
kill_port() {
    echo -e "${YELLOW}⚠️  Killing existing process on port $1...${NC}"
    lsof -ti:$1 | xargs kill -9 2>/dev/null || true
    sleep 1
}

# ============================================================================
# 1. CHECK DEPENDENCIES
# ============================================================================

echo -e "${BLUE}📦 Checking dependencies...${NC}"

# Check if Node modules are installed
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}📦 Installing Node dependencies...${NC}"
    npm install
fi

# Check if Python venv exists for voicebot
if [ ! -d "voicebot/.venv" ]; then
    echo -e "${YELLOW}🐍 Setting up Python environment for Omini...${NC}"
    cd voicebot
    ./setup.sh
    cd ..
fi

echo -e "${GREEN}✓ Dependencies OK${NC}"
echo ""

# ============================================================================
# 2. CHECK/START LIVEKIT SERVER (Before cleanup to avoid killing it!)
# ============================================================================

echo -e "${BLUE}🚀 Checking LiveKit server...${NC}"

# Check if LiveKit is already running
if check_port 7880; then
    echo -e "${GREEN}✓ LiveKit already running on ws://localhost:7880${NC}"
    echo -e "${YELLOW}  (Started manually - skipping Docker startup)${NC}"
else
    echo -e "${YELLOW}LiveKit not running. Attempting to start via Docker...${NC}"

    # Check if Docker is available
    if ! docker info > /dev/null 2>&1; then
        echo -e "${RED}❌ Docker not running. Please start LiveKit manually:${NC}"
        echo -e "   docker run -d -p 7880:7880 -p 7881:7881 -p 7882:7882/udp \\"
        echo -e "     -e LIVEKIT_KEYS=\"devkey: secret\" \\"
        echo -e "     livekit/livekit-server:latest --dev"
        exit 1
    fi

    # Check if LiveKit container already exists
    if docker ps -a | grep -q "omnihome-livekit"; then
        echo -e "${YELLOW}Removing old LiveKit container...${NC}"
        docker rm -f omnihome-livekit > /dev/null 2>&1 || true
    fi

    # Start LiveKit in background
    docker run -d \
      --name omnihome-livekit \
      --rm \
      -p 7880:7880 \
      -p 7881:7881 \
      -p 7882:7882/udp \
      -e LIVEKIT_KEYS="devkey: secret" \
      livekit/livekit-server:latest \
      --dev \
      > /dev/null 2>&1

    # Wait for LiveKit to be ready
    echo -n "Waiting for LiveKit to start"
    for i in {1..10}; do
        if check_port 7880; then
            echo ""
            echo -e "${GREEN}✓ LiveKit running on ws://localhost:7880${NC}"
            break
        fi
        echo -n "."
        sleep 1
    done

    if ! check_port 7880; then
        echo ""
        echo -e "${RED}❌ LiveKit failed to start via Docker${NC}"
        echo -e "${YELLOW}Please start it manually and run this script again${NC}"
        exit 1
    fi
fi

echo ""

# ============================================================================
# 3. CLEAN UP OLD APP PROCESSES (not LiveKit!)
# ============================================================================

echo -e "${BLUE}🧹 Cleaning up old app processes...${NC}"

# Kill old app processes if running
if check_port 3002; then
    kill_port 3002  # Token server
fi

if check_port 5173; then
    kill_port 5173  # Vite
fi

if check_port 8766; then
    kill_port 8766  # Camera relay
fi

echo -e "${GREEN}✓ Cleanup complete${NC}"
echo ""

# ============================================================================
# 4. START OMINI VOICE ASSISTANT
# ============================================================================

echo -e "${BLUE}🎙️  Starting Omini voice assistant...${NC}"

cd voicebot

# Start using venv python directly (not just activating)
nohup .venv/bin/python omini.py dev > ../logs/omini.log 2>&1 &
OMINI_PID=$!

cd ..

# Wait for Omini to be ready
echo -n "Waiting for Omini to initialize"
sleep 3
echo ""

if ps -p $OMINI_PID > /dev/null; then
    echo -e "${GREEN}✓ Omini voice assistant running (PID: $OMINI_PID)${NC}"
else
    echo -e "${RED}❌ Omini failed to start. Check logs/omini.log${NC}"
    exit 1
fi

echo ""

# ============================================================================
# 5. START TOKEN SERVER
# ============================================================================

echo -e "${BLUE}🔑 Starting LiveKit token server...${NC}"

# Start token server in background
nohup node server/token-server.js > logs/token-server.log 2>&1 &
TOKEN_SERVER_PID=$!

# Wait for token server to be ready
echo -n "Waiting for token server to start"
for i in {1..5}; do
    if check_port 3002; then
        echo ""
        echo -e "${GREEN}✓ Token server running (PID: $TOKEN_SERVER_PID)${NC}"
        break
    fi
    echo -n "."
    sleep 1
done

if ! check_port 3002; then
    echo ""
    echo -e "${RED}❌ Token server failed to start${NC}"
    exit 1
fi

echo ""

# ============================================================================
# 6. START MAINCONTROL UI
# ============================================================================

echo -e "${BLUE}🖥️  Starting MainControl UI...${NC}"

# Start Vite dev server in background
nohup npm run dev > logs/maincontrol.log 2>&1 &
VITE_PID=$!

# Wait for Vite to be ready
echo -n "Waiting for MainControl to start"
for i in {1..15}; do
    if check_port 5173; then
        echo ""
        echo -e "${GREEN}✓ MainControl running on http://localhost:5173${NC}"
        break
    fi
    echo -n "."
    sleep 1
done

if ! check_port 5173; then
    echo ""
    echo -e "${RED}❌ MainControl failed to start${NC}"
    exit 1
fi

echo ""

# ============================================================================
# STARTUP COMPLETE
# ============================================================================

echo -e "${GREEN}╔══════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║                                                          ║${NC}"
echo -e "${GREEN}║          🏠 OmniHome System Started Successfully! 🎉      ║${NC}"
echo -e "${GREEN}║                                                          ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}📡 Services Running:${NC}"
echo -e "   ${GREEN}✓${NC} LiveKit Server:     ws://localhost:7880"
echo -e "   ${GREEN}✓${NC} Token Server:       http://localhost:3002 (PID: $TOKEN_SERVER_PID)"
echo -e "   ${GREEN}✓${NC} Omini Assistant:    PID $OMINI_PID"
echo -e "   ${GREEN}✓${NC} MainControl UI:     http://localhost:5173"
echo ""
echo -e "${BLUE}🎯 Quick Start:${NC}"
echo -e "   1. Open ${YELLOW}http://localhost:5173${NC} in your browser"
echo -e "   2. Go to ${YELLOW}Assistant${NC} tab"
echo -e "   3. Click ${YELLOW}'Activate Omini'${NC}"
echo -e "   4. Start talking!"
echo ""
echo -e "${BLUE}🛑 To stop all services:${NC}"
echo -e "   ./scripts/stop-omnihome.sh"
echo ""
echo -e "${BLUE}📊 View Logs:${NC}"
echo -e "   Token Server: tail -f logs/token-server.log"
echo -e "   Omini:        tail -f logs/omini.log"
echo -e "   MainControl:  tail -f logs/maincontrol.log"
echo ""

# Save PIDs for stop script
mkdir -p logs
echo "$TOKEN_SERVER_PID" > logs/token-server.pid
echo "$OMINI_PID" > logs/omini.pid
echo "$VITE_PID" > logs/vite.pid

echo -e "${GREEN}Ready! 🚀${NC}"
