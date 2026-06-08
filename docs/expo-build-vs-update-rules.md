# Expo Release Rules: Rebuild APK vs OTA Update

This document defines when we must run a full Android APK build and when we can ship changes using an over-the-air (OTA) update.

## Two Processes

1. Full rebuild (EAS Build): creates a new Android binary (APK/AAB).
2. OTA update (EAS Update): ships JavaScript/assets to existing installed app binaries.

## Quick Decision Rule

Use OTA update only when the change is JS/UI/business-logic/assets and does not change native runtime requirements.

Use full rebuild when native code/dependencies/config that affect the binary are changed.

## Decision Table

| Change type | OTA update only | Full rebuild required |
| --- | --- | --- |
| React/TypeScript logic in `app/` or `src/` | Yes | No |
| Styling/theme/text/content tweaks | Yes | No |
| Image/font/static assets only | Yes | No |
| Add/remove/update npm package that contains native module (Expo or React Native native libs) | No | Yes |
| Change Expo config plugins in `app.json` (`plugins` block) | No | Yes |
| Change Android package/id/versionCode, permissions, splash/icon native metadata | No | Yes |
| Upgrade Expo SDK / React Native version | No | Yes |
| Change `expo.version` when `runtimeVersion.policy = appVersion` | Usually No for old installs | Yes for new binary distribution |

## Why this is true for this project

Current config confirms OTA is enabled and channel-based:

- `app.json` has `updates.url` configured.
- `app.json` has `runtimeVersion.policy = appVersion`.
- `eas.json` defines channels (`development`, `preview`, `preview-ui`, `production`).

This means:

1. OTA updates can be published to a channel and received by installed builds on that same channel.
2. OTA compatibility is tied to runtime version (`expo.version` because of `appVersion` policy).
3. If runtime/native requirements change, old binary cannot load the new runtime, so rebuild is required.

## Standard Flows

### A) OTA update flow (fast)

Use this for JS-only changes.

1. Confirm no native/dependency/plugin changes.
2. Publish update to the target channel.
3. Open app and verify it fetches the update.

Example command:

```powershell
npx eas update --branch production --message "JS-only fixes"
```

Note: branch/channel mapping must match your EAS setup. Keep production users on the production channel/branch.

### B) Full APK rebuild flow (slow)

Use this when native/runtime-affecting changes exist.

1. Build APK with the correct profile.
2. Install/distribute new APK.
3. Then continue shipping JS fixes via OTA for that runtime.

Example command:

```powershell
npx eas build --platform android --profile production-apk --non-interactive
```

## Pre-Release Checklist

Run this checklist before deciding the path:

1. Did `package.json` dependency changes include native packages? If yes, rebuild.
2. Did `app.json` `plugins`, `android`, or runtime-related fields change? If yes, rebuild.
3. Did Expo SDK / React Native versions change? If yes, rebuild.
4. Are changes limited to TS/JS/UI/assets/business logic? If yes, OTA is acceptable.

## Team Rule (Default)

When uncertain, choose full rebuild for safety.

If we confirm changes are JS-only and runtime-compatible, use OTA update to save build time.
