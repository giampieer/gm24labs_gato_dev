# Arquitectura

Dos programas que se reparten el trabajo:

- **Plugin** (`bin/js`, Node): decide y dibuja. No toca macOS directamente, salvo comandos sencillos como `open`.
- **Ayudante** (`plugin/src/helper`, Swift): hace lo que macOS solo permite a una app nativa. No guarda ajustes ni decide nada.

```mermaid
flowchart LR
  SD[App Stream Deck] <-->|WebSocket| P[Plugin]
  P <-->|socket local, un JSON por línea| A[Ayudante]
  A --> M[Audio, avisos, ventanas, pantallas, puntero]
  P -->|osascript| N[Lo que suena según macOS]
  A -->|AppleScript| Q[Música, navegadores, iTerm]
```

## Capas del plugin

De abajo hacia arriba. Una capa solo importa de las que tiene encima en esta tabla:

| Capa | Archivos | Qué hace |
|---|---|---|
| Base | `catalog`, `config`, `state`, `throttle`, `budget`, `util` | Ajustes, estado y cálculos; no conoce a nadie |
| Conexión | `helper`, `streamdeck` | Habla con el ayudante y con la app Stream Deck |
| Dibujo | `drawing/` | Piezas: fondo, vidrio, íconos, textos |
| Funciones | `features/` | Una por archivo: sus datos, su dibujo y sus acciones |
| Vista | `views/` | Compone las teclas y la pantalla larga |
| Entrada | `main`, `events`, `controls`, `frames` | Reparte mensajes, decide qué hace cada tecla y rueda, y marca el ritmo |

Dibujo y Vista no usan la Conexión: dibujar nunca envía órdenes. `test/architecture.test.js` falla si una capa importa de una posterior o si dos archivos se importan en círculo.

Lo que se puede calcular sin macOS está en funciones puras, con pruebas: `composeMedia`, `parseSessions`, `allocate` y `createThrottle`.

## Pantalla larga

Son cuatro secciones de 200 × 100, una por rueda. `settings.widgetsByPage[página]` guarda sus cuatro widgets.

- **`WIDGETS`** (`features/widgets.js`) es la lista única: nombre y qué hacen girar y pulsar. De ahí salen los ajustes y la ayuda de la app Stream Deck.
- **`sections()`** dice qué widget se ve en cada una. Un widget ocupa siempre una sola.
- **La paginación es de cada sección:** un punto por widget, los mismos en las cuatro.
- **Una rueda solo controla lo que tiene encima.** Si algo tapa el widget (la terminal o una llamada), controla eso: `isSectionCovered(i)`.

## Velocidad

**El límite es el cable, no el Mac.** Medido en un Stream Deck + con el contador `SetReportCnt` de macOS: la app escribe unos 1600 paquetes de 1 KB por segundo y ahí se queda.

| Imagen | Paquetes | Máximo si solo se envía eso |
|---|---|---|
| Una sección de la pantalla larga | 8 a 9 | — |
| La pantalla larga entera | unos 35 | 45 cuadros por segundo |
| Las ocho teclas | unos 48 | 32 cuadros por segundo |
| Todo | unos 83 | 19 cuadros por segundo |

Si se pide más, la app descarta imágenes a saltos y responde igual de rápido, así que **el plugin no puede notarlo**. Por eso `budget.js` reparte un presupuesto fijo:

| Situación | Lo que se usa | Pantalla larga | Teclas |
|---|---|---|---|
| Reposo | — | 30 | 10 |
| Rueda o toque en una sección | 60 | 20 | 10 |
| Tecla pulsada | 60 | 30 | 5 |
| Al abrir una carpeta | 60 | 15 | 15 |
| Cambio de página | — | 20 | 15 |
| Carpeta Terminal | — | 15 | 20 |

Los ritmos dividen 60 de forma exacta para que el movimiento sea parejo. Una prueba comprueba que ninguna combinación pasa del presupuesto.

`throttle.js` es un freno aparte, para cuando el Mac está cargado: cada segundo mide la respuesta de la app, baja los ritmos si tarda más de 150 ms y no envía nada si pasa de 200 sin contestar.

Las imágenes se codifican en hilos aparte, así el principal queda libre para los toques.

## Lo que suena

macOS no lo cuenta todo en un solo sitio. `features/media.js` une tres orígenes:

| Origen | Qué aporta | Qué le falta |
|---|---|---|
| CoreAudio | Qué apps suenan | Qué suena |
| «Ahora suena» de macOS (`bin/scripts/now-playing.jxa`) | Título, tiempo y pausa | Es de una sola fuente |
| Marca de audio de las pestañas | Qué pestañas suenan | Tiempo y pausa |

«Ahora suena» usa MediaRemote, que no es una API pública. Si deja de responder, quedan el nombre y el ícono de la app.

## Mensajes

### Del plugin al ayudante (`c`)

| Orden | Datos | Efecto |
|---|---|---|
| `vol`, `mute`, `mic`, `micv`, `bri` | `v` | Audio y brillo |
| `media` | `v`: vacío, `next` o `previous` | Tecla multimedia |
| `key` | `k`, `m` | Atajo en la app del frente |
| `remote` | `b` app, `t` título, `k`, `m`, `hangup` | Lleva la app al frente y le envía un atajo, una orden de menú o el botón de colgar |
| `focus` | `pid` | Trae esa app al frente |
| `notif`, `answer` | `k`, `p` / `v` | Abre un aviso; contesta o rechaza |
| `displays`, `display` | `v` / `id` | Miniaturas en vivo; ir a una pantalla |
| `audible` | `b` | Pide las pestañas que suenan |
| `chat` | `v`, `n`, `tel` | Abre u oculta WhatsApp |
| `as` | `id`, `s`, `background`, `js` | Ejecuta un guion; con `background`, fuera del hilo principal |
| `icon`, `video`, `pick`, `location`, `bt`, `level` | | Íconos, videos, archivos, ubicación, Bluetooth y barras |

### Del ayudante al plugin (`t`)

| Mensaje | Contenido |
|---|---|
| `state` | Volumen, brillo, micrófono, apps abiertas y permiso de Accesibilidad |
| `front` | App al frente, título de su ventana y órdenes de su menú |
| `notif`, `notifFailed`, `shape`, `call` | Notificaciones y llamadas |
| `displays` | Pantallas, puntero y miniaturas |
| `audible`, `level` | Pestañas que suenan y barras de música |
| `as`, `toast`, `icon`, `video`, `picked`, `location`, `bt` | Respuestas a su orden |

`t` siempre es el tipo del mensaje: un título va en otro campo (`ti`), o lo pisaría.

## Decisiones

- **monito_real_time nunca escribe en otra app.** Un atajo solo se envía si la app llegó al frente.
- **La tecla del chat no escribe en WhatsApp.** Buscar un grupo tecleando su nombre podría enviarlo como mensaje.
- **Netflix solo se mueve con sus flechas.** Cambiarle el tiempo desde fuera puede detener el video.
- **Nada de lo capturado se guarda.** Las miniaturas y los textos de iTerm viven en memoria.
