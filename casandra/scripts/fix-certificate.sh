#!/bin/bash

# =========================================
# Fix Certificate Trust and Pairing
# =========================================

set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo ""
echo "╔════════════════════════════════════════════╗"
echo "║      Fix Certificate Trust & Pairing      ║"
echo "╚════════════════════════════════════════════╝"
echo ""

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

CERT_NAME="Developer ID Application: Tharun kumar Mallavarapu Mallavarapu (GLHM298BPP)"

print_step "Step 1: Ensuring intermediate certificate is installed..."

INTERMEDIATE_CERT_URL="https://www.apple.com/certificateauthority/DeveloperIDG2CA.cer"
CERT_FILE="/tmp/DeveloperIDG2CA.cer"

if curl -f -o "$CERT_FILE" "$INTERMEDIATE_CERT_URL" 2>/dev/null; then
    security add-certificates "$CERT_FILE" 2>/dev/null || true
    print_success "Intermediate certificate installed"
    rm -f "$CERT_FILE"
else
    print_warning "Could not download intermediate certificate"
fi

print_step "Step 2: Checking certificate status..."

CERT_EXISTS=$(security find-certificate -c "$CERT_NAME" -p login.keychain 2>/dev/null | grep -q "BEGIN CERTIFICATE" && echo "yes" || echo "no")

if [ "$CERT_EXISTS" = "no" ]; then
    print_error "Certificate not found in login keychain"
    echo ""
    echo "Please:"
    echo "1. Download the certificate from Apple Developer Portal"
    echo "2. Double-click the .cer file to install it"
    exit 1
fi

print_success "Certificate found in keychain"

print_step "Step 3: Checking for private key..."

# Check if there's a private key that might match
KEY_EXISTS=$(security find-key -a login.keychain 2>/dev/null | grep -q "Tharun" && echo "yes" || echo "no")

if [ "$KEY_EXISTS" = "yes" ]; then
    print_success "Private key found (Tharun Josh)"
else
    print_warning "No matching private key found"
fi

echo ""
print_warning "Manual steps required:"
echo ""
echo "1. Open Keychain Access"
echo "2. Select 'login' keychain"
echo "3. Go to 'Certificates' tab"
echo "4. Find '$CERT_NAME'"
echo "5. Double-click it to open details"
echo "6. Expand 'Trust' section"
echo "7. Change 'When using this certificate' to 'Always Trust'"
echo "8. Close and enter password"
echo ""
echo "9. Check 'My Certificates' tab - if certificate appears there,"
echo "   it means it's paired with private key"
echo ""
echo "10. If certificate doesn't appear in 'My Certificates':"
echo "    - Delete the certificate"
echo "    - Make sure 'Tharun Josh' private key is in keychain"
echo "    - Re-download certificate from Apple Developer Portal"
echo "    - Double-click to install (it should auto-pair)"
echo ""

print_step "Step 4: Verifying final status..."

sleep 2
if security find-identity -v -p codesigning | grep -q "Developer ID Application"; then
    print_success "Certificate is now valid for code signing!"
    security find-identity -v -p codesigning | grep "Developer ID Application"
else
    print_warning "Certificate still not showing as valid identity"
    echo ""
    echo "Try the manual steps above, or test if electron-builder can use it anyway."
fi
