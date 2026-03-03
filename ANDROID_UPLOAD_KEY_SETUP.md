# Use Your Google Play Upload Key with EAS Build

Your upload certificate (SHA1: `D0:87:B0:6E:1E:5E:63:BC:7E:37:C2:C2:D8:20:E5:68:F2:F1:9D:9D`) must be used to sign every AAB you upload to Google Play.

---

## Step 1: Get Your Upload Keystore File

You need the **.jks or .keystore file** that produces this fingerprint.

### If Google generated it for you

1. Go to [Google Play Console](https://play.google.com/console) → Your app
2. **Setup** → **App signing**
3. Under **Upload key certificate**, look for **Download** or **Export** – Google may let you download the private key if they created it
4. If you see it, download and save as `upload-keystore.jks` in your project root

### If you created it yourself

Search your computer and backups for:
- `upload-keystore.jks`
- `*.jks` or `*.keystore` in old project folders
- Any keystore you used for the first successful upload

### Verify the keystore

```bash
keytool -list -v -keystore upload-keystore.jks
```

Enter the keystore password when prompted. The **SHA1** in the output must be:
`D0:87:B0:6E:1E:5E:63:BC:7E:37:C2:C2:D8:20:E5:68:F2:F1:9D:9D`

---

## Step 2: Configure EAS to Use Your Keystore

Once you have the keystore file:

1. Place it in your project root: `sat-study-checkin/upload-keystore.jks`
2. Add to `.gitignore` (already done for `*.jks`)
3. Update `eas.json` as shown in the next section

---

## Step 3: eas.json Configuration

Add these fields to `build.production.android` in `eas.json`:

```json
"production": {
  "android": {
    "buildType": "app-bundle",
    "credentialsSource": "local",
    "keystorePath": "./upload-keystore.jks",
    "keystorePassword": "YOUR_KEYSTORE_PASSWORD",
    "keyAlias": "YOUR_KEY_ALIAS",
    "keyPassword": "YOUR_KEY_PASSWORD"
  },
  ...
}
```

Replace:
- `YOUR_KEYSTORE_PASSWORD` – keystore password
- `YOUR_KEY_ALIAS` – key alias (from `keytool -list`, often `upload` or `key0`)
- `YOUR_KEY_PASSWORD` – key password (may match keystore password)

---

## Step 4: Rebuild and Submit

```bash
npx eas-cli build --platform android --profile production
```

After the build finishes, submit to Google Play. The AAB will be signed with your upload key.

---

## If You Don't Have the Keystore

If you can't find or download it:

1. **Play Console** → **Setup** → **App signing** → **Request upload key reset**
2. Follow Google’s process to prove ownership and get a new upload key
3. Download the new keystore if Google provides it
4. Configure EAS with the new keystore


