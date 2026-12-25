# Set Points

A grow tracker that installs on an iPhone from Safari and works offline.

This repository holds the app only. Everything you enter stays in the browser storage on your own phone.

## Install
1. Open the site in Safari.
2. Share > Add to Home Screen.
3. Open it from the Home Screen icon. To bring data in: Setup > Backup > Restore from file.

## Files
- `app.js`: stage targets, nutrient charts and logic
- `index.html`: layout and colours
- `boot.js`: storage and backup
- `sw.js`: offline copy and updates

There is no build step. Push a change to `main` and the app downloads it the next time it opens online, then uses it the launch after that.

Fonts: Barlow, Barlow Condensed and JetBrains Mono, under the SIL Open Font License (see `fonts-license`).
