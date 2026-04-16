# Google Drive backup setup

This app now includes the Phase 1 foundation for Google Drive cloud backup.

## What you need

Create a Google Cloud project and enable:

- Google Drive API
- OAuth consent screen

Then create OAuth client IDs for:

- Web application
- Android application using package name `com.kiet.portfoliotracker`

## Local configuration

1. Copy `.env.example` to `.env`
2. Fill in these values:

- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`
- `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`

## What happens after setup

- Tap **Connect Google Drive** in Settings
- Sign in with your Google account
- The app stores backup data in your Google Drive app data folder
- You can restore the data later on a new phone with the same Google account

## Notes

- This is the free personal-use option
- Data is stored in your Google account rather than a paid hosted database
- Automatic backup runs after supported portfolio changes once Drive is connected
