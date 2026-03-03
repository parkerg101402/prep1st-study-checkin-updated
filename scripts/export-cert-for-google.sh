#!/bin/bash
# Export certificate from upload-keystore.jks for Google Play upload
# Use THIS file when doing the upload key reset - no other .der file!
cd "$(dirname "$0")/.."

KEYSTORE="upload-keystore.jks"
CERT="upload_cert_for_google.der"
ALIAS="upload"

if [ ! -f "$KEYSTORE" ]; then
  echo "Error: $KEYSTORE not found. Run create-upload-keystore.sh first."
  exit 1
fi

echo "Exporting certificate from $KEYSTORE..."
keytool -exportcert -v -keystore "$KEYSTORE" -alias "$ALIAS" -file "$CERT"

echo ""
echo "Created: $CERT"
echo ""
echo "This certificate has SHA1: 58:8A:AC:44:C5:8B:87:F3:FC:EE:10:38:52:A3:B4:23:23:83:E1:C5"
echo ""
echo "Upload THIS file to Google Play Console during the key reset."
echo "Do NOT upload: deployment_cert.der, upload_cert.der from Downloads, or any other .der file!"
echo ""


