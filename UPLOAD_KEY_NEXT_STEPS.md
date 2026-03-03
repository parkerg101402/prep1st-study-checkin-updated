# Upload Key Reset – Next Steps

Your upload key reset is scheduled to become valid on **Feb 20, 2026 at 5:57 PM UTC**.

Until then, you **cannot upload** new AABs or APKs to Google Play for this app.

---

## After the Key Becomes Valid (Feb 20, 2026)

### 1. Get your keystore file

You need the **.jks or .keystore** file that produces this fingerprint:
- **SHA1**: `D0:87:B0:6E:1E:5E:63:BC:7E:37:C2:C2:D8:20:E5:68:F2:F1:9D:9D`

**If you generated the key during the reset:**
- You created a keystore when you exported the certificate
- Search for `*.jks` or `*.keystore` in Downloads and project folders
- It may be named `upload-keystore.jks`, `upload_key.jks`, or similar

**If Google generated the key:**
- Go to [Play Console](https://play.google.com/console) → Your app → **Setup** → **App signing**
- Look for **Download** or **Export** for the new upload key
- Download the keystore file

### 2. Place it in your project

```
sat-study-checkin/upload-keystore.jks
```

### 3. Update eas.json

Replace the placeholders in `eas.json` with your real values:

- `REPLACE_WITH_KEYSTORE_PASSWORD` → your keystore password
- `REPLACE_WITH_KEY_ALIAS` → key alias (run `keytool -list -keystore upload-keystore.jks` to see it)
- `REPLACE_WITH_KEY_PASSWORD` → key password (often same as keystore password)

### 4. Build and submit

```bash
npx eas-cli build --platform android --profile production
```

After the build completes, submit to Google Play. The AAB will be signed with your new upload key.

---

## If You Didn’t Request the Reset

If you did not request this reset, cancel it immediately in Play Console to avoid being locked out.


