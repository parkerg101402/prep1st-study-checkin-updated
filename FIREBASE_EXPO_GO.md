# Testing Firebase in Expo Go

To use the Firebase database (Auth, Firestore, Storage) when running the app in Expo Go:

## 1. Create your `.env` file

If you have a backup from before:

```bash
cp .env.backup .env
```

Or create a new `.env` from the template:

```bash
cp env.example.txt .env
```

Then edit `.env` and add your Firebase config values from the [Firebase Console](https://console.firebase.google.com/) (Project Settings → Your apps → Web app config).

## 2. Required variables

| Variable | Where to find it |
|----------|------------------|
| `EXPO_PUBLIC_BACKEND_SERVICE` | Set to `firebase` |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Firebase Console → Project Settings |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | `your-project.firebaseapp.com` |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Your Firebase project ID |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | `your-project.appspot.com` |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | From Firebase config |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | From Firebase config |

## 3. Restart Expo with cache clear

Env vars are loaded when the dev server starts. After creating or editing `.env`:

```bash
npm start -- --clear
```

Or press `r` in the terminal to reload, but a full restart is more reliable for env changes.

## 4. Verify Firebase is active

When the app loads:

- **Firebase active**: You see the login screen and can sign up / log in with Firebase Auth. Data is stored in Firestore.
- **Local backend**: You see a console warning: `EXPO_PUBLIC_FIREBASE_* env vars missing. Using local backend...`

## 5. Firebase Auth persistence (optional)

For auth to persist across app restarts in Expo Go, add `@react-native-async-storage/async-storage` (already in your project) and configure Firebase Auth to use it. That setup is already in place if you use the Firebase backend.

## Troubleshooting

- **"auth/invalid-api-key"**: Check that `.env` has the correct values and that you restarted Expo with `--clear`.
- **Env vars not loading**: Ensure variable names start with `EXPO_PUBLIC_` and that Expo was restarted after editing `.env`.
- **`.env` permission errors**: If you see `EPERM` when reading `.env`, try `chmod 644 .env` or move the file and recreate it.

