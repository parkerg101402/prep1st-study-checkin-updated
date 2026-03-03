# Fix Google Play Policy Issues

## Issues to Fix

1. ✅ **Privacy Policy URL** - Returns 404
2. ✅ **Account Deletion URL** - Returns 404  
3. ✅ **Data Deletion URL** - Returns 404
4. ✅ **Missing Login Credentials** - Need test account for reviewers

---

## Step 1: Set Up GitHub Pages (if not already done)

Your HTML files are in the `docs/` folder. You need to enable GitHub Pages:

1. Go to your GitHub repository: `https://github.com/parkerg101402/prep1st-study-checkin-updated`
2. Click **Settings** → **Pages**
3. Under **Source**, select **Deploy from a branch**
4. Select **main** (or **master**) branch
5. Select **/docs** folder
6. Click **Save**

Your pages will be available at:
- **Base URL**: `https://parkerg101402.github.io/prep1st-study-checkin-updated/`
- **Privacy Policy**: `https://parkerg101402.github.io/prep1st-study-checkin-updated/privacy-policy.html`
- **Account Deletion**: `https://parkerg101402.github.io/prep1st-study-checkin-updated/delete-account.html`

**Note**: Your current `app.json` points to `prep1st` repo. If you're using `prep1st-study-checkin-updated` repo, update the URLs accordingly. The format is: `https://[username].github.io/[repo-name]/[file].html`

---

## Step 2: Update URLs in Google Play Console

1. Go to [Google Play Console](https://play.google.com/console)
2. Select your app: **Prep1st SAT Study Check-In**
3. Go to **Policy** → **App content**

### Privacy Policy
1. Scroll to **"Privacy Policy"** section
2. Click **"Manage"** or **"Edit"**
3. Enter: `https://parkerg101402.github.io/prep1st-study-checkin-updated/privacy-policy.html`
4. Click **"Save"**

### Account Deletion
1. Scroll to **"Data safety"** section
2. Click **"Manage"** or **"Edit"**
3. Find **"Account deletion"** or **"Data deletion"**
4. Enter the URL: `https://parkerg101402.github.io/prep1st-study-checkin-updated/delete-account.html`
5. Click **"Save"**

### Data Deletion (if separate from account deletion)
1. In **"Data safety"** section
2. Find **"Data deletion"** or **"Request data deletion"**
3. Enter the same URL: `https://parkerg101402.github.io/prep1st-study-checkin-updated/delete-account.html`
4. Click **"Save"**

---

## Step 3: Provide Test Credentials for Reviewers

Google Play reviewers need test accounts to review your app.

1. Go to **Policy** → **App access**
2. Find **"App access"** section
3. Click **"Manage"** or **"Edit"**
4. Select **"Some or all functionality is restricted"** (if not already selected)
5. Fill in the **"Login credentials"** section:

### Option A: Create a Test Account (Recommended)

Create a dedicated test account for reviewers:

**Test Account Details:**
- **Email/Username**: `prep1st.reviewer@example.com` (or create a real test account)
- **Password**: `ReviewerTest2024!` (use a strong password)
- **Role**: Student or Instructor (whichever gives best access)

**Instructions for Reviewers:**
```
Test Account Credentials:
Email: [your-test-email]
Password: [your-test-password]

This test account has access to all app features. You can:
- View student study logs
- Upload study work (if student account)
- View instructor dashboard (if instructor account)
- Test all core functionality

If you need additional access, please contact: uprep1st@gmail.com
```

### Option B: Use Existing Account

If you prefer to use an existing account:
- Provide the email and password
- Make sure the account has access to all features reviewers need to test

6. Click **"Save"**

---

## Step 4: Verify URLs Are Working

Before submitting, verify all URLs are accessible:

1. **Privacy Policy**: 
   - Visit: `https://parkerg101402.github.io/prep1st-study-checkin-updated/privacy-policy.html`
   - Should load without errors

2. **Account Deletion**:
   - Visit: `https://parkerg101402.github.io/prep1st-study-checkin-updated/delete-account.html`
   - Should load without errors

3. **Test in Incognito/Private Mode**:
   - Open URLs in a private browser window to ensure they're publicly accessible

---

## Step 5: Update app.json (Optional)

If you want to update the privacy policy URL in your app code:

```json
"privacyPolicy": "https://parkerg101402.github.io/prep1st-study-checkin-updated/privacy-policy.html"
```

---

## Troubleshooting

### URLs Still Return 404

1. **Check GitHub Pages is enabled**: Settings → Pages → Should show "Your site is published at..."
2. **Wait 5-10 minutes**: GitHub Pages can take a few minutes to deploy
3. **Check branch and folder**: Make sure `/docs` folder is selected
4. **Check file names**: Files must be exactly `privacy-policy.html` and `delete-account.html`
5. **Clear browser cache**: Try opening URLs in incognito mode

### Test Credentials Don't Work

1. **Verify account exists**: Make sure the test account is actually created in your app
2. **Test login yourself**: Try logging in with the credentials you provided
3. **Check account status**: Make sure the account isn't locked or disabled
4. **Provide backup credentials**: Consider providing 2-3 test accounts in case one doesn't work

---

## Quick Checklist

- [ ] GitHub Pages enabled and pointing to `/docs` folder
- [ ] Privacy policy URL updated in Google Play Console
- [ ] Account deletion URL updated in Google Play Console  
- [ ] Data deletion URL updated in Google Play Console
- [ ] Test account created and credentials provided
- [ ] All URLs verified to work in browser
- [ ] Test account login verified to work

---

## After Fixing

Once all issues are resolved:

1. Go back to your app submission in Google Play Console
2. The policy issues should automatically clear (may take a few minutes)
3. You should be able to submit your app for review

If issues persist after 30 minutes, contact Google Play support.

