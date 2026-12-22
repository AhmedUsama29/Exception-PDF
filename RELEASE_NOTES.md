## Exception PDF v1.0.11 — Windows & Android

### Improvements & Bug Fixes
- **Tab-Switch Scroll Fix** (Windows): fixed a race condition that could reset a PDF tab back to **Slide 1** when switching back from a short **Notebook** tab (`isRenderingTab` guard, pre-`await` scroll snapshot, and momentum stop on tab switch).
- **Reliable Session Restore (`Keep in Session`)** (Windows):
  - Previous tabs only reopen when you explicitly choose **`Keep in Session`** on exit.
  - Kept session tabs are now properly restored **even when launching the app by double-clicking a new PDF** from File Explorer.
- **Default Periodic Reminder** (Windows): enabled **by default** every **5 minutes** with the message **`صلي على النبي`** (click anywhere on the banner to dismiss, and customize or disable anytime in **`⋮` → Reminder**).

### Downloads
- **Windows:** users on **`v1.0.10`** will get a one-click **`Update Now`** banner inside the app — or download `ExceptionPDF.zip` below.
- **Android:** download and install `ExceptionPDF-Android.apk` (or tap the in-app **`Download`** banner).
