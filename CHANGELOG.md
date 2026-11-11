# Changelog

All notable changes to Switch Themes Studio (Windows app and website). Format: [Semantic Versioning](https://semver.org/) — MAJOR.MINOR.PATCH. [Version française](CHANGELOG.fr.md).

## [1.0.0] — 2026-11-11

First public release.

### Windows app
- **Guided theme creator** (default screen, "galaxy" look, inspired by the Themezer creator): name and author, then one item per console menu (target menu, community layout or JSON, background with zoom / position / darken, icon replacements, live preview), then download a `.nxtheme` or build the SD card pack. Loads existing `.nxtheme` files. Your work is kept between launches.
- **Real preview of the console interface** and of the chosen layout, from the previews published with the Themezer layouts.
- **Works offline**: the 57 Themezer community layouts and their previews are built into the app.
- **Advanced editor** ("Advanced editor" button): 1280×720 canvas with 8 tabs; image / shape / text layers (move, resize, rotate, opacity, crop, align, distribute, lock, hide, duplicate, order); system buttons of the Home Menu and lock screen that can be moved, resized or removed (exported as layout patches); panel browser for every menu; `.szs` dump import for exact positions; layout gallery; media library; projects (`.stsproj`) with autosave, crash recovery and undo / redo; grid, snapping, zoom, full screen, compare with the original, interactive test mode.
- **Installer** (`SwitchThemeStudio-Setup.exe`): per-user install without administrator rights, Start menu and desktop shortcuts, entry in Windows *Apps* for uninstalling.
- **Update notification**: at launch the app checks GitHub; when a newer version is published it shows the release notes and offers to download and install it, then restarts on the new version.
- Custom title bar in the app's colours, new app icon.
- Real `.nxtheme` export (SARC + Yaz0, format v17) with validation before writing: image size and encoding, icon sizes, allowed files per menu, layout structure, firmware requirements.

### Website
- Online version of the theme creator (same code as the app), in English and French, with downloads as `.nxtheme` or `.zip` SD card pack. Nothing is uploaded.
- Home page with downloads, install guide, disclaimer and credits; docs pages for the version, changelog, README and license, in English and French.

### Console calibration
- Applet buttons, profile icons, clock / Wi-Fi / battery block and lock screen HOME button: exported positions calibrated on a real console (about ±15 px). The clock block grows from its right edge, like on the console.
- Lock screen preview rebuilt from a real console (news tiles, "Featured" button, HOME "Continue" button).
- Warning when a GIF or video is used: the console only shows a still image.

### Technical
- Windows host: .NET 8, WinForms + WebView2; a single self-contained exe (interface and layouts embedded) that acts as the installer when its name contains "Setup".
- `.nxtheme` engine in plain JavaScript with no dependency (SARC, Yaz0, BFLYT reader, validation), shared by the app and the website.
- Automated tests (Node) and an end-to-end test (`--smoke`); the website is deployed by GitHub Pages on every push.
- License: GPL-3.0. Community layouts: MPL-2.0.
