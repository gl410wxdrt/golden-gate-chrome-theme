# Single Manifest V3 Extension Without Companion Theme Package

Chrome Manifest V3 prohibits declaring `"theme"` alongside `"content_scripts"` or `"chrome_url_overrides"` inside a single `manifest.json`. Rather than shipping two separate packages (a Chrome Theme plus a companion extension), we decided to ship a single standalone Manifest V3 extension and leave Chrome's native Windows frame and tab bar colors to Chrome's default appearance settings.

## Considered Options

- **Companion Chrome Theme + Extension (2–3 packages)**: Gives native toolbar/tab coloring, but forces users to install, update, and switch multiple packages manually (especially for Light and Dark themes) and complicates distribution inside a private repo.
- **OS-level modification (MicaForEveryone / Windhawk) + Extension**: Closest match to native macOS traffic lights and translucent window frames, but introduces fragile Windows system dependencies outside Chrome.
- **Single Manifest V3 Extension (chosen)**: Keeps installation and maintenance to a single unpacked/private package while owning the full viewport experience (New Tab Start Page, wallpaper, websites, and video players).

## Consequences

- Chrome's outer window frame, native tab strip, and Windows minimize/maximize/close buttons are not themed by the extension.
- Light/Dark switching operates instantly inside the viewport (Start Page, websites, video players, and popup) without requiring the user to swap Chrome Themes.
