#!/bin/bash

# =========================================
# Generate Certificate Signing Request (CSR)
# =========================================

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo ""
echo "╔════════════════════════════════════════════╗"
echo "║   Certificate Signing Request Generator   ║"
echo "╚════════════════════════════════════════════╝"
echo ""

# Get user information
echo -e "${BLUE}Please provide the following information:${NC}"
echo ""

read -p "Email Address (your Apple ID): " EMAIL
read -p "Common Name (your name or company name): " COMMON_NAME
read -p "Country Code (2 letters, e.g., US, GB, IN): " COUNTRY

# Validate country code
if [ ${#COUNTRY} -ne 2 ]; then
    echo -e "${YELLOW}Warning: Country code should be 2 letters. Using 'US' as default.${NC}"
    COUNTRY="US"
fi

# Set output filename
CSR_FILE="CertificateSigningRequest.certSigningRequest"
KEY_FILE="private_key.key"

echo ""
echo -e "${BLUE}Generating Certificate Signing Request...${NC}"
echo ""

# Generate private key and CSR
openssl req -new -newkey rsa:2048 -nodes -keyout "$KEY_FILE" -out "$CSR_FILE" \
    -subj "/emailAddress=$EMAIL/CN=$COMMON_NAME/C=$COUNTRY"

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ CSR file created successfully!${NC}"
    echo ""
    echo "Files created:"
    echo "  - $CSR_FILE (upload this to Apple Developer)"
    echo "  - $KEY_FILE (keep this secure - you'll need it)"
    echo ""
    echo -e "${YELLOW}⚠ IMPORTANT:${NC}"
    echo "  1. Upload '$CSR_FILE' to Apple Developer Portal"
    echo "  2. Keep '$KEY_FILE' secure - you'll need it to install the certificate"
    echo "  3. After downloading the certificate from Apple, double-click it to install"
    echo ""
else
    echo "Error generating CSR. Make sure OpenSSL is installed."
    exit 1
fi
