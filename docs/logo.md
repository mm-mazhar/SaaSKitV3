| File | What it is |
| --- | --- |
| `public/brand/logo-mark.svg` | The master vector, 349 bytes |
| `components/brand/logo-mark.tsx` | The same mark as a React component; it takes the theme's colour |
| `public/brand/logo-email.png` | For Supabase Storage (emails) |
| `favicon.png` / `.ico` / `-16x16` / `-32x32` | Replaced. `favicon.png` is now 22 KB instead of 568 KB, and the `.ico` holds 16, 32 and 48px. |
| `apple-touch-icon.png`,<br>`android-chrome-192x192.png`,<br>`android-chrome-512x512.png` | New. The layout and `site.webmanifest` already pointed to these, but they didn't exist, so those icons were broken. |