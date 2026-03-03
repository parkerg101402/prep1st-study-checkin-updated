#!/bin/bash
# Verify you know the password for upload-keystore.jks
# Run this and enter your password when prompted
cd "$(dirname "$0")/.."

echo "Enter your keystore password to verify:"
if keytool -list -keystore upload-keystore.jks -alias upload 2>&1; then
  echo ""
  echo "✓ Password is correct! You can use this keystore for EAS builds."
else
  echo ""
  echo "✗ Password failed. Try again or you'll need to create a new keystore."
  exit 1
fi


