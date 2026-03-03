#!/bin/bash
# Verify your keystore fingerprint matches Google Play Console
cd "$(dirname "$0")/.."

echo "=========================================="
echo "  Keystore Fingerprint Verification"
echo "=========================================="
echo ""
echo "Your keystore's certificate fingerprints:"
echo ""

keytool -list -v -keystore upload-keystore.jks -alias upload 2>/dev/null | grep -A 3 "Certificate fingerprints"

echo ""
echo "Compare the SHA1 above with Google Play Console:"
echo "  1. Go to: https://play.google.com/console"
echo "  2. Select your app (Prep1st SAT Study Check-In)"
echo "  3. Setup → App signing"
echo "  4. Under 'Upload key certificate' - check SHA-1 certificate fingerprint"
echo ""
echo "They must match exactly for uploads to succeed."
echo ""


