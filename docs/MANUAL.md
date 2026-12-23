# Manual de gato_dev

Plugin y perfil animados para el **Elgato Stream Deck +** en Mac: apps, música, llamadas, notificaciones, pantallas, terminal, Claude Code, emuladores, Bluetooth, clima y ahorro. La versión más reciente está en [Releases](https://github.com/giampieer/gm24labs_gato_dev/releases/latest).

![Pantalla principal](img/main.webp)

## Contenido

1. [Qué se instala](#qué-se-instala)
2. [Instalación paso a paso](#instalación-paso-a-paso)
3. [Actualizar, volver atrás o desinstalar](#actualizar-volver-atrás-o-desinstalar)
4. [Funciones](#funciones)
5. [Ruedas y pantalla táctil](#ruedas-y-pantalla-táctil)
6. [Personalizar](#personalizar)
7. [Datos y permisos](#datos-y-permisos)
8. [Problemas](#problemas)
9. [Desarrollo](#desarrollo)

## Qué se instala

**Un solo archivo por versión:** `gato_dev_vN.streamDeckPlugin` (28 MB), donde N es el número de versión. Es el único que necesitas para instalar o compartir. No es una app que se abre: es un instalador para la app Stream Deck.

Dentro lleva todo:

| Parte | Para qué |
|---|---|
| Plugin | Dibuja las teclas y la pantalla, y reúne los datos |
| Ayudante | Pequeña app oculta que habla con macOS: volumen, brillo, notificaciones, llamadas |
| Perfil gato_dev_vN | Coloca las teclas y las siete pantallas en el equipo |

No lleva tus ajustes, montos, cuentas ni videos. Esos se quedan en tu Mac, en `~/Library/Application Support/Panorama`.

En macOS verás el nombre **Panorama** al pedir permisos: es este plugin.

## Instalación paso a paso

**Necesitas:** un Stream Deck +, macOS 14.2 o posterior y la app Stream Deck 7.1 o posterior.

1. **Instala la app Stream Deck** desde la web de Elgato y conecta el equipo.
2. **[Descarga el plugin](https://github.com/giampieer/gm24labs_gato_dev/releases/download/gato_dev_v14/gato_dev_v14.streamDeckPlugin)** y haz doble clic en él.
3. **Pulsa Instalar** en la ventana de la app Stream Deck y acepta el perfil **gato_dev** si lo pide.
4. **Acepta los permisos** que pida macOS: audio, ubicación, Bluetooth y automatización. Para qué sirve cada uno está en [Permisos de macOS](#permisos-de-macos).
5. **Activa Accesibilidad.** Sin esto no salen notificaciones ni llamadas entrantes:
   1. En la app Stream Deck, haz clic en cualquier tecla de gato_dev y pulsa **Dar permiso…** en sus ajustes.
   2. Arrastra **Panorama** desde Finder hasta la lista de Accesibilidad y deja encendido su interruptor.
   3. Los ajustes pasan a decir **Activo**. Si el botón no abre las ventanas, hazlo [a mano](#panorama-no-está-en-la-lista-de-accesibilidad).
6. **Comprueba** que el equipo muestra las seis carpetas, el chat, Mis apps y la pantalla larga animada.

**Solo si instalas en otro Mac:**

- Si macOS dice que bloqueó el ayudante, ve a Ajustes del Sistema > Privacidad y seguridad y pulsa **Abrir de todos modos**.
- Los reinicios de 5 h y 7 d de Claude se conectan aparte y necesitan la carpeta `plugin/`: ver [Límites de Claude Code](#límites-de-claude-code).
- El widget Ahorro dirá «Sin datos»: los montos no viajan en el instalador.

## Actualizar, volver atrás o desinstalar

- **Actualizar:** abre el archivo de la versión nueva y acepta. Tus ajustes se conservan. Cada versión trae su propio perfil; cuando veas que va bien, borra el anterior en la app Stream Deck. Si la versión cambia el ayudante, macOS pide los permisos otra vez.
- **Volver atrás:** desinstala el plugin Panorama en la app Stream Deck y abre el archivo de la versión anterior.
- **Desinstalar:** quita el plugin Panorama y el perfil en la app Stream Deck. Si conectaste los límites de Claude, ejecuta antes `python3 connect-claude.py disconnect` en `plugin/`. Para borrar también tus datos, elimina `~/Library/Application Support/Panorama`.

Los cambios de cada versión están en [CHANGELOG.md](CHANGELOG.md).

## Funciones

### Todo lo que hace

| Función | Qué hace |
|---|---|
| [Pantalla larga](#pantalla-larga) | Cuatro secciones táctiles con once widgets a elegir, cada una con su rueda y su paginación |
| [monito_real_time](#monito_real_time) | Botones de la app que tienes al frente |
| [Brillo, Salida y Micrófono](#brillo-salida-y-micrófono) | Nivel y silencio con la rueda |
| [Claude](#claude) | Límites, tokens y contexto de cada cuenta |
| [Sonando](#sonando) | Todo lo que suena, con su carátula, pausa y pista |
| [Bluetooth](#bluetooth) | Batería de tus dispositivos; conectar y desconectar |
| [Hora](#hora), [Mac](#mac), [Clima](#clima) y [Ahorro](#ahorro) | Datos del día, del equipo y de tus ahorros |
| [Llamadas](#llamadas) | Quién llama, contestar y rechazar; botones durante la reunión |
| [Notificaciones](#notificaciones) | Al momento, con el ícono de su app; se abren con un toque |
| [Carpeta Claude](#carpeta-claude) | Diecisiete teclas para manejar Claude Code en iTerm |
| [Carpeta Apps](#carpeta-apps) y [Mis apps](#mis-apps) | Abrir tus apps |
| [Carpeta Atajos](#carpeta-atajos) | Catorce acciones de macOS |
| [Carpeta Emuladores](#carpeta-emuladores) | Abrir emuladores de Android y simuladores de iOS |
| [Carpeta Pantallas](#carpeta-pantallas) | Vista previa de cada pantalla y salto a ella |
| [Carpeta Terminal](#carpeta-terminal) | Cada pestaña de iTerm en vivo |
| [Chat de WhatsApp](#chat-de-whatsapp) | Abrir y cerrar un chat, con sus mensajes nuevos |
| [Fondo, video y color](#personalizar) | Tu fondo de Mac, imágenes o un video en bucle |

El equipo tiene ocho teclas y una pantalla larga. La pantalla larga se divide en **cuatro secciones**, una sobre cada rueda, y al deslizar cambia de página.

### Pantalla larga

Cada sección muestra el widget que quieras, repetido o distinto, y cada página recuerda los suyos. De inicio: Brillo, Salida, el widget de la página y monito_real_time.

- **Cambiar un widget:** toca sus puntos, gira su rueda hundida o mantén el dedo en la sección. También desde los [ajustes](#personalizar).
- **Un widget, un espacio:** aunque repitas uno, cada copia ocupa solo su sección.
- **Paginación propia:** cada sección tiene los mismos once puntos, uno por widget. El lleno es el que ves.
- **Tocar los puntos:** a la izquierda, el widget anterior; a la derecha, el siguiente. Es lo más rápido.

#### monito_real_time

| Un video | Una app | Sin acciones |
|---|---|---|
| ![Video](img/monito-video.webp) | ![App](img/monito-app.webp) | ![Sin acciones](img/monito-unsupported.webp) |

Los botones de la app que tienes al frente. Toca el título para ver más.

| App | Botones |
|---|---|
| YouTube y Netflix | Pausa, 10 segundos, pantalla completa y otros |
| Teams, Zoom, Meet y otras llamadas | Micrófono, cámara, salir, levantar la mano |
| VS Code, Android Studio, iTerm, Figma, WhatsApp | Sus órdenes más usadas |
| Cualquier otra | Las órdenes con atajo de su barra de menús |

![Reunión](img/monito-meeting.webp)

- Si la app no ofrece acciones, dice **«No soporta la app»** y su nombre.
- «Cámara» la enciende o la apaga.
- «Micrófono» silencia el del Mac, así que sirve en todas las apps.

#### Brillo, Salida y Micrófono

![Brillo y Salida](img/brightness-output.webp)

- **Brillo:** nivel de la pantalla del portátil. La línea animada llega justo hasta el porcentaje.
- **Salida:** volumen, título, carátula de lo que suena con el ícono de su app y barras de música.
- **Micrófono:** nivel de entrada del Mac y si está silenciado.

#### Claude

![Claude](img/claude.webp)

- **5 h y 7 d:** porcentaje usado y tiempo que falta para el reinicio, por cuenta. La barra se pone amarilla al 80 % y roja al llegar al límite.
- **Contexto y Tokens hoy:** se ven en lugar de los reinicios mientras una cuenta no tiene límites guardados. También están siempre en sus teclas de la carpeta Claude.
- **Tokens hoy** suma entrada, salida y escritura en caché desde las 00:00.
- Admite varias cuentas de `ccs`. Las cuentas nuevas aparecen al reiniciar el plugin.

#### Sonando

![Sonando](img/now-playing.webp)

Solo muestra lo que está sonando: un video en pausa no quita el sitio a otro que suena. Si suenan varios, salen todas las carátulas, en mosaico, y la rueda elige cuál controlas.

- **Música, TV y Spotify:** título, artista, carátula y tiempo.
- **Chrome, Brave, Edge y Safari:** título y tiempo de lo que suena. En YouTube, también la miniatura; en otros sitios, el ícono del navegador.
- **Otras (Podcasts, IINA, VLC, Firefox):** nombre e ícono.

#### Bluetooth

![Bluetooth](img/bluetooth.webp)

Muestra los dispositivos enlazados, su batería y si están conectados. Los nuevos aparecen solos. El iPhone, el Apple Watch y similares se conectan desde el propio dispositivo.

#### Hora

![Hora](img/clock.webp)

Hora y fecha. Gira la rueda para ver otras ciudades; la línea marca los segundos.

#### Mac

![Mac](img/mac.webp)

Procesador, red, memoria y batería, de uno en uno. Gira la rueda para cambiar.

#### Clima

![Clima](img/weather.webp)

Temperatura actual, con tu ubicación o con la ciudad que elijas. Gira la rueda para ver las próximas horas y púlsala para mañana.

#### Ahorro

![Ahorro](img/savings.webp)

Total ahorrado y cambio del mes. Gira la rueda para ver otros meses. **Se actualiza a mano** y los montos se pueden ocultar en los ajustes.

Es opcional. Crea `~/Library/Application Support/Panorama/ahorro.json` y reinicia la app Stream Deck:

```json
{
  "anio": 2026,
  "fecha": "21/12",
  "simbolo": "S/",
  "total": [1000, 1200, 1500],
  "mes": [1000, 200, 300]
}
```

- **`total`:** lo ahorrado al final de cada mes, desde enero.
- **`mes`:** cuánto cambió ese mes. Debe tener tantos valores como `total`.

### Llamadas

![Llamada entrante](img/incoming-call.webp)

Cuando te llaman, el aviso ocupa toda la pantalla larga: ícono de la app, quién llama y los botones **Rechazar** (rojo) y **Contestar** (verde), en el mismo orden que en el iPhone.

Durante la llamada o reunión, sus botones salen en monito_real_time. Si esa página no lo tiene, la cuarta sección lo muestra mientras dure; para quitarlo, cambia de widget en esa sección.

| App | Entrante | En curso |
|---|---|---|
| Teams, Zoom, Slack, Discord, Webex | Sí | Sí |
| Teléfono (iPhone) y FaceTime | Sí, si el Mac recibe las llamadas | Sí, si contestas en el Mac |
| WhatsApp, Telegram, Beeper | Sí | Sí. Sin aviso previo, aparece a los 12 s para no confundirla con una nota de voz |
| Meet, Teams, Zoom, WhatsApp y Discord en el navegador | Según el aviso del navegador | Sí, en Chrome, Brave, Edge y Safari |

Para que funcione:

- Activa el permiso de Accesibilidad.
- Deja el perfil gato_dev a la vista en el equipo.
- Desactiva No molestar para recibir el aviso.

Según la app, en lugar de Rechazar y Contestar salen **Ocultar** y **Abrir app**. El micrófono que se silencia es el del Mac.

### Notificaciones

![Notificaciones](img/notifications.webp)

Salen al momento, con el ícono de su app, título y texto. Duran de 5 a 8 segundos, según lo largo del texto. Si llegan varias se ven a la vez: hasta tres completas y, desde la cuarta, las demás como íconos.

- **Abrirla:** tócala. La rueda 3 abre la más reciente.
- **Quitarlas antes:** pulsa cualquier otra rueda, cambia de página o gira la rueda 1 o 2.
- **Privacidad:** en los ajustes puedes mostrar todo, solo la app o nada.

Para que funcione:

- Activa el permiso de Accesibilidad.
- Activa los avisos de cada app en Ajustes del Sistema > Notificaciones y desactiva No molestar.

Una llamada entrante tiene prioridad.

### Teclas

#### Carpeta Claude

![Carpeta Claude](img/folder-claude.webp)

| Tecla | Qué hace |
|---|---|
| Cuenta | Elige la cuenta de Claude Code |
| Nueva sesión, Continuar | Abre iTerm en tu último proyecto con esa cuenta |
| Aprobar | Acepta el permiso que Claude está pidiendo; si no pide nada, no hace nada |
| Detener | Envía Esc |
| Tokens hoy, Contexto, Ahorros | Lleva a su pantalla |
| Modo plan | Cambia de modo (⇧Tab) |
| Revisar, Compactar, Historial, Deshacer, Modelo | Escribe `/code-review`, `/compact`, `/resume`, `/rewind` o `/model` |
| Commit, Pruebas, Abrir PR | Pide esa tarea a Claude |

Las teclas que escriben solo actúan si la sesión visible de iTerm tiene Claude abierto. Si Claude espera tu permiso, la carpeta lo avisa; esa vigilancia empieza tras usar por primera vez una de estas teclas.

#### Carpeta Apps

![Carpeta Apps](img/folder-apps.webp)

Las apps de tu Dock más las recién instaladas; se puede cambiar a solo Dock o a todas. Un punto indica que la app está abierta.

#### Carpeta Atajos

![Carpeta Atajos](img/folder-shortcuts.webp)

Micrófono, Grabar, Video (de la pantalla larga), Fondo, Captura, Recorte, Spotlight, Bloquear, Ventanas, Escritorio, Portapapeles (necesita Maccy), Modo oscuro, Emojis y Forzar salida.

#### Carpeta Emuladores

![Carpeta Emuladores](img/folder-emulators.webp)

Primero los emuladores de Android Studio y después los simuladores de iOS de Xcode: iPhone y luego iPad.

- **Pulsar:** abre el emulador directamente, sin abrir Android Studio ni Xcode. Si ya está abierto, lo trae al frente.
- **Punto verde:** está encendido. El número de la carpeta indica cuántos hay.
- **Lista:** si creas o borras uno, se actualiza sola en unos segundos.
- **Nombres:** se acortan, por ejemplo «iPad Pro 13″». Si hay dos iguales, se añade la versión de iOS.

#### Carpeta Pantallas

![Carpeta Pantallas](img/folder-displays.webp)

Una tecla por pantalla, con su miniatura en vivo y el puntero. Al pulsarla, el puntero va a su centro y se activa la ventana de delante.

Sin el permiso Grabación de pantalla se ve un ícono en lugar de la miniatura, pero la tecla funciona igual.

#### Carpeta Terminal

![Carpeta Terminal](img/folder-terminal.webp)

Una tecla por cada pestaña de iTerm, de todas las ventanas, con sus últimas líneas.

- **Pulsar:** la trae al frente.
- **Punto verde:** está escribiendo. **Aviso rojo:** Claude espera tu permiso.
- **Pantalla larga:** la rueda 3 cambia de pestaña y la 4 sube por el historial. Pulsar la 3 trae la pestaña al frente; pulsar la 4 vuelve a las últimas líneas.

Se actualiza unas tres veces por segundo.

#### Chat de WhatsApp

Elige el chat en los ajustes. Un toque lo abre y otro oculta WhatsApp.

- **Contacto:** añade su teléfono con código de país y se abre directo.
- **Grupo:** escribe su nombre tal como sale en WhatsApp y fíjalo arriba en tu lista: la tecla lo abre desde ahí.
- **Número rojo:** mensajes recibidos desde la última vez que lo abriste aquí. Se cuentan por sus notificaciones: tenlas activas en ese chat.

#### Mis apps

![Mis apps](img/folder-my-apps.webp)

Tres apps a tu elección. De inicio: Android Studio, Teams e iTerm. Si desinstalas una, la tecla lo indica; al pulsarla se cambia por otra del Dock.

## Ruedas y pantalla táctil

Las ruedas se numeran de izquierda a derecha.

**Cada rueda controla solo el widget que tiene encima**, esté en la sección que esté. Girarla hundida cambia ese widget.

| Widget | Girar | Pulsar |
|---|---|---|
| Brillo | Nivel | Alterna entre mínimo y 80 % |
| Salida | Volumen | Silenciar |
| Micrófono | Nivel | Silenciar |
| Sonando | Elegir audio; con uno solo, cambiar de pista | Pausar o seguir |
| monito_real_time | Avanzar el video o elegir botón | Usar el botón |
| Claude | Cuenta | Nueva sesión |
| Bluetooth | Dispositivo | Conectar o desconectar |
| Hora | Ciudad | Volver a tu hora |
| Mac | Procesador, red, memoria, batería | Monitor de Actividad |
| Clima | Hora | Hoy o mañana |
| Ahorro | Mes | Total o cambio del mes |

Dentro de una carpeta, las páginas se pasan con la tecla **Más**.

### Durante una llamada

Cuando entra: pulsa la rueda 3 para rechazar o la 4 para contestar. En curso, la rueda bajo monito_real_time elige el botón y lo usa.

### Con una notificación en pantalla

| Gesto | Qué hace |
|---|---|
| Tocar | Abre esa notificación |
| Pulsar la rueda 3 | Abre la más reciente |
| Pulsar la rueda 4 | Las quita |
| Pulsar o girar la rueda 1 o 2 | Las quita y hace lo suyo |

### Pantalla táctil

- **Deslizar:** pasa de página y trae los cuatro widgets de esa página. Para cambiar una sola sección, toca sus puntos.
- **Tocar:** lo mismo que pulsar la rueda de abajo. En monito_real_time, usa el botón tocado.
- **Tocar Contestar o Rechazar:** responde la llamada.
- **Tocar los puntos:** pasa al widget anterior o siguiente, solo en esa sección.
- **Mantener el dedo:** cambia el widget de esa sección.

## Personalizar

Abre la app Stream Deck, elige el perfil gato_dev y haz clic en cualquier tecla. Los ajustes aparecen abajo y se aplican a la pantalla que esté visible en el equipo.

### Fondo

De inicio, todas las pantallas usan el fondo actual de tu Mac y cambian cuando lo cambias.

- **Esta pantalla:** el fondo del Mac, una de sus siete variedades o una imagen tuya.
- **Fondo del Mac en todas** y **Uno distinto en cada una:** cambian todas de golpe.
- **Desde el equipo:** Atajos > Fondo.

### Video en la pantalla larga

- **Desde el equipo:** Atajos > Video.
- **Desde la app:** «Elegir video o imagen».

Acepta MP4 y MOV. Usa los primeros 15 segundos, en bucle y sin sonido. Las teclas mantienen el fondo.

### Color y movimiento

| Ajuste | Efecto |
|---|---|
| Color fuerte | Intensidad de fondo, íconos y animaciones |
| Oscurecer | Baja el fondo para leer mejor |
| Movimiento | Amplitud de las animaciones; en 0 quedan quietas |
| Fluidez | Máxima (60 en lo que tocas y 30 en la pantalla larga), Media (15) o Ahorro (10). Si la app Stream Deck se atrasa, baja sola y se recupera en segundos |

Si los negros se ven grises, baja el brillo del equipo al 70 % en las preferencias de la app Stream Deck.

### Otros

- **Pantalla táctil:** el widget de cada sección.
- **Mis apps:** tres apps instaladas.
- **Chat de WhatsApp:** nombre y teléfono.
- **Notificaciones:** mostrar todo, solo la app sin el texto, o no mostrar.
- **Carpeta Apps:** solo Dock, Dock y nuevas, o todas.
- **Clima:** tu ubicación o una ciudad.
- **Ahorro:** ocultar montos.

## Datos y permisos

### De dónde sale cada dato

| Dato | Origen | Actualización |
|---|---|---|
| Brillo, volumen, micrófono, apps abiertas, fondo | macOS | 0,3 s |
| Barras de música | Audio que sale del Mac; no se graba | 30 veces por segundo |
| Notificaciones | Avisos en pantalla de macOS | 0,25 s |
| App al frente y sus órdenes | macOS | 0,4 s |
| Pantallas | macOS | 10 imágenes por segundo con la carpeta abierta |
| Pestañas de iTerm | iTerm | Unas 3 veces por segundo con la carpeta abierta |
| Emuladores | Android Studio (`~/.android/avd`) y Xcode (`simctl`) | Al crear o borrar; estado cada 3 s con la carpeta abierta |
| Llamada entrante | Avisos y ventanas de llamada de macOS | 0,25 s |
| Llamada en curso | App que usa el micrófono | 0,3 s |
| Lo que suena | macOS, Música, Spotify, TV y el navegador | 1,2 s |
| Procesador y red | macOS | 1 s |
| Memoria y batería del Mac | macOS | 5 s |
| Bluetooth | macOS | 3 s |
| Tokens y contexto | Historial local de Claude Code | Al escribirse cada respuesta |
| Apps instaladas | Carpetas de aplicaciones | Al instalar o borrar; repaso cada 60 s |
| Clima | open-meteo.com | 5 min; el servicio publica datos nuevos cada 15 min |
| Reinicios de 5 h y 7 d | Barra de estado de Claude Code | Cuando Claude Code la refresca; la cuenta atrás corre cada segundo |
| Ahorro | Archivo local `ahorro.json` | **Manual** |

### Límites de Claude Code

Claude Code entrega los límites a su barra de estado. `connect-claude.py` añade ahí un guion que los guarda por cuenta:

```sh
cd plugin
python3 connect-claude.py              # conectar
python3 connect-claude.py disconnect   # dejarlo como estaba
```

- **Qué cambia:** solo la entrada `statusLine` de `~/.claude/settings.json`, que comparten todas las cuentas de `ccs`. Antes guarda una copia al lado, `settings.json.before-gato_dev-FECHA`.
- **Agente Bar** sigue funcionando: su comando va primero y el nuevo se añade con su opción `--wrap`.
- **Qué guarda:** porcentajes y horas de reinicio, en `~/Library/Application Support/Panorama/limites/CUENTA.json`.
- **Cuándo hay datos:** tras la primera respuesta de Claude en cada cuenta, y solo en planes con esos límites. Sin sesiones abiertas se ve el último dato.
- **En otro Mac** hay que conectarlo también. Necesita `jq`, que trae macOS 15 o posterior.

### Permisos de macOS

Se piden a nombre de «Panorama» y se cambian en Ajustes del Sistema > Privacidad y seguridad.

| Permiso | Para qué | Sin él |
|---|---|---|
| Accesibilidad | Ver notificaciones y llamadas entrantes, contestarlas, enviar atajos, leer menús y traer ventanas al frente | No hay notificaciones, aviso de llamada ni atajos |
| Grabación de pantalla | Miniaturas de la carpeta Pantallas. Se pide al abrirla | Se ve un ícono; ir a una pantalla sigue funcionando |
| Grabación de audio del sistema | Barras de música reales | Las barras se mueven de forma simulada |
| Automatización | Música, navegadores, iTerm y modo oscuro | Falta el título, o esas teclas no actúan |
| Ubicación | Clima | Escribe una ciudad |
| Bluetooth | Conectar y desconectar | Solo se ven los dispositivos |

### Privacidad

- **Sale de tu Mac:** la zona aproximada (unos 11 km) o la ciudad, hacia open-meteo.com; y la petición de la miniatura del video de YouTube o de la carátula de Spotify que suena.
- **No sale:** notificaciones, llamadas, tokens, límites, montos y dispositivos.
- **No se guarda:** las imágenes de tus pantallas y el texto de iTerm; solo pasan por la memoria.
- El teléfono del chat queda en tus ajustes, en tu Mac.
- El registro no guarda quién llama ni el texto de las notificaciones, y el plugin no lee credenciales de Claude.
- Tus datos están en `~/Library/Application Support/Panorama`, fuera del instalador. Compartir el instalador no comparte tus datos.

## Problemas

| Qué pasa | Qué hacer |
|---|---|
| Falta un emulador | Android: compruébalo en Device Manager de Android Studio. iOS: en Xcode > Window > Devices and Simulators |
| No aparecen las notificaciones ni el aviso de llamada | Pulsa **Dar permiso…** en los ajustes del plugin y arrastra `Panorama` a la lista |
| Aparece «macOS bloqueó el ayudante» | Ajustes del Sistema > Privacidad y seguridad > Abrir de todos modos |
| Las teclas de atajos no hacen nada | Es el mismo permiso de Accesibilidad |
| «Sin ubicación» en Clima | Activa «Panorama» en Localización, o escribe una ciudad |
| monito_real_time dice «Falta permiso» | Es el mismo permiso de Accesibilidad |
| Las miniaturas de Pantallas no se ven | Abre la carpeta Pantallas y activa «Panorama» en Grabación de pantalla. Si macOS ofrece **Salir y volver a abrir**, acéptalo; si no, reinicia la app Stream Deck. Si ya salía activo, apágalo y enciéndelo |
| Las barras no siguen la música | Activa «Panorama» en Grabación de audio del sistema |
| Claude no muestra los reinicios | Usa esa cuenta una vez. Si sigue igual, ejecuta `python3 connect-claude.py` en `plugin/` |
| Agente Bar dejó de recibir datos | Ejecuta `python3 connect-claude.py disconnect` y luego `python3 connect-claude.py` |
| La animación se retrasa o la app va lenta | Baja Fluidez a Media |
| «Abre Claude en iTerm» | Deja visible en iTerm la sesión de Claude |
| Tras actualizar no aparece el perfil nuevo | Cierra la app Stream Deck desde la barra de menús y vuelve a abrirla; acepta el perfil |
| Sale un perfil anterior | Elige el gato_dev más reciente en la app Stream Deck |

### «Panorama» no está en la lista de Accesibilidad

El botón **Dar permiso…** de los ajustes hace los pasos 1 y 2 por ti.

1. En Finder, pulsa ⌘⇧G y pega `~/Library/Application Support/com.elgato.StreamDeck/Plugins/com.gm24labs.panorama.sdPlugin/bin`.
2. Abre a la vez Ajustes del Sistema > Privacidad y seguridad > Accesibilidad.
3. Arrastra `Panorama` desde Finder hasta la lista de apps y activa su interruptor.

### Registro

Está en `~/Library/Application Support/Panorama/panorama.log`. Cada 30 s anota los cuadros por segundo de la pantalla larga y de las teclas, los paquetes que ocupan y la respuesta de la app Stream Deck. Los fallos empiezan por `ERROR`.

### Empezar de cero

Cierra la app Stream Deck, cambia de nombre la carpeta `~/Library/Application Support/Panorama` y vuelve a abrirla. Los ajustes vuelven a los de inicio.

## Desarrollo

La estructura del código, las pruebas y cómo crear una versión están en [CONTRIBUTING.md](CONTRIBUTING.md), y el diseño interno en [Arquitectura](ARCHITECTURE.md).
