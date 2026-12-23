# Contribuir

Gracias por ayudar. Para un cambio grande, abre antes un issue y cuéntanos la idea. Los fallos de seguridad van por [otro camino](../SECURITY.md), y todos seguimos el [código de conducta](../CODE_OF_CONDUCT.md).

## Empezar

Necesitas Xcode, Python 3.9 y Node 22, o versiones posteriores.

```sh
git clone https://github.com/giampieer/gm24labs_gato_dev.git
cd gm24labs_gato_dev
npm install
npm test             # arranca el plugin con macOS y Stream Deck simulados
npm run lint
npm run format
npm run build        # crea el instalador de la versión actual
```

Las pruebas no necesitan el equipo y no tocan tus ajustes.

## Cómo está hecho

```mermaid
flowchart LR
  SD[App Stream Deck] <-->|WebSocket| P[Plugin]
  P <-->|socket local, JSON por línea| A[Panorama.app]
  A --> M[macOS: audio, pantalla, avisos, ubicación]
  P --> C[Historial de Claude Code]
  B[Barra de estado de Claude Code] -->|limites.sh| P
  P --> W[open-meteo.com]
```

| Carpeta | Contenido |
|---|---|
| `plugin/com.gm24labs.panorama.sdPlugin/bin/js/` | Código del plugin |
| `plugin/com.gm24labs.panorama.sdPlugin/settings/` | Panel de ajustes de la app Stream Deck |
| `plugin/src/helper/` | App nativa en Swift para lo que macOS no permite desde Node |
| `plugin/src/profile.py` | Crea el perfil `gato_dev_vN` y pone la versión |
| `plugin/src/claude-limits.sh` | Guarda los límites de Claude; lo instala `connect-claude.py` |
| `test/` | Pruebas |
| `docs/` | Manual, arquitectura, cambios, esta guía y las capturas (`img/`) |
| `plugin/publish.sh` | Publica el instalador en Releases |
| `scripts/captures.js` | Graba las imágenes animadas de los manuales |
| `releases/` | La última versión del instalador y la anterior; no se guardan en git |

Dentro de `bin/js/`:

| Archivo | Función |
|---|---|
| `main.js` | Arranque y reparto de los mensajes del ayudante |
| `config.js`, `state.js` | Ajustes guardados y estado compartido |
| `catalog.js` | Páginas y teclas |
| `events.js`, `controls.js`, `streamdeck.js` | Eventos, acciones y conexión con la app Stream Deck |
| `helper.js` | Conexión con la app nativa |
| `frames.js` | Ritmo de la animación y envío de imágenes |
| `budget.js`, `throttle.js` | Cuántas imágenes caben en el cable y freno si la app se atrasa |
| `drawing/` | Piezas para dibujar: fondo, vidrio, íconos y textos |
| `features/` | Una función por archivo: sus datos, su dibujo y sus acciones. `folders.js` decide qué teclas se ven |
| `views/` | Compone las teclas y la pantalla larga con las piezas de `features/` y `drawing/` |

El plugin y el ayudante se hablan por un socket local, con un JSON por línea. `c` es la orden hacia el ayudante y `t` el tipo de mensaje que devuelve. La lista completa, las capas y las decisiones están en [Arquitectura](ARCHITECTURE.md).

## Reglas

