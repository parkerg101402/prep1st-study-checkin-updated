#!/bin/bash
# Creates a new Android upload keystore for Google Play
# Run this script and SAVE THE PASSWORD you enter!

set -e
cd "$(dirname "$0")/.."

KEYSTORE="upload-keystore.jks"
CERT="upload_cert.der"
ALIAS="upload"

echo "=========================================="
echo "  Create Android Upload Keystore"
echo "=========================================="
echo ""
echo "You will be prompted for a PASSWORD."
echo "*** WRITE IT DOWN - you cannot recover it! ***"
echo ""

# Step 1: Generate keystore
echo "Step 1: Creating keystore..."
keytool -genkeypair -v -storetype JKS \
  -keystore "$KEYSTORE" \
  -alias "$ALIAS" \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -dname "CN=Prep1st, OU=Mobile, O=Prep1st, L=City, ST=State, C=US"

# Step 2: Export certificate for Google Play
echo ""
echo "Step 2: Exporting certificate..."
keytool -exportcert -v -keystore "$KEYSTORE" -alias "$ALIAS" -file "$CERT"

echo ""
echo "=========================================="
echo "  Done!"
echo "=========================================="
echo ""
echo "Created:"
echo "  - $KEYSTORE (keystore - keep this and your password safe!)"
echo "  - $CERT (certificate - upload this to Google Play Console)"
echo ""
echo "Next steps:"
echo "  1. Go to Google Play Console → Your app → Setup → App signing"
echo "  2. Upload $CERT when prompted during the key reset process"
echo "  3. Save your keystore password - you'll need it for EAS builds!"
echo ""


