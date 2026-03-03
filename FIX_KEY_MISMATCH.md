# Fix Upload Key Mismatch

Your keystore fingerprint doesn't match what Google has. You need to upload the **correct certificate** from your keystore.

---

## Your keystore fingerprint (what Google MUST have)

**SHA1:** `58:8A:AC:44:C5:8B:87:F3:FC:EE:10:38:52:A3:B4:23:23:83:E1:C5`

---

## Step 1: Export a fresh certificate

Run this to create the certificate file to upload:

```bash
cd /Users/grantparker/sat-study-checkin
./scripts/export-cert-for-google.sh
```

This creates **`upload_cert_for_google.der`** – this is the file to upload.

---

## Step 2: Request another upload key reset

1. Go to [Google Play Console](https://play.google.com/console) → Your app
2. **Setup** → **App signing**
3. Click **Request upload key reset**
4. Follow the flow until you're asked to **upload your certificate**

---

## Step 3: Upload the CORRECT file

When Google asks for your certificate, upload **only**:

```
/Users/grantparker/sat-study-checkin/upload_cert_for_google.der
```

**Do NOT upload:**
- `deployment_cert.der` (app signing key – wrong!)
- `upload_cert.der` from Downloads
- Any other `.der` file

---

## Step 4: Wait for activation

After you submit, Google will activate the new key (usually within 24–48 hours).

---

## Step 5: Verify

Once active, in Play Console → App signing → Upload key certificate, the SHA1 should be:

`58:8A:AC:44:C5:8B:87:F3:FC:EE:10:38:52:A3:B4:23:23:83:E1:C5`

---

## Step 6: Add keystore to EAS and build

```bash
npx eas-cli credentials
# Upload upload-keystore.jks with your password

npx eas-cli build --platform android --profile production
```


