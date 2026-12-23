# gato_dev

**English** | [Español](README.es.md)

[![CI](https://github.com/giampieer/gm24labs_gato_dev/actions/workflows/ci.yml/badge.svg)](https://github.com/giampieer/gm24labs_gato_dev/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/v/release/giampieer/gm24labs_gato_dev?label=version)](https://github.com/giampieer/gm24labs_gato_dev/releases/latest)
[![MIT license](https://img.shields.io/badge/license-MIT-E25F2B)](LICENSE)

**[Download the Stream Deck plugin](https://github.com/giampieer/gm24labs_gato_dev/releases/download/gato_dev_v14/gato_dev_v14.streamDeckPlugin)** | **[Manual (Spanish)](docs/MANUAL.md)**

Mission control for your Mac on an **Elgato Stream Deck +**: apps, music, calls, notifications, displays, terminal, Claude Code, emulators, Bluetooth, weather and savings.

![Main screen](docs/img/main.webp)

The interface on the device and the manuals are in Spanish.

## What it does

- **A touch strip with four sections:** put any widget in each one, with its own pages; the dial below controls it.
- **monito_real_time:** the buttons of the app in front of you: video, meeting, editor, terminal and more.
- **What is really playing,** with its artwork, even when several things play at once.
- **Displays:** each one with a live preview; press it and the pointer jumps there.
- **Terminal:** every iTerm tab on its own key.
- **Calls and notifications** on the device, with buttons to answer or decline.
- **Claude Code:** tokens, context, 5-hour and 7-day limits, and keys to approve, stop or open sessions in iTerm.
- **Folders** for apps, macOS shortcuts and Android and iOS emulators, plus a key for your WhatsApp chat.
- **Your wallpaper** behind the keys, or a looping video.

## Requirements

- Elgato Stream Deck +, model 20GBD9901. It does not work on the MK.2, Mini, Neo or XL.
- A Mac with macOS 14.2 or later, Apple silicon or Intel. There is no Windows version.
- Stream Deck app 7.1 or later

## Install

1. [Download the plugin](https://github.com/giampieer/gm24labs_gato_dev/releases/download/gato_dev_v14/gato_dev_v14.streamDeckPlugin).
2. Double-click it and press **Install** in the Stream Deck app.
3. Accept the permissions macOS asks for. They appear under the name **Panorama**, the plugin's helper.
4. For notifications, calls and shortcuts, click any gato_dev key in the Stream Deck app, press **Dar permiso…** and turn on Accessibility for Panorama.

The helper is not signed with an Apple developer account. If macOS blocks it, go to System Settings > Privacy & Security and press **Open Anyway**.

To build it from source you need Xcode, Python 3.9 and Node 22, or later versions:

```sh
git clone https://github.com/giampieer/gm24labs_gato_dev.git
cd gm24labs_gato_dev
npm install
npm run build          # creates releases/gato_dev_vN.streamDeckPlugin
```

## Privacy

Notifications, calls, screen images, terminal text, tokens and amounts never leave your Mac. The only requests are for the weather, to open-meteo.com with an approximate area, and for the artwork of what is playing.

## Documentation

These documents are in Spanish; the code and its comments are in English.

- [Manual](docs/MANUAL.md): features, dials, settings, permissions and troubleshooting.
- [Contributing](docs/CONTRIBUTING.md): code structure, tests and releases.
- [Architecture](docs/ARCHITECTURE.md): layers, messages and decisions.
- [Changelog](docs/CHANGELOG.md)
- [Security](SECURITY.md) and [code of conduct](CODE_OF_CONDUCT.md)

## License

[MIT](LICENSE). An independent project, not affiliated with Elgato, Apple or Anthropic. Trademarks belong to their owners.

The installer includes [@napi-rs/canvas](https://github.com/Brooooooklyn/canvas) (MIT), which uses [Skia](https://skia.org) (3-clause BSD).
