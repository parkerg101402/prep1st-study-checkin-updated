# Google Play Service Account Setup

## Step 1: Create Service Account in Google Play Console

1. Go to [Google Play Console](https://play.google.com/console)
2. Select your app: **Prep1st SAT Study Check-In**
3. Navigate to: **Setup** → **API access**
4. Scroll down to **"Service accounts"** section
5. Click **"Create new service account"** (or use existing if you have one)
6. Click the link that says **"Google Cloud Platform"** (opens in new tab)

## Step 2: Create Service Account in Google Cloud

1. In Google Cloud Console, click **"Create Service Account"**
2. Fill in:
   - **Service account name**: `eas-submit` (or any name)
   - **Service account ID**: auto-generated
   - Click **"Create and Continue"**
3. Skip role assignment (click **"Continue"**)
4. Click **"Done"**

## Step 3: Create and Download JSON Key

1. In Google Cloud Console, find your service account in the list
2. Click on the service account email
3. Go to **"Keys"** tab
4. Click **"Add Key"** → **"Create new key"**
5. Select **JSON** format
6. Click **"Create"** - the JSON file will download automatically

## Step 4: Grant Permissions in Google Play Console

1. Go back to Google Play Console → **Setup** → **API access**
2. Find your service account in the list
3. Click **"Grant access"**
4. Select **"Release manager"** role (or **"Admin"** if you need full access)
5. Click **"Invite user"**

## Step 5: Save JSON Key in Your Project

1. Move the downloaded JSON file to your project directory:
   ```bash
   mv ~/Downloads/service-account-*.json /Users/grantparker/sat-study-checkin/google-play-service-account.json
   ```

2. Update `eas.json`:
   ```json
   "android": {
     "serviceAccountKeyPath": "./google-play-service-account.json",
     "track": "internal"
   }
   ```

   Or use `"track": "production"` if you want to submit to production directly.

## Step 6: Submit Your Build

```bash
npx eas-cli submit --platform android --profile production --latest
```

EAS will use the JSON key file automatically.

---

## Important Notes

- **Keep the JSON file secure** - don't commit it to git (it should be in `.gitignore`)
- The service account needs **"Release manager"** or **"Admin"** permissions
- You can reuse the same service account for future submissions

