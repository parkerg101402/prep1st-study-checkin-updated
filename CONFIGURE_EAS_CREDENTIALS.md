# Configure EAS Android Credentials

Now that Google Play has accepted your upload certificate, you need to configure EAS to use your keystore for signing Android builds.

## Prerequisites

✅ Your keystore file: `upload-keystore.jks`  
✅ Keystore password (you confirmed you know it)  
✅ Key alias: `upload`  
✅ Key password (usually same as keystore password)

## Steps

### 1. Run EAS Credentials Manager

```bash
cd /Users/grantparker/sat-study-checkin
npx eas-cli credentials
```

### 2. Select Android Platform

When prompted, select:
- **Android**

### 3. Select Your App

Select:
- **Prep 1st** (or your app name)

### 4. Select Build Profile

Select:
- **production** (or the profile you use for store builds)

### 5. Manage Android Credentials

Select:
- **Set up a new Android keystore** (or **Update Android keystore** if one exists)

### 6. Provide Keystore Details

When prompted, provide:

- **Keystore path**: `/Users/grantparker/sat-study-checkin/upload-keystore.jks`
- **Keystore password**: (enter your keystore password)
- **Key alias**: `upload`
- **Key password**: (usually same as keystore password)

### 7. Verify Configuration

EAS will verify the keystore and store the credentials securely.

## Important Notes

⚠️ **Wait Until March 1, 2026 at 8:51 PM UTC**

The new upload key won't be active until then. You cannot upload new app bundles until that time.

## After the Key Becomes Active

Once the key is active (after Mar 1, 2026 at 8:51 PM UTC):

1. **Build a new Android App Bundle:**
   ```bash
   npx eas-cli build --platform android --profile production
   ```

2. **Submit to Google Play:**
   ```bash
   npx eas-cli submit --platform android
   ```

The build should now be signed with the correct key that matches Google Play's expected certificate.

## Troubleshooting

If you encounter issues:

- Make sure the keystore path is absolute (starts with `/Users/...`)
- Verify the password is correct using:
  ```bash
  ./scripts/verify-keystore-password.sh
  ```
- Check the keystore fingerprint matches:
  ```bash
  ./scripts/verify-keystore-fingerprint.sh
  ```
  Should show: `SHA1: 58:8A:AC:44:C5:8B:87:F3:FC:EE:10:38:52:A3:B4:23:23:83:E1:C5`


