# Real Tabletop for TTRPG

RTT is an Obsidian plugin for displaying maps and images on a second monitor, TV, or projector. Designed for tabletop RPGs, it provides precise multi-monitor control and tactical grid overlays.

## Features

### Multi-monitor support
- Detects all connected displays automatically
- Choose which display to use (or auto-select secondary monitor)
- Precise window positioning via Electron API
- Full-screen mode with hidden UI

### Tactical grid overlay
- Customizable grid for maps
- Adjust grid color, size, and opacity
- Toggle grid on/off from control panel

### Send images
- Send images from:
  - Control panel
  - File menu (right-click on image file)
  - Context menu (right-click on image in editor)
  - Plugin API
- Supports common formats:
  - png
  - jpg / jpeg
  - gif
  - svg
  - webp

### Live refresh
- Automatically updates when source image file changes in vault

### Clean display
- Black background for immersive viewing
- Hidden Obsidian UI in popout window
- Close with double-click or ESC

## Commands

- **Open Map Control Panel** — Opens the control panel for monitor selection
- **Send Active Image to Table** — Sends the currently active image file

## Settings

### Grid settings
- **Default grid size** — Grid cell size in pixels
- **Default grid color** — Color of grid lines
- **Default grid opacity** — Transparency of grid lines (0-100%)

### Window settings
- **Auto-open on send** — Opens popout window automatically when content is sent

## Control Panel

The DnD Map Control panel provides:
- Monitor selection dropdown with resolution info
- Refresh button to re-detect displays
- Open window button
- Clear screen button
- Grid toggle button
- Grid settings (color, size, opacity)

## Plugin API

Other plugins can send content directly to DnD Interactive Table:

### Send a note
```ts
await plugin.sendNoteByPath(path);
```

### Send markdown
```ts
await plugin.sendMarkdown(markdown, sourcePath);
```

### Send an image
```ts
await plugin.sendImageByPath(path);
```

### Send a PDF
```ts
await plugin.sendPdfByPath(path);
```

## Intended use

This plugin is useful for:
- Tactical battle maps on second monitor
- Grid overlays for miniatures
- Player-facing images and handouts
- Full-screen display on TV/projector
- Precise multi-monitor setups

## How it works

1. Open the **DnD Map Control** panel (ribbon icon or command)
2. Select which monitor to use from the dropdown
3. Click **Открыть на экране** to open the popout window
4. Send images via:
   - Right-click on image file → Send to screen
   - Right-click on image in editor → Send to screen
   - Control panel → Select image
5. Toggle grid overlay as needed for tactical maps

## Notes

- Requires Obsidian desktop app (Electron)
- Works best with multiple monitors
- Popout window can be closed with double-click or ESC
- Grid overlay is optional and can be toggled per session
- For advanced map features (tokens, markers), pair with Zoom Map or similar plugins

## License
MIT