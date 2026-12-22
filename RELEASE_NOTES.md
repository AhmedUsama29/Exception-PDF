## Exception PDF v1.0.9 — Windows & Android

### New Features
- **Study / Pomodoro Timer** (Windows): compact clock button in the top bar with live countdown badge, `15m / 25m / 45m / 60m` presets or custom minutes, Start/Pause/Reset, and a soft Web Audio chime (`0 KB`).
- **Customizable Periodic Reminder (`تذكير`)** (Windows): inside the **`⋮` More** menu — toggle on/off, repeat every `5 / 10 / 15 / 30 / 60 min`, customize the message (default: *اذكر الله*), preview immediately, and auto-saves your settings.

### Fixes & Improvements
- **Arabic Keyboard & Wacom Keystroke Shortcuts** (Windows): shortcuts now work reliably on **Arabic & English** keyboard layouts — including **Wacom synthetic keystrokes** (`e.code` → `e.keyCode` → Arabic Unicode fallback).
- **Laser Pointer Fix** (Windows): glowing red dot now appears immediately on selecting the tool (no initial click needed) and trail duration increased from `1.4s` to **`2.8s`**.
- **Themed Unsaved Tab Close Modal** (Windows): replaced native `confirm()` with the sleek in-app modal (`Discard` / `Cancel` / `Save & Close`).
- **Popover Click Fix** (Windows): clicking inside *Reminder*, *Timer*, *Translate*, *Bookmarks*, and *More* popovers no longer closes them prematurely.
- **Repo Cleanup**: updated `README.md` for Windows & Android and removed redundant `HOW_TO_RUN.txt`.

### Downloads
- **Windows:** download `ExceptionPDF.zip`, extract anywhere, double-click **`ExceptionPDF.vbs`**.
- **Android:** download and install `ExceptionPDF-Android.apk`.
