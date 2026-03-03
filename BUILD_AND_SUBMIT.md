# Prep1st – Build & Submit to App Stores

## Prerequisites

- **Expo account** – Log in with `npx eas-cli login`
- **Apple Developer Program** ($99/year) – [developer.apple.com](https://developer.apple.com)
- **Google Play Console** ($25 one-time) – [play.google.com/console](https://play.google.com/console)
- **EAS CLI** – `npm install -g eas-cli`

---

## Step 1: Build for Production

### Build both platforms

```bash
npx eas-cli build --platform all --profile production
```

Or build separately:

```bash
# iOS only
npx eas-cli build --platform ios --profile production

# Android only
npx eas-cli build --platform android --profile production
```

Builds run in the cloud and usually take 15–30 minutes. You’ll get a link to track progress.

---

## Step 2: Configure Submit Credentials

Edit `eas.json` and replace the placeholders in the `submit.production` section.

### iOS (App Store Connect)

1. **appleId** – Your Apple ID email (e.g. `you@email.com`)
2. **ascAppId** – App Store Connect App ID (numeric, from App Store Connect → Your App → App Information)
3. **appleTeamId** – Team ID (from [developer.apple.com/account](https://developer.apple.com/account) → Membership)

### Android (Google Play)

1. **serviceAccountKeyPath** – Path to your Google Play API key JSON
   - In Google Play Console: Setup → API access → Create service account
   - Download the JSON key and save it (e.g. `./google-play-key.json`)
   - Update the path in `eas.json`

2. **track** – `internal`, `alpha`, `beta`, or `production`

---

## Step 3: Submit to Stores

After builds finish, submit the latest build:

```bash
# Submit latest iOS build
npx eas-cli submit --platform ios --profile production --latest

# Submit latest Android build
npx eas-cli submit --platform android --profile production --latest
```

Or submit both:

```bash
npx eas-cli submit --platform all --profile production --latest
```

EAS will prompt for any missing credentials.

---

## Step 4: Finish in Store Dashboards

### Apple App Store Connect

1. Go to [appstoreconnect.apple.com](https://appstoreconnect.apple.com)
2. Open your app → select the new build
3. Add “What’s New” text
4. Submit for review

### Google Play Console

1. Go to [play.google.com/console](https://play.google.com/console)
2. Open your app → Production (or chosen track)
3. Create a new release and select the uploaded AAB
4. Add release notes and submit for review

---

## Current Version Info

- **Version**: 1.0.3
- **iOS buildNumber**: 6
- **Android versionCode**: 4
- **Bundle ID / Package**: `com.prep1st.satstudy`

---

## Troubleshooting

- **“Not logged in”** – Run `npx eas-cli login`
- **iOS credentials** – EAS can generate and manage certificates and provisioning profiles
- **Android key** – Ensure the service account has “Release manager” or equivalent permissions in Play Console


