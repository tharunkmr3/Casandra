# Production Build Setup Guide

This guide will help you set up code signing and notarization for macOS production builds.

## Prerequisites

1. ✅ Apple Developer Account (enrolled)
2. ✅ Developer ID Application certificate installed in Keychain
3. ✅ App-specific password for notarization

## Step 1: Get Your Apple Developer Team ID

1. Go to [Apple Developer Portal](https://developer.apple.com/account)
2. Click on "Membership" in the sidebar
3. Your Team ID is displayed there (format: `ABC123DEF4` - 10 characters)

## Step 2: Install Developer ID Application Certificate

1. Go to [Apple Developer Certificates](https://developer.apple.com/account/resources/certificates/list)
2. Click the "+" button to create a new certificate
3. Select "Developer ID Application" (for distribution outside the App Store)
4. Follow the instructions to create a Certificate Signing Request (CSR)
5. Download and install the certificate (double-click the .cer file)

Verify installation:
```bash
security find-identity -v -p codesigning
```

Look for: `Developer ID Application: Your Name (TEAM_ID)`

## Step 3: Create App-Specific Password for Notarization

1. Go to [Apple ID Account Management](https://appleid.apple.com/account/manage)
2. Sign in with your Apple ID
3. Go to "Sign-In and Security" > "App-Specific Passwords"
4. Click "Generate an app-specific password"
5. Label it "Casandra Notarization" or similar
6. Copy the password (format: `xxxx-xxxx-xxxx-xxxx`)

## Step 4: Set Environment Variables

Create a `.env.production` file in the `casandra` directory with:

```bash
# Apple Developer Team ID
APPLE_TEAM_ID=YOUR_TEAM_ID_HERE

# Code Signing Identity (optional - will auto-detect if not set)
# Format: "Developer ID Application: Your Name (TEAM_ID)"
APPLE_SIGNING_IDENTITY=

# Notarization Apple ID
APPLE_ID=your-apple-id@example.com

# App-specific password for notarization
APPLE_APP_SPECIFIC_PASSWORD=xxxx-xxxx-xxxx-xxxx

# Notarization Team ID (usually same as APPLE_TEAM_ID)
APPLE_NOTARIZATION_TEAM_ID=
```

**Important:** Add `.env.production` to `.gitignore` to keep credentials secure!

## Step 5: Build Production App

Run the production build script:

```bash
cd casandra
./build-production.sh --mac
```

Or manually:

```bash
npm run build
APPLE_TEAM_ID=YOUR_TEAM_ID APPLE_ID=your@email.com APPLE_APP_SPECIFIC_PASSWORD=xxxx-xxxx-xxxx-xxxx npx electron-builder --mac --publish never
```

## Troubleshooting

### Code Signing Issues

If you get code signing errors:

1. Verify certificate is installed:
   ```bash
   security find-identity -v -p codesigning
   ```

2. Set identity explicitly in `.env.production`:
   ```bash
   APPLE_SIGNING_IDENTITY="Developer ID Application: Your Name (TEAM_ID)"
   ```

### Notarization Issues

If notarization fails:

1. Check Apple ID credentials are correct
2. Verify app-specific password is valid
3. Check notarization status:
   ```bash
   xcrun notarytool history --apple-id YOUR_APPLE_ID --password YOUR_APP_SPECIFIC_PASSWORD --team-id YOUR_TEAM_ID
   ```

### Hardened Runtime Errors

If you get hardened runtime errors, you may need to adjust entitlements in `entitlements.mac.plist`.

## What Gets Signed

- ✅ Application bundle (.app)
- ✅ All nested binaries and libraries
- ✅ DMG installer
- ✅ ZIP archive

## What Gets Notarized

- ✅ DMG file (required for distribution)
- ✅ ZIP file (optional but recommended)

## Distribution

After successful build and notarization:

1. DMG and ZIP files will be in the `dist/` directory
2. Users can download and install without Gatekeeper warnings
3. The app will be trusted by macOS security systems
