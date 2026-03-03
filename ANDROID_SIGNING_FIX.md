# Fix Android Signing Key Mismatch

Google Play expects your app to be signed with this certificate:
- **Expected SHA1**: `D0:87:B0:6E:1E:5E:63:BC:7E:37:C2:C2:D8:20:E5:68:F2:F1:9D:9D`

Your current EAS build is using a different key:
- **Current SHA1**: `3C:62:00:8D:BA:8D:27:54:82:7F:1A:0F:E1:ED:B5:40:D2:CA:A8:75`

You must use the **original keystore** that produced the expected fingerprint.

---

## Option 1: You Have the Original Keystore (.jks or .keystore)

If you have the keystore file from your first successful upload:

### Step 1: Place the keystore in your project

Put the file in your project (e.g. `./android-keystore.jks`) and add to `.gitignore`:

```
android-keystore.jks
*.jks
*.keystore
```

### Step 2: Configure eas.json

Add credentials to your production Android build:

```json
"production": {
  "android": {
    "buildType": "app-bundle",
    "credentialsSource": "local",
    "keystorePath": "./android-keystore.jks",
    "keystorePassword": "YOUR_KEYSTORE_PASSWORD",
    "keyAlias": "YOUR_KEY_ALIAS",
    "keyPassword": "YOUR_KEY_PASSWORD"
  },
  ...
}
```

### Step 3: Rebuild

```bash
npx eas-cli build --platform android --profile production
```

---

## Option 2: Use EAS Credentials (If Original Build Was EAS)

If your first upload was built with EAS (possibly a different Expo account or project):

### Step 1: Check stored credentials

```bash
npx eas-cli credentials
```

Select **Android** → **production**. See if a keystore is already stored.

### Step 2: If wrong credentials exist, remove and re-add

You may need to use the Expo account that created the original build. Or if credentials were overwritten, you'll need the original keystore file (Option 1).

---

## Option 3: Get the Keystore from Google Play (If Using Play App Signing)

If you use **Google Play App Signing**:

1. Go to [Google Play Console](https://play.google.com/console) → Your app → **Setup** → **App signing**
2. Check if you're enrolled in Play App Signing
3. Under **App signing key certificate**, you'll see the certificate Google uses
4. Under **Upload key certificate** – this is what you sign your AAB with before upload

If you lost your upload key, Google can reset it. Go to **Setup** → **App signing** → **Request upload key reset**. You'll need to prove app ownership.

---

## Option 4: Find the Original Keystore

The expected key (D0:87:B0...) was used for a previous upload. Check:

- **Other computers** – search for `*.jks`, `*.keystore`, `upload-keystore.jks`
- **Backups** – Time Machine, cloud backups, old project copies
- **Other Expo accounts** – Log in at [expo.dev](https://expo.dev) and check if another account has this project's credentials
- **Old project folders** – `prep1st`, `sat-study-checkin` backups, etc.

---

## Verify Your Keystore Fingerprint

To check if a keystore matches the expected SHA1:

```bash
keytool -list -v -keystore your-keystore.jks -alias your-key-alias
```

Look for **SHA1:** in the output. It should match:
`D0:87:B0:6E:1E:5E:63:BC:7E:37:C2:C2:D8:20:E5:68:F2:F1:9D:9D`

---

## If You Cannot Find the Original Keystore

- **Contact Google Play Support** – They may help with key reset for established apps
- **Last resort** – Create a new app listing in Play Console with a new package name (e.g. `com.prep1st.satstudy2`) and start fresh. Existing users would need to install the new app.


