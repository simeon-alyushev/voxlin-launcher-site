# Voxlin

**A modern, feature-rich Minecraft: Java Edition launcher.**

Voxlin is an independent Minecraft launcher designed to make managing Minecraft installations, modpacks, mods, shaders, resource packs, and game settings easier.

The project focuses on customization, performance, convenience, and giving players more control over their Minecraft experience.

---

## Features

### Game Management
- Create and manage multiple Minecraft installations.
- Support for Vanilla, Fabric, Quilt, Forge, and NeoForge.
- Import modpacks from `.mrpack` and `.zip` archives.
- Update installations or downgrade to older versions.
- Manage individual installation settings.
- Create and restore world backups.

### Mod and Content Management
- Integrated Modrinth and CurseForge catalogs.
- Download mods, resource packs, shaders, and modpacks.
- Automatically install required dependencies.
- Select specific versions of mods.
- Import and export modpacks.
- Install content directly through `voxlin://` links.

### Performance Optimization
- Built-in optimization tool.
- Automatic installation of compatible performance mods.
- Java memory configuration.
- Optimized Java launch arguments.
- Support for popular optimization mods, including Sodium, Lithium, FerriteCore, ModernFix, and more.

### Account System
- Microsoft account authentication.
- Minecraft: Java Edition license verification.
- Secure browser-based authentication.
- No need to share your Microsoft password with the launcher.

**Important:** A valid Minecraft: Java Edition license is required to play. Unlicensed and unsupported account types are not accepted.

### Skins
- Preview Minecraft skins from the front and back.
- Upload custom PNG skins.
- Support for Classic and Slim player models.
- Manage a local skin collection.
- Support for player capes.
- Skin management through official Mojang APIs.

### Vox Community
- Catalog of player-made packs: a list of Modrinth mods, resource packs and shaders (no files, no external links).
- One-click install through the regular instance wizard, publish your own pack, report, owner moderation. Requires the Vox server (see `worker/README.md`).

### Mod Tools
- Mod manager, compatibility checker, Update Center with rollback, performance monitor and recovery mode.

### Living Interface
- Weather themes with animals (frogs, squirrels, crabs, cats) in three styles: new, old pixel art and realistic.
- The mouse scatters snow, leaves and raindrops; animals can be picked up and thrown.

### Customization
- Multiple interface themes:
  - Dark
  - Light
  - AMOLED
  - Liquid Glass
  - Snow
  - Sun
  - Falling Leaves
  - Rain
  - Custom themes
- Custom accent colors.
- Color presets and a color picker.
- 20 interface languages.
- Simple and Advanced interface modes.

### Additional Features
- Discord Rich Presence.
- Automatic Java runtime downloads.
- Crash assistance and mod conflict handling.
- Quick access to worlds and servers.
- Vox Builds: ready-made Minecraft configurations.
- Share modpacks using short codes.
- Optional encrypted cloud world backups.

---

## Screenshots

Captured from the real launcher interface (the preview build with sample data, not a mock-up). Regenerate with `node launcher/scripts/shoot-readme.js`.

| Home | Instance (mods, conflict warnings) |
|---|---|
| ![Home](docs/screenshots/home.png) | ![Instance](docs/screenshots/instance.png) |
| **Discover (Modrinth / CurseForge)** | **Settings** |
| ![Discover](docs/screenshots/discover.png) | ![Settings](docs/screenshots/settings.png) |

**Website:** https://voxlin-launcher.pages.dev

---

## Requirements

- Windows 10/11 (installer `.exe`), macOS (`.dmg`) or Linux (`.AppImage`).
- Android (`.apk`, early preview, cannot launch the game yet): see [`mobile/`](mobile/README.md).
- A Minecraft: Java Edition license on a Microsoft account (required to play).
- Internet access for the first launch (versions, libraries, assets and Java are downloaded on demand).
- Java: you do **not** need to install it. Voxlin downloads the Java runtime that the chosen Minecraft version asks for (taken from the game's `version.json`).
- Minecraft: Bedrock Edition support (worlds, packs, servers) is Windows-only.

## Installation

1. Download the installer for your system from the website or GitHub Releases.
2. Run it, choose the language and accept the license (the installer follows your system language, English by default).
3. Start Voxlin. On first launch pick an interface style (New / Classic / Lite) and sign in.

## Sign-in

Voxlin uses the official Microsoft sign-in in your browser; the launcher never sees your password. The Minecraft profile is checked through Mojang services. Ely.by accounts are supported for skins/servers that use them, but only a licensed Microsoft account unlocks owner-only features.

## Mods, modpacks and content

Open **Discover**, choose **Modrinth** or **CurseForge**, then mods, modpacks, resource packs or shaders. Required dependencies are installed with the content. Each mod row in an instance shows compatibility problems (wrong Minecraft version, missing library, known conflicts, unstable versions). Some CurseForge files forbid third-party downloads; Voxlin lists them as "manual" with a link instead of bypassing the restriction.

## FAQ

**Is Voxlin free?** Yes.
**Do I need a license?** Yes, Minecraft: Java Edition. Unlicensed accounts are not supported.
**Where are my instances?** In the Voxlin data folder (the old "SA Launcher" folder is migrated automatically on first start).
**Can I change the language?** Settings → Language. By default Voxlin follows the system/browser language and falls back to English; your own choice always wins.

## Troubleshooting

- **The game crashes after installing/updating a mod:** open the instance → Mods; rows marked *Incompatible*, *Missing library* or *Possible conflict* show the likely cause. Use *Choose version* to pick another version of that mod. Voxlin never downgrades or removes mods without asking.
- **Sign-in window does not open:** check that your default browser works and that a firewall/antivirus does not block the launcher, then retry.
- **Java errors:** make sure the instance uses automatic Java (Instance → Settings); Voxlin picks the runtime required by the Minecraft version. If it still fails, attach the log in an issue.
- **Out of memory / lag:** Instance → Settings → memory, or use Optimize / Vox Boost; the Lite interface style uses the least RAM.
- **Still stuck:** open an issue with the log from Instance → Logs (remove personal data first).

---

## Building from Source

Requirements: Node.js 18+, npm.

```bash
cd launcher
npm install
npm start          # run in Electron
node scripts/test-all.js   # full test suite
npm run dist         # Windows; dist:mac / dist:linux on the matching OS
```

The backend (Cloudflare Worker + D1) lives in `worker/`; see `worker/README.md`.

## License

See the license agreement shown by the installer (`launcher/build/license.txt`). Voxlin is an independent project and is not affiliated with Mojang or Microsoft. Minecraft is a trademark of Mojang Synergies AB.
