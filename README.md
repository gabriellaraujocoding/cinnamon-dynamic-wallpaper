# cinnamon-window-aware-wallpaper

A small **Cinnamon (Linux Mint)** extension that automatically switches your desktop background between **two wallpapers**:

- **Wallpaper A** when **no windows are visible** (all minimized / “clear desktop”)
- **Wallpaper B** when **at least one window is visible** (“working mode”)

This is useful if you prefer a background when the desktop is clear and another background while working.

## Features
- Two wallpapers (**A = empty**, **B = busy**) with automatic switching
- Separate **picture aspect** for A and B:
  - Mosaic, Centered, Scaled, Stretched, Zoom, Spanned
- Optional: **Only consider windows on the current workspace**
- Optional: **Count only NORMAL/DIALOG windows** (ignores desktop/docks/utility windows)
- Adjustable **Polling interval** and **Switch delay** (to avoid flicker)
- Works well with **Show Desktop**

## How it works
The extension periodically checks the current window visibility state and decides which “mode” applies:

- **Empty mode**: no windows visible → apply Wallpaper A (+ its aspect)
- **Busy mode**: one or more windows visible → apply Wallpaper B (+ its aspect)

The switch delay can be used to prevent rapid toggling during animations (minimize/restore/Show Desktop).

## Settings
- **Wallpaper A**: background used when no windows are visible
- **Wallpaper B**: background used when a window is visible
- **Wallpaper A aspect**: how Wallpaper A is rendered (mosaic/centered/scaled/stretched/zoom/spanned)
- **Wallpaper B aspect**: how Wallpaper B is rendered (mosaic/centered/scaled/stretched/zoom/spanned)
- **Only consider windows on the current workspace**: ignores windows on other workspaces
- **Count only NORMAL/DIALOG windows**: ignores docks, desktop windows, and similar utility windows
- **Polling interval (ms)**: how often the extension checks window visibility
- **Switch delay (ms)**: how long the “new state” must remain stable before switching (avoids flicker)

## Usage
1. Enable the extension in **System Settings → Extensions**.
2. Click the **settings** icon for the extension.
3. Choose **Wallpaper A** and **Wallpaper B**, and (optionally) their aspects.
4. Minimize all windows or use **Show Desktop** to trigger Wallpaper A.
5. Open any window to trigger Wallpaper B.

## Download

Choose **one** of the options below:

### Option 1: Git clone (recommended)
HTTPS:
```bash
git clone --depth 1 https://github.com/gabriellaraujocoding/cinnamon-window-aware-wallpaper.git
```

SSH (only if you have GitHub SSH keys configured):
```bash
git clone --depth 1 git@github.com:gabriellaraujocoding/cinnamon-window-aware-wallpaper.git
```

### Option 2: Download ZIP (no Git required)
1. Open the repository on GitHub
2. Click the green **Code** button
3. Click **Download ZIP**

### Option 3: Download from Releases
1. Open the **Releases** page on GitHub
2. Open the latest release
3. Download **Source code (zip)**

## Install
Copy the extension files to Cinnamon’s local extensions directory.

```bash
UUID="window-aware-wallpaper@local"
DEST="$HOME/.local/share/cinnamon/extensions/$UUID"

rm -rf "$DEST"
mkdir -p "$DEST"

cp -a extension.js metadata.json settings-schema.json media "$DEST/"
```

Restart Cinnamon and enable it in **System Settings → Extensions**.

## Compatibility
- Tested on **Cinnamon 6.2.x** (e.g., 6.2.9).
- Cinnamon uses the `cinnamon-version` field in `metadata.json` to decide compatibility.
  If you want to support additional Cinnamon versions, add them (major.minor) to the list, e.g.:
  `["6.2", "6.0", "5.8"]`.

## Debug / Troubleshooting
If Cinnamon says “something went wrong while loading …”, check logs:

```bash
tail -f ~/.xsession-errors
```

You can also open Cinnamon’s Looking Glass:
- Press **Alt+F2**
- Type `lg`
- Go to **Extensions** and inspect the error details

## Credits
- Developed and maintained for Cinnamon by **Gabriell Araujo (2025)**.

## License
**GPL-2.0-or-later**

## Screenshots

https://github.com/user-attachments/assets/9557bc86-8a13-45f0-ac98-9a8389055bf9
