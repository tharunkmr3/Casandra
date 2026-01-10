#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Starting Casandra...${NC}"
echo ""

# Get the directory where the script is located
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Function to cleanup background processes on exit
cleanup() {
    echo ""
    echo -e "${YELLOW}Shutting down services...${NC}"
    kill $BACKEND_PID 2>/dev/null
    kill $FRONTEND_PID 2>/dev/null
    kill $ELECTRON_PID 2>/dev/null
    exit 0
}

# Set trap to cleanup on CTRL+C
trap cleanup SIGINT SIGTERM

# Start backend
echo -e "${GREEN}Starting Backend...${NC}"
cd "$SCRIPT_DIR/casandra-backend"
bun run dev &
BACKEND_PID=$!
echo -e "Backend PID: $BACKEND_PID"

# Wait a moment for backend to start
sleep 2

# Start frontend
echo -e "${GREEN}Starting Frontend...${NC}"
cd "$SCRIPT_DIR/casandra"
bun run dev &
FRONTEND_PID=$!
echo -e "Frontend PID: $FRONTEND_PID"

echo ""
echo -e "${BLUE}========================================${NC}"
echo -e "${GREEN}✅ Services started!${NC}"
echo -e "${BLUE}========================================${NC}"
echo -e "Frontend: ${YELLOW}http://localhost:3000${NC}"
echo -e "Backend:  ${YELLOW}http://localhost:3001${NC}"
echo ""

# Start Electron desktop app
echo -e "${GREEN}Starting Desktop App...${NC}"
cd "$SCRIPT_DIR/casandra"
(npx wait-on http://localhost:3000 && npx electron .) &
ELECTRON_PID=$!
echo -e "Electron PID: $ELECTRON_PID"

echo ""
echo -e "${BLUE}Press CTRL+C to stop all services${NC}"
echo ""

# Wait for all processes
wait $BACKEND_PID $FRONTEND_PID $ELECTRON_PID


