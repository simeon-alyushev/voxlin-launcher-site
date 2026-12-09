# Voxlin Mobile (Android) — research, architecture, prototype

Status: **early preview app + tested shared core**. `mobile/app` is a Kotlin/Jetpack Compose app that browses Minecraft versions, shows how a version would launch on the device (via the shared core) and searches Modrinth. **It cannot start the game yet** — the Play button is disabled until the Java runtime and graphics layer are integrated (stage 2). The APK is built by GitHub Actions (`.github/workflows/android.yml`; it was not compiled in the authoring environment, which has no Android SDK — check the first run). No promise that every Minecraft version or every phone will work (see "Not verified").
The code here is separate from the Electron launcher (`launcher/`) and shares nothing with it at build time.

## 1. What exists today (research, December 2026)

Minecraft: Java Edition does not run on Android natively. All existing launchers solve it the same way: ship an Android build of OpenJDK, a custom LWJGL, and translate desktop OpenGL calls to the phone's OpenGL ES / Vulkan.

| Project | License | Notes (from the project pages) |
|---|---|---|
| [PojavLauncher](https://github.com/PojavLauncherTeam/PojavLauncher) | LGPL-3.0 | The base of the whole ecosystem. Based on Boardwalk; custom LWJGL3 + LWJGLX (LWJGL2 compat); OpenJDK 8/17/21 ports for ARM32/ARM64/x86/x86_64; GL4ES, Mesa, virglrenderer; Forge/Fabric work. **Repository archived on 2025-09-23**, discontinued; names Amethyst-Android as successor. |
| [Amethyst-Android](https://github.com/AngelAuraMC/Amethyst-Android) | LGPL-3.0 | Fork of PojavLauncher, still developed; page claims versions from rd-132211 to recent snapshots; credits GL4ES, MobileGlues, Krypton Wrapper, ANGLE, Mesa, SDL3. iOS/iPadOS in a separate repo. |
| [Zalith Launcher 2](https://alternativeto.net/software/zalith-launcher-2/about) | GPL-3.0 | New UI (Jetpack Compose, Material 3) on top of PojavLauncher as the launching engine; developed by one person, marked "in development". |
| [Fold Craft Launcher](https://alternativeto.net/software/fold-craft-launcher/about/) | GPL-3.0 | Java; built on HMCL core with the PojavLauncher backend; built-in Java 8/17/21/25; Forge, NeoForge, Fabric, Quilt, OptiFine; shaders need VirGL, Zink or MG renderers; low-end phones may need lower resolution or another renderer. |

Takeaways that shape the design:

1. **Do not write a JVM/renderer layer from scratch.** It is years of work and already exists (Pojav-family runtime). Voxlin Mobile should be a *new front end and mod/instance manager* over that runtime.
2. **License matters.** The runtime (Pojav/Amethyst) is LGPL-3.0: it can be used as a separate library/module if its changes are published. Zalith/FCL are GPL-3.0: copying their code would make Voxlin Mobile GPL-3.0 as a whole. Decision: depend on the LGPL runtime, do not copy GPL code.
3. **Upstream health.** Pojav is archived; Zalith is a one-person project. The runtime dependency must be pinned to a commit and replaceable.
4. **Limits are hardware-driven**: renderer choice per device (GPU driver), RAM (Minecraft + mods on 4 GB phones), touch controls. No launcher can hide this; the UI must say it honestly.

## 2. Architecture

```
┌──────────────── Voxlin Mobile (Kotlin, Jetpack Compose) ────────────────┐
│ UI: instances · discover (Modrinth) · accounts · settings · crash help │
├──────────────┬──────────────────────────┬───────────────────────────────┤
│ core (this   │ content                   │ account                       │
│ repo, tested)│ Modrinth API v2 client    │ Microsoft sign-in (device     │
│ Json,        │ (+ CurseForge via the     │ code flow — no password in    │
│ LaunchPlan   │ Voxlin backend proxy)     │ the app), token in Android    │
│ rules, args  │ downloads + SHA-1 check   │ Keystore                      │
├──────────────┴──────────────────────────┴───────────────────────────────┤
│ engine adapter (thin interface)  ──►  Amethyst/Pojav runtime (LGPL)     │
│ JRE 8/17/21 per version.json · LWJGL · renderer plugin (GL4ES/MG/Zink…) │
└─────────────────────────────────────────────────────────────────────────┘
```

* **core** (written, tested): turns Mojang `version.json` into classpath, JVM and game arguments, main class and required Java major, with Mojang's rule semantics (OS/arch/features). Pure Java, no Android APIs, so it is unit-tested on any computer: `mobile/core/run-tests.sh`.
* **engine adapter**: one interface (`prepare(version)`, `launch(plan, renderer)`, `stop()`), implemented by the runtime; the rest of the app never touches Pojav internals. This keeps the runtime replaceable.
* **Same ideas as the desktop launcher**, re-implemented: Modrinth dependency resolution, compatibility check before install, crash analysis with "older version" suggestions (see `launcher/src/main/core/rollback.js`), restore points. They are ported as logic with tests, not by sharing Electron code.
* **Design rule — "Simple outside, powerful inside"**: one big Play button; renderer, RAM and resolution are chosen automatically per device and explained in an "Advanced" panel.

## 3. Plan (sequential stages, each shippable)

1. **Shared core** — version.json → launch plan (done, tested).
2. **Prototype app** — (shell + version/mod browsing done)  download vanilla version + assets + libraries, launch a vanilla release through the runtime on one real ARM64 device. Needs: Android SDK, a physical test phone.
3. **Accounts** — Microsoft device-code sign-in, offline mode only for local testing.
4. **Mods** — Modrinth search/install with dependency checks, Fabric first.
5. **Controls and performance** — touch layout editor, renderer auto-pick, RAM limits, crash help.
6. **Release** — signed APK from GitHub Releases (Google Play policy for Minecraft launchers must be checked separately).

## 3b. Touch controls

See [CONTROLS.md](CONTROLS.md): Bedrock-style schemes, the TouchController mod and how a launcher integrates it.

## 4. Not verified (do not treat as promises)

* That the Amethyst/Pojav runtime can be embedded as a library instead of being forked — needs a spike with the Android SDK.
* Which renderer is best on which GPU; real FPS; supported Android versions.
* Whether modern versions (26.x) launch with the current runtime on real devices.
* Google Play distribution rules for this kind of app.
* This session has no Android SDK, emulator or phone, so nothing here was run on Android.

## 5. Run the tests

```bash
./mobile/core/run-tests.sh      # needs only a JDK 17+
```
