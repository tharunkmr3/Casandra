#!/bin/bash

# =========================================
# Casandra - Production Electron Build Script
# =========================================

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Print colored message
print_step() {
    echo -e "${BLUE}==>${NC} $1"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Parse arguments
TARGET_PLATFORM=""
SKIP_CLEAN=false
SKIP_DEPS=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --mac)
            TARGET_PLATFORM="mac"
            shift
            ;;
        --win)
            TARGET_PLATFORM="win"
            shift
            ;;
        --linux)
            TARGET_PLATFORM="linux"
            shift
            ;;
        --all)
            TARGET_PLATFORM="all"
            shift
            ;;
        --skip-clean)
            SKIP_CLEAN=true
            shift
            ;;
        --skip-deps)
            SKIP_DEPS=true
            shift
            ;;
        -h|--help)
            echo "Usage: ./build-production.sh [options]"
            echo ""
            echo "Options:"
            echo "  --mac         Build for macOS (dmg, zip)"
            echo "  --win         Build for Windows (nsis, portable)"
            echo "  --linux       Build for Linux (AppImage, deb)"
            echo "  --all         Build for all platforms"
            echo "  --skip-clean  Skip cleaning previous build artifacts"
            echo "  --skip-deps   Skip installing dependencies"
            echo "  -h, --help    Show this help message"
            echo ""
            echo "If no platform is specified, builds for current platform."
            exit 0
            ;;
        *)
            print_error "Unknown option: $1"
            exit 1
            ;;
    esac
done

echo ""
echo "╔════════════════════════════════════════════╗"
echo "║     Casandra Production Build Script       ║"
echo "╚════════════════════════════════════════════╝"
echo ""

# Step 1: Clean previous builds
if [ "$SKIP_CLEAN" = false ]; then
    print_step "Cleaning previous build artifacts..."
    rm -rf .next
    rm -rf dist
    print_success "Cleaned .next and dist directories"
else
    print_warning "Skipping clean step"
fi

# Step 2: Install dependencies
if [ "$SKIP_DEPS" = false ]; then
    print_step "Installing dependencies..."
    if command -v bun &> /dev/null; then
        bun install
    elif command -v npm &> /dev/null; then
        npm install
    else
        print_error "Neither bun nor npm found. Please install one of them."
        exit 1
    fi
    print_success "Dependencies installed"
else
    print_warning "Skipping dependency installation"
fi

# Step 3: Clean Next.js/Turbopack cache (prevent cache corruption issues)
print_step "Cleaning Next.js and Turbopack cache..."
rm -rf .next
find . -type d -name ".turbo" -exec rm -rf {} + 2>/dev/null || true
find . -type d -name "node_modules/.cache" -exec rm -rf {} + 2>/dev/null || true
print_success "Cache cleaned"

# Step 4: Build Next.js app with standalone output
print_step "Building Next.js application..."
if command -v bun &> /dev/null; then
    bun run build
else
    npm run build
fi

# Verify standalone output was created
if [ ! -d ".next/standalone" ]; then
    print_error "Next.js standalone build not found!"
    print_error "Make sure 'output: standalone' is set in next.config.ts"
    exit 1
fi
print_success "Next.js build complete (standalone output)"

# Step 5: Verify required files exist
print_step "Verifying build artifacts..."

if [ ! -f ".next/standalone/server.js" ]; then
    print_error "server.js not found in standalone build!"
    exit 1
fi

if [ ! -d ".next/static" ]; then
    print_error "Static files not found!"
    exit 1
fi

if [ ! -d "public" ]; then
    print_error "Public directory not found!"
    exit 1
fi

print_success "All required build artifacts verified"

# Step 6: Load environment variables for code signing (if .env.production exists)
if [ -f ".env.production" ]; then
    print_step "Loading production environment variables..."
    set -a
    source .env.production
    set +a
    print_success "Environment variables loaded"
else
    print_warning ".env.production not found - code signing may not work"
    print_warning "See PRODUCTION_BUILD_SETUP.md for setup instructions"
fi

# Step 7: Build Electron app
print_step "Building Electron application..."

BUILDER_CMD=""
if command -v bun &> /dev/null; then
    BUILDER_CMD="bun x electron-builder"
else
    BUILDER_CMD="npx electron-builder"
fi

# Check for macOS code signing requirements
if [[ "$TARGET_PLATFORM" == "mac" ]] || [[ "$TARGET_PLATFORM" == "all" ]] || [[ "$TARGET_PLATFORM" == "" ]]; then
    if [ -z "$APPLE_TEAM_ID" ]; then
        print_warning "APPLE_TEAM_ID not set - code signing may fail"
        print_warning "Set it in .env.production or export it before running this script"
    fi
    
    if [ -z "$APPLE_ID" ] || [ -z "$APPLE_APP_SPECIFIC_PASSWORD" ]; then
        print_warning "Notarization credentials not set - app will be signed but not notarized"
        print_warning "Set APPLE_ID and APPLE_APP_SPECIFIC_PASSWORD in .env.production for notarization"
    fi
fi

case $TARGET_PLATFORM in
    mac)
        print_step "Building for macOS..."
        $BUILDER_CMD --mac
        ;;
    win)
        print_step "Building for Windows..."
        $BUILDER_CMD --win
        ;;
    linux)
        print_step "Building for Linux..."
        $BUILDER_CMD --linux
        ;;
    all)
        print_step "Building for all platforms..."
        $BUILDER_CMD --mac --win --linux
        ;;
    *)
        print_step "Building for current platform..."
        $BUILDER_CMD
        ;;
esac

print_success "Electron build complete"

# Step 8: Show output
echo ""
echo "╔════════════════════════════════════════════╗"
echo "║           Build Complete! 🎉               ║"
echo "╚════════════════════════════════════════════╝"
echo ""
print_step "Build outputs are in the 'dist' directory:"
echo ""

if [ -d "dist" ]; then
    ls -la dist/ | grep -v "^total" | grep -v "^\." | while read line; do
        echo "    $line"
    done
fi

echo ""
print_success "Production build finished successfully!"
