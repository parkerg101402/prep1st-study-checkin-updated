# Create New Upload Keystore

## Step 1: Run the script

In your terminal:

```bash
cd /Users/grantparker/sat-study-checkin
./scripts/create-upload-keystore.sh
```

When prompted:
- **Enter keystore password**: Choose a strong password and **write it down**
- **Re-enter password**: Same password
- **Key password**: Press Enter to use the same as keystore password

---

## Step 2: Save your password

Store the password somewhere safe:
- Password manager (1Password, LastPass, etc.)
- Secure note
- You'll need it for EAS builds and future uploads

---

## Step 3: Upload certificate to Google Play

1. Go to [Google Play Console](https://play.google.com/console) → Your app
2. **Setup** → **App signing**
3. Complete the upload key reset flow
4. When prompted to upload your certificate, select: **`upload_cert.der`** (created in your project root)
5. Submit the reset

---

## Step 4: Add keystore to EAS (after reset is active)

Once Google confirms the new key:

```bash
npx eas-cli credentials
```

1. Select **Android** → **production**
2. Choose **Keystore: Manage everything**
3. Select **Set up a new keystore** or **Upload existing keystore**
4. Upload **`upload-keystore.jks`**
5. Enter the password you saved
6. Enter key alias: **`upload`**

---

## Step 5: Build and submit

```bash
npx eas-cli build --platform android --profile production
```

Then submit to Google Play.


