# Switch Themes Studio

Create custom Nintendo Switch themes (`.nxtheme`) for **NXThemes Installer** — with a Windows app or directly in your browser.

**[⬇ Download the installer](https://github.com/B-loom/Switch-Themes-Studio/releases/latest/download/SwitchThemeStudio-Setup.exe)** · [Portable .exe](https://github.com/B-loom/Switch-Themes-Studio/releases/latest/download/SwitchThemeStudio.exe) · [Online editor](https://b-loom.github.io/Switch-Themes-Studio/create.html) · [Website](https://b-loom.github.io/Switch-Themes-Studio/) · [Version française](README.fr.md)

## Features
- **Every menu**: Home Menu, lock screen, all apps, settings, news, user page, player selection.
- **Background**: drop any image, then zoom, move and darken it; cropped to 1280×720 automatically.
- **Community layouts**: the 57 public Themezer layouts (two rows of games, side menus…) with a real preview. Built into the app, so it works offline.
- **Icon replacements**: applet icons (album, eShop, controllers, settings, sleep, news, NSO, game cards, GameShare) and the lock screen HOME icon, resized automatically.
- **Real export**: genuine `.nxtheme` files (SARC + Yaz0, format v17), one per menu, or an SD card pack. Each file is rebuilt and re-read before it is written.
- **Load existing `.nxtheme` files** to edit them.
- **Advanced editor** (Windows app only): layers, free placement of system buttons, projects, `.szs` dump import.
- **Automatic updates** (Windows app): see below.

## Install the Windows app
1. Download **SwitchThemeStudio-Setup.exe** from the [latest release](https://github.com/B-loom/Switch-Themes-Studio/releases/latest).
2. Run it and click **Install**. It installs for your user only, into `%LOCALAPPDATA%\Programs\Switch Themes Studio`; no administrator rights needed. Windows SmartScreen may warn about an unknown publisher (the app is not code-signed): choose *More info → Run anyway*.
3. Launch it from the Start menu. Uninstall it from *Settings → Apps*; your projects (`Documents\Switch Theme Studio`) are kept.

Requires Windows 10/11 with the Microsoft Edge WebView2 Runtime, which is already installed on up-to-date systems. The portable `SwitchThemeStudio.exe` runs without installing anything.

## Updates
When the app starts, it checks the latest release on GitHub. If a newer version exists, it shows a notification with the release notes and offers to **download and install it**; the app then restarts on the new version. Offline, nothing happens.

## Use the website
The [online editor](https://b-loom.github.io/Switch-Themes-Studio/create.html) is the same theme creator as the app, running in your browser (English or French). Themes are built on your computer and downloaded; nothing is uploaded.

## Install a theme on your Switch
1. Build your theme, then download the SD card pack (or a single `.nxtheme`).
2. Copy the `themes` folder to the root of your SD card.
3. Open **NXThemes Installer** from the Homebrew Menu (preferably on emuMMC), install the theme, then reboot.

Nothing is ever sent to or installed on your console automatically.

## Limitations
- The Switch only accepts a **still image** as a background: GIF and video files are previewed, but only one frame is exported.
- The live preview is approximate. With a community layout, the preview shows Themezer's screenshot of that layout, without your replaced icons.
- Free placement of buttons (advanced editor) is calibrated on a real console to about ±15 px; resizing, rotating and hiding are exact.
- Tested on firmware 20 with Atmosphère. Other firmwares may need a matching layout variant.

## Build from source
```
powershell -ExecutionPolicy Bypass -File Build\build.ps1
```
Requires the .NET 8+ SDK and Node.js. It outputs `Build\dist\SwitchThemeStudio-<version>\SwitchThemeStudio.exe` (portable) and `Build\dist\SwitchThemeStudio-Setup.exe` (the same file: it behaves as an installer when its name contains "Setup").
- Tests: `node Tests\run-tests.mjs`; end-to-end test: `SwitchThemeStudio.exe --smoke`.
- Website: `node Build\build-site.mjs` builds `Build\site`; GitHub Pages deploys it on every push (`.github/workflows/pages.yml`).
- Community layouts: `node Build\fetch-layouts.mjs` refreshes `Assets\layouts`.

## Project layout
- `Sources/App` — Windows host (.NET 8, WinForms + WebView2), installer and updater.
- `Sources/Web` — interface shared by the app and the website; `js/core` holds the `.nxtheme` engine (SARC, Yaz0, validation, layouts).
- `Site` — website pages (home, docs, English translation of the editor).
- `Assets`, `Build`, `Tests`, `Documentation` (`FORMAT.md`: the NXTheme format).

## Credits
- This project was **created by Claude**, Anthropic's AI.
- Original project: **[Themezer](https://github.com/ThemezerNX/Themezer)**, and mainly its theme creator **[themezer.net/create/switch/theme](https://themezer.net/create/switch/theme)**.
- Community layouts and previews: [ThemezerNX/Layouts](https://github.com/ThemezerNX/Layouts) (MPL-2.0).
- `.nxtheme` format: [SwitchThemeInjector / NXThemes Installer](https://github.com/exelix11/SwitchThemeInjector) by exelix11.

## Disclaimer
This software is provided **"as is", without any warranty**. The author is **not responsible** for anything that may happen to your console, your data or your Nintendo account (crashes, boot problems, bans…). Custom themes require custom firmware; use them at your own risk, ideally on emuMMC. Not affiliated with Nintendo or Themezer. Nintendo Switch is a trademark of Nintendo.

## License
[GNU GPL v3.0](LICENSE). The community layouts in `Assets/layouts` are distributed under the Mozilla Public License 2.0 (see `Assets/layouts/LICENSE-ThemezerNX-Layouts.txt`).
