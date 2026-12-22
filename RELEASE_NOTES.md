## Exception PDF v1.0.10 — Windows & Android

### New Features
- **One-Click In-App Auto-Updater** (`0` extra dependencies):
  - **Windows:** automatically checks GitHub Releases on startup and shows a sleek **`Update Now`** banner when a newer version drops — downloads only the lightweight source package (no `171 MB` re-download!), preserves your settings/shortcuts/bookmarks, and restarts cleanly. Also available manually via **`⋮` → Check for Updates**.
  - **Android:** checks GitHub Releases on startup and shows a one-tap **`Download`** banner for the latest `.apk`.
- **One-Click Copy Slide Screenshot (`📷`)** (Windows): click the camera icon next to the Bookmark button to copy the **entire current slide** (PDF page + ink strokes + highlights + snipped images + Arabic/English text notes) directly to your Windows clipboard — paste anywhere with `Ctrl+V`.

### Polish
- **Click-to-Dismiss Reminder Banner** (Windows): click anywhere on the periodic reminder card to dismiss it immediately (no need to aim for the `×`).
- **CI Auto-Version Stamping**: GitHub Actions automatically stamps `package.json` from the release tag on every build.

### Downloads
- **Windows:** download `ExceptionPDF.zip`, extract anywhere, double-click **`ExceptionPDF.vbs`**.
- **Android:** download and install `ExceptionPDF-Android.apk`.
