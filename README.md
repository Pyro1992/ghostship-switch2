# Super Mario 64 for Nintendo Switch 2 (Ghostship)

Based on Ghostship version Nautilus - Alfa 3.0.0.

A native Switch 2 homebrew version of [Ghostship](https://github.com/HarbourMasters/Ghostship), the Super Mario 64 PC port by HarbourMasters. It is not an emulator. This is an unofficial fan project.

**No game data is included.** You need your own dump of Super Mario 64 (US or Japan).

## Features

- Native Switch 2 program with OpenGL
- 1080p at up to 120 FPS
- Optional 4K output on the TV at 60 FPS (experimental)
- HD texture packs, tested with [SM64 Reloaded v2.6.0](https://github.com/GhostlyDark/SM64-Reloaded) in 4K
- Widescreen, MSAA, unlimited draw distance, mods and the other Ghostship options
- German language patch, which you build from your own European ROM

## Install

1. Extract `SuperMario64-Switch2-v1.0.0.zip` to the root of the SD card. The game is then in `switch/ghostship-s2/`.
2. On a PC, start [Ghostship 3.0.0](https://github.com/HarbourMasters/Ghostship/releases/tag/3.0.0) with your own US or Japanese ROM. It creates the file `sm64.o2r`.
3. Copy `sm64.o2r` to `switch/ghostship-s2/`, next to `Ghostship.nro`.
4. Start **Super Mario 64** from the Homebrew Menu.

**Minus** opens the settings. For 120 FPS, set **Settings → Graphics → Current FPS** to 120. The default is the original 30.

The game offers to save after you collect a star. There are no save states.

## HD textures

1. Download a Ghostship pack (`gs-o2r`) from [SM64 Reloaded v2.6.0](https://github.com/GhostlyDark/SM64-Reloaded/releases/tag/v2.6.0) and unpack it.
2. Copy the `.o2r` file to `switch/ghostship-s2/mods/` and restart the game.

**Enhancements → Graphics → Use Alternate Assets** has to be on, which is the default.

## 1080p or 4K

| Dev Tools → General → 4K Output on TV | Picture on the TV | FPS |
| --- | --- | --- |
| Off (default) | 1080p, 120 Hz | up to 120 |
| On | 4K, 60 Hz | up to 60 |

At 120 Hz the console only outputs 1080p, so 4K is limited to 60 FPS. Handheld mode always uses 1080p.

## German language patch (built for my own use)

`German-Patch-Builder.zip` contains a web page that runs offline in your browser and uploads nothing. Open it on a PC and choose your unmodified European ROM and your `sm64.o2r`. You can add the SM64 Reloaded pack to get matching HD letters. Copy the resulting files to `mods/`.

The patch needs the US version of the game. The voices stay English.

## Known issues

- With 4K textures the picture can hitch briefly while new textures load. **Settings → Graphics → Async Texture Loading** may help.
- If FPS drop, lower **Anti-aliasing (MSAA)** first.

## Build

Needs ounce-devkit 20261114 or newer with its Switch 2 OpenGL libraries, the devkitPro portlibs SDL2, glad, zlib, bzip2 and mbedTLS, and git, CMake, Ninja and Python 3.

```sh
DEVKITPRO=/opt/devkitpro switch2/build.sh
```

The result is `build-switch2/Ghostship.nro`. The script downloads libultraship and applies the patches from `tools/switch` and `switch2/patches`.

## Credits

- [HarbourMasters](https://github.com/HarbourMasters/Ghostship) and Lywx: Ghostship
- [Kenix3](https://github.com/Kenix3/libultraship) and contributors: libultraship
- [Parm-1](https://github.com/Parm-1/ghostship-deko3d): Switch version that this one is based on ([its README](docs/README-switch1-deko3d.md))
- [Net64DD](https://github.com/Net64DD/libultraship): Switch support for libultraship
- [GhostlyDark](https://github.com/GhostlyDark/SM64-Reloaded): SM64 Reloaded
- The libounce, OunceVK, Mesa and devkitPro developers
- [Pyro1992](https://github.com/Pyro1992): Switch 2 version and German patch builder

Created with help from AI (Claude) to speed up development.

Ghostship is under the [MIT licence](LICENSE.md). Super Mario 64 belongs to Nintendo. This project is not connected to Nintendo.
