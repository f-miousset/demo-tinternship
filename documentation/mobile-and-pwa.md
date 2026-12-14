# Mobile and PWA

All of it is inherited from the real app, unmodified: `viewport-fit=cover`,
safe-area padding, `overscroll-behavior-y: none`, the 44 px targets, the
floating glass header and tab bar, the three-position System/Light/Dark switch
(stamped before paint by `theme-boot.js`, a file because the CSP forbids inline
scripts), the manifest, the maskable icons and the service worker
(`app/frontend/public/`). The service worker never touches `/api`, so it does
not cache the demo's prebuilt documents. It registers on the window's `load`
event, which is why the demo's entry must import the app statically
([gotchas.md](gotchas.md)).

**`System` shows what it resolves to** (since 2026-12-14, Liquid Glass recipe § 4.1b, AUDIT A-006): wherever the System icon is drawn it wears a small sun or moon for the theme the device is giving right now, and its accessible name adds "currently light" or "currently dark". Without it, on a light device System and Light looked identical, so following the device could not be told from agreeing with it today.

The demo adds two things of its own (`demo/src/demo.css`, on the app's tokens):

- **The Demo pill** — bottom-left, at the height of the app's floating action
  button (`.fab-dock`, bottom-right), so the two read as one row above the tab
  bar and neither covers it; at `sm` and up, the bottom-left corner.
- **The auto-fill toast** — at the *top*. Every sheet that holds an
  auto-filled box rises from the bottom, and a toast down there covered the
  very field it was describing.

Check both at 375 px in light and dark after any resync.
