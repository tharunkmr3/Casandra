#!/bin/bash

# =========================================
# Install Apple Intermediate Certificate
# =========================================

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo ""
echo "╔════════════════════════════════════════════╗"
echo "║  Install Apple Intermediate Certificate   ║"
echo "╚════════════════════════════════════════════╝"
echo ""

print_step() {
    echo -e "${BLUE}==>${NC} $1"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

# Download the intermediate certificate
print_step "Downloading Apple Intermediate Certificate..."

INTERMEDIATE_CERT_URL="https://www.apple.com/certificateauthority/DeveloperIDG2CA.cer"
CERT_FILE="/tmp/DeveloperIDG2CA.cer"

if curl -f -o "$CERT_FILE" "$INTERMEDIATE_CERT_URL" 2>/dev/null; then
    print_success "Certificate downloaded"
else
    print_error "Failed to download certificate"
    exit 1
fi

# Install the certificate
print_step "Installing certificate to login keychain..."

if security add-certificates "$CERT_FILE" 2>/dev/null; then
    print_success "Certificate installed successfully"
    rm "$CERT_FILE"
else
    print_error "Failed to install certificate"
    print_step "Trying alternative method..."
    
    # Alternative: Double-click to install
    open "$CERT_FILE"
    echo ""
    echo -e "${YELLOW}Please follow these steps:${NC}"
    echo "1. The certificate file will open in Keychain Access"
    echo "2. Make sure 'login' keychain is selected"
    echo "3. Double-click the certificate to add it"
    echo "4. Close Keychain Access when done"
    echo ""
    read -p "Press Enter after you've installed the certificate..."
    rm "$CERT_FILE"
fi

# Verify installation
print_step "Verifying certificate installation..."

if security find-identity -v -p codesigning | grep -q "Developer ID Application"; then
    print_success "Developer ID certificate is now trusted!"
    echo ""
    echo "Found certificates:"
    security find-identity -v -p codesigning | grep "Developer ID Application"
else
    print_error "Certificate still not trusted"
    echo ""
    echo "Try this manual fix:"
    echo "1. Open Keychain Access"
    echo "2. Select 'login' keychain"
    echo "3. Find 'Developer ID Certification Authority'"
    echo "4. Double-click it"
    echo "5. Expand 'Trust' section"
    echo "6. Set 'When using this certificate' to 'Always Trust'"
    exit 1
fi

echo ""
print_success "Setup complete! Your certificate is ready for code signing."
