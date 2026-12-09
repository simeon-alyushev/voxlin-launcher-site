# Touch controls for Java on phones "like Bedrock" — research (no code)

Goal from the owner: three Bedrock-style control schemes for Minecraft Java on Android, as close to 1:1 as possible.
Status: **research only**. Nothing here was run on a phone (no Android SDK/device in the authoring environment).

## 1. What Bedrock's touch schemes are

Sources name them differently; the [CraftMC guide](https://www.craftmc.net/guides/bedrock-edition-controls) lists these touch modes (the official wiki page could not be fetched, so names are from this one source):

| # | Scheme | Move | Look | Break / place |
|---|---|---|---|---|
| 1 | **Joystick & tap to interact** (the "classic" one) | left joystick | drag anywhere | tap / hold on the block or mob, no crosshair |
| 2 | **D-pad & tap to interact** | on-screen arrows | drag | tap / hold |
| 3 | **Joystick & aim crosshair** | left joystick | drag | centre crosshair + dedicated attack and use buttons |

"Split Controls" is a Touch-settings toggle that turns D-pad + tap into D-pad + crosshair (adds the crosshair and action buttons). Jump, sneak and fly buttons appear in Creative or when flying is allowed.
**To confirm with the owner:** which three of these (or which names) he means — the likely set is 1, 3 and "split" (D-pad + crosshair).

## 2. Why Java cannot just "have" them

* Java Minecraft gets input through GLFW, which has **no touch input** — a phone launcher can only fake a mouse (one pointer, no multi-touch). Bedrock schemes need **multi-touch** (move with one thumb while looking with the other).
* So every Android launcher either (a) emulates mouse + virtual buttons (Pojav-style, one pointer, not Bedrock-like), or (b) delivers real multi-touch to a **mod inside the game**.

## 3. What already exists

**TouchController** ([Modrinth](https://modrinth.com/mod/touchcontroller), [CurseForge](https://www.curseforge.com/minecraft/mc-mods/touchcontroller), [GitHub](https://github.com/apx201/TouchController)) — a client-side Java mod "with a Bedrock-like feel" and a customizable layout.
* Loaders: Fabric (needs Fabric API), Forge, NeoForge. Versions per Modrinth page: 1.12.2 … 26.x (the GitHub README lists fewer; trust the current Modrinth/CurseForge file list). License **LGPL-3.0-or-later**; client only; **early development / alpha** ("expect bugs and crashes").
* Features per README: Bedrock-style touch input, customizable layout, buttons that change with state (swimming, flying), haptic feedback when breaking blocks.
* Launchers that already support it: Fold Craft Launcher, Zalith Launcher 2, Amethyst, Pojav Glow·Worm.
* **How a launcher plugs in** (README): the launcher gives the game a Unix-domain-socket name via the environment variable `TOUCH_CONTROLLER_PROXY_SOCKET`; the app uses the `proxy-client-android` library (`UnixSocketTransport` → `LauncherProxyClient`) and sends pointer events (`addPointer / removePointer / clearPointer`, coordinates normalised 0.0–1.0 over the game view; indices increase monotonically); optional vibration callback. Alternatively wrap the game view in the library's `TouchControllerLayout`.

**Pojav / Amethyst / Zalith / FCL built-in controls:** on-screen virtual buttons, joystick and mouse emulation with an in-app layout editor (layouts stored as JSON). Good for vanilla and quick setup, but one pointer: it is not Bedrock 1:1.
(Details of the layout format were not read — the documentation pages could not be fetched; verify before reusing anything.)

## 4. Options for Voxlin Mobile

| Option | What | Bedrock-likeness | Cost / risk |
|---|---|---|---|
| **A. Integrate TouchController (recommended)** | Voxlin Mobile installs the mod automatically for the right MC version/loader (like the Voxlin Pack auto-install on desktop), implements the proxy client, and offers the schemes through the mod's layout | highest available (real multi-touch, state-aware buttons) | depends on the runtime being integrated first (stage 2); mod is alpha; requires Fabric/Forge/NeoForge — vanilla instances need an auto-installed Fabric + Fabric API; supports only versions the mod supports |
| B. Own overlay (Pojav-style) | mouse emulation + virtual buttons, three presets | medium (single pointer: no simultaneous move + look) | large UI work, still not 1:1 |
| C. Hybrid | B for versions/loaders the mod does not cover, A elsewhere | high where possible | two code paths |

## 5. Proposed plan (after the game runtime launches at all)

1. Confirm with the owner the three schemes (section 1).
2. Spike: launch a Fabric instance with TouchController through the integrated runtime on one real phone; check which presets/layout options the mod really offers (the store pages do not describe the joystick, buttons or presets in detail).
3. Map each Bedrock scheme to a TouchController layout; where the mod lacks a scheme, record it as a gap (and either contribute upstream — LGPL — or use option B for that scheme).
4. Voxlin Mobile: "Controls" screen to choose the scheme, auto-install the mod + Fabric API, write the layout file.
5. Test matrix: 2–3 phones, 1.20.1 and the latest 1.21.x, inventory/crafting drag, sneak/fly toggles.

## 6. Not verified

* The exact names/behaviour of Bedrock's schemes beyond the one guide above.
* Which of the three schemes TouchController already implements, and how its layout is edited/stored.
* Whether proxy-client-android's current API matches the README (README retrieved 2026-11; mod updated since).
* Anything on real hardware.
