#!/bin/bash

echo "Checking certificate status..."
echo ""

# Check in My Certificates (certificates with private keys)
echo "=== Certificates with Private Keys (My Certificates) ==="
security find-identity -v -p codesigning | grep "Developer ID" || echo "No Developer ID certificates found with private keys"

echo ""
echo "=== All Developer ID Certificates ==="
security find-certificate -a -c "Developer ID Application" -p login.keychain 2>/dev/null | grep -q "BEGIN CERTIFICATE" && echo "✓ Developer ID certificate found in keychain" || echo "✗ Certificate not found"

echo ""
echo "=== Checking if certificate can be used ==="
CERT_INFO=$(security find-certificate -c "Developer ID Application: Tharun kumar Mallavarapu Mallavarapu (GLHM298BPP)" -p login.keychain 2>/dev/null | openssl x509 -noout -subject -dates 2>/dev/null)

if [ -n "$CERT_INFO" ]; then
    echo "✓ Certificate details:"
    echo "$CERT_INFO"
    echo ""
    echo "Note: Even if 'security find-identity' doesn't show it, electron-builder"
    echo "might still be able to use it if both certificate and key are in keychain."
else
    echo "✗ Certificate not found"
fi
