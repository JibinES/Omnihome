#!/bin/bash
# OmniHome Voice Assistant Setup Script

echo "🚀 Setting up OmniHome Voice Assistant (LiveKit Edition)..."

# Check if virtual environment exists
if [ ! -d ".venv" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv .venv
fi

# Activate virtual environment
echo "✓ Activating virtual environment..."
source .venv/bin/activate

# Upgrade pip
echo "📦 Upgrading pip..."
pip install --upgrade pip

# Install dependencies
echo "📦 Installing dependencies..."
pip install -r requirements.txt

echo ""
echo "✅ Setup complete!"
echo ""
echo "To run the voice assistant:"
echo "  1. source .venv/bin/activate"
echo "  2. python main.py"
echo ""
echo "Make sure LiveKit server is running on ws://localhost:7880"