- **Respeta las capas.** Una capa solo importa de las anteriores y no hay importaciones en círculo. `test/architecture.test.js` lo comprueba; el orden está en [Arquitectura](ARCHITECTURE.md#capas-del-plugin).
- **Nunca incluyas datos personales.** Todo lo que hay en `com.gm24labs.panorama.sdPlugin/` va en el instalador.
- **No registres** nombres, montos ni textos de avisos.
- **Todo movimiento depende del tiempo** (`time` o `dt`), no del número de cuadros.
- **Respeta el ajuste Movimiento** (`motion`): con 0, nada se mueve.
- **Cuida el tiempo por cuadro.** A 60 cuadros por segundo hay 16 ms. Lo que se envía debe caber en el cable: los ritmos están en `budget.js`. Revisa la línea `performance` del registro.
- **Toca el ayudante solo si hace falta.** Al recompilarlo, macOS vuelve a pedir los permisos.
- **Los nombres de `ajustes.json` no cambian** entre versiones.

## Idioma

| En inglés | En español |
|---|---|
| Carpetas, archivos y nombres del código | Todo lo que se ve en el equipo y en los ajustes |
| Comentarios, pruebas y commits | Nombres y descripción del manifiesto, y textos de permisos de macOS |
| Registro (`panorama.log`) y mensajes entre el plugin y el ayudante | El texto de estos documentos |

Algunos valores siguen en español a propósito, porque ya están guardados en los Mac de quienes usan el plugin. **No los traduzcas:**

- Los identificadores de acciones (`com.gm24labs.panorama.tecla` y `.franja`) y el del ayudante (`com.gm24labs.panorama.ayudante`).
- Los identificadores de páginas y widgets: `WIDGET`, en `catalog.js`.
- Los archivos y claves de la carpeta de datos: `DATA` y `DISK_NAMES`, en `config.js`. En el código se usa el nombre en inglés, y `config.js` lo traduce al leer y guardar.

`test/contract.test.js` y `test/settings.test.js` fallan si cambia uno de estos nombres o si el plugin y el ayudante dejan de usar los mismos mensajes.

## Añadir un widget

1. Agrega su fila en `WIDGETS` (`features/widgets.js`): nombre y qué hacen girar y pulsar.
2. Añade su dibujo, de 200 × 100, a `DRAWINGS`. Deja libres los 8 píxeles de abajo para los puntos.
3. Define su rueda en `turnDial` y `pressDial` (`controls.js`). Debe funcionar en las cuatro secciones.

## Añadir una app a monito_real_time

Agrega en `APP_BUTTONS` (`features/monito.js`) su dirección o identificador y sus botones: ícono, nombre, código de tecla y modificadores. Comprueba los atajos en la documentación de la app.

## Añadir una tecla

1. Agrégala en `catalog.js` o, si su lista cambia sola, en `LISTS` (`features/folders.js`).
2. Añade su dibujo en `views/` y su acción en `controls.js`.

## Añadir una pantalla

1. Agrega su entrada en `PAGES` (`catalog.js`) y, en el mismo orden, en `plugin/src/profile.py`. Una prueba comprueba que coincidan.
2. Crea su widget con el mismo identificador, como se explica arriba.

## Crear una versión

Qué comando usar, siempre dentro de `plugin/`:

| Comando | Cuándo |
|---|---|
| `./install.sh` | Mientras programas, las veces que quieras: rehace la versión actual y la instala para probarla. El número no cambia |
| `./install.sh new "Qué cambió"` | Una vez por versión nueva: suma uno al número y la instala |
| `./publish.sh` | Una vez por versión, cuando ya funciona: la sube a GitHub Releases |

Paso a paso para sacar la siguiente versión:

1. Programa y prueba en tu equipo con `./install.sh`.
2. Comprueba el código desde la raíz: `npm run lint` y `npm test`.
3. Crea la versión: `./install.sh new "Qué cambió"`. Suma uno a `version.txt`, anota el cambio en `docs/CHANGELOG.md`, actualiza los enlaces de descarga, crea el instalador y lo abre.
4. Si encuentras un fallo antes de publicar, corrígelo y repite `./install.sh`, sin `new`.
5. Guarda y sube los cambios: `git add -A`, `git commit -m "build: gato_dev_vN"` y `git push`.
6. Publica enseguida con `./publish.sh`: los enlaces de descarga ya apuntan a la versión nueva.

Una versión publicada no se reemplaza: si algo falla, saca la siguiente.

En `releases/` quedan solo dos archivos, que no se guardan en git. Los más antiguos se borran al crear una versión:

| Archivo | Qué es |
|---|---|
| `gato_dev_v15.streamDeckPlugin` | La última versión |
| `gato_dev_v14_old.streamDeckPlugin` | La anterior, por si hay que volver atrás |

El instalador se compila en un Mac y no en GitHub: un ayudante recompilado obliga a todos a dar los permisos otra vez.

## Las imágenes de los manuales

```sh
brew install webp
npm run captures                 # todas
npm run captures main clock      # solo esas
```

`scripts/captures.js` las graba con el código de dibujo del plugin y datos inventados: no captura tu pantalla ni lee tus cuentas. Solo toma de tu Mac los íconos de las apps.

## Límites del equipo

- El cable admite unos 1600 paquetes de 1 KB por segundo: con todo en movimiento, unos 19 cuadros por segundo. Por eso solo lo que se toca va a 60.
- Elgato recomienda un máximo de 10 imágenes por segundo por tecla. En reposo se respeta; al usarlas se supera.
- Cada tecla se envía a 144 × 144 px y la pantalla larga a 800 × 100 px.
- Un perfil admite 10 páginas; se usan 7.
