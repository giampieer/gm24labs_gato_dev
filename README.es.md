# gato_dev

[English](README.md) | **Español**

[![CI](https://github.com/giampieer/gm24labs_gato_dev/actions/workflows/ci.yml/badge.svg)](https://github.com/giampieer/gm24labs_gato_dev/actions/workflows/ci.yml)
[![Versión](https://img.shields.io/github/v/release/giampieer/gm24labs_gato_dev?label=versi%C3%B3n)](https://github.com/giampieer/gm24labs_gato_dev/releases/latest)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-E25F2B)](LICENSE)

**[Descargar el plugin para Stream Deck](https://github.com/giampieer/gm24labs_gato_dev/releases/download/gato_dev_v14/gato_dev_v14.streamDeckPlugin)** | **[Manual](docs/MANUAL.md)**

El centro de mando de tu Mac en un **Elgato Stream Deck +**: apps, música, llamadas, notificaciones, pantallas, terminal, Claude Code, emuladores, Bluetooth, clima y ahorro.

![Pantalla principal](docs/img/main.webp)

## Qué hace

- **Pantalla larga con cuatro secciones:** pon en cada una el widget que quieras, con su propia paginación; su rueda lo controla.
- **monito_real_time:** los botones de la app que tienes al frente: video, reunión, editor, terminal y más.
- **Lo que suena de verdad,** con su carátula, aunque sean varios a la vez.
- **Pantallas:** cada una con su vista previa en vivo; al pulsarla, el puntero salta a ella.
- **Terminal:** cada pestaña de iTerm en una tecla.
- **Llamadas y notificaciones** en el equipo, con botones para contestar o rechazar.
- **Claude Code:** tokens, contexto, límites de 5 h y 7 d, y teclas para aprobar, detener o abrir sesiones en iTerm.
- **Carpetas** de apps, atajos de macOS y emuladores de Android e iOS, y una tecla para tu chat de WhatsApp.
- **Tu fondo de pantalla** detrás de las teclas, o un video en bucle.

## Requisitos

- Elgato Stream Deck +, modelo 20GBD9901. No funciona en los modelos MK.2, Mini, Neo ni XL.
- Un Mac con macOS 14.2 o posterior, Apple Silicon o Intel. No hay versión para Windows.
- App Stream Deck 7.1 o posterior

## Instalar

1. [Descarga el plugin](https://github.com/giampieer/gm24labs_gato_dev/releases/download/gato_dev_v14/gato_dev_v14.streamDeckPlugin).
2. Haz doble clic en él y pulsa **Instalar** en la app Stream Deck.
3. Acepta los permisos que pida macOS.

El ayudante no está firmado con una cuenta de desarrollador de Apple. Si macOS lo bloquea, ve a Ajustes del Sistema > Privacidad y seguridad y pulsa **Abrir de todos modos**.

Los pasos completos están en el [manual](docs/MANUAL.md#instalación-paso-a-paso).

Para compilarlo desde el código necesitas Xcode, Python 3.9 y Node 22, o versiones posteriores:

```sh
git clone https://github.com/giampieer/gm24labs_gato_dev.git
cd gm24labs_gato_dev
npm install
npm run build          # crea releases/gato_dev_vN.streamDeckPlugin
```

## Privacidad

Notificaciones, llamadas, imágenes de pantalla, terminal, tokens y montos no salen de tu Mac. Solo se consulta el clima en open-meteo.com, con una zona aproximada, y la carátula de lo que suena. El detalle está en [Privacidad](docs/MANUAL.md#privacidad).

## Documentación

- [Manual](docs/MANUAL.md): funciones, ruedas, ajustes, permisos y problemas.
- [Contribuir](docs/CONTRIBUTING.md): estructura del código, pruebas y versiones.
- [Arquitectura](docs/ARCHITECTURE.md): capas, mensajes y decisiones.
- [Cambios](docs/CHANGELOG.md)
- [Seguridad](SECURITY.md) y [código de conducta](CODE_OF_CONDUCT.md)

## Licencia

[MIT](LICENSE). Proyecto independiente, sin relación con Elgato, Apple ni Anthropic. Las marcas pertenecen a sus dueños.

El instalador incluye [@napi-rs/canvas](https://github.com/Brooooooklyn/canvas) (MIT), que usa [Skia](https://skia.org) (BSD de 3 cláusulas).
