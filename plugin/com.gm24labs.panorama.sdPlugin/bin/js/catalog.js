export const CLAUDE_KEYS = [
  ["account", "Cuenta"],
  ["new", "Nueva sesión", "add"],
  ["cont", "Continuar", "cont"],
  ["ok", "Aprobar", "ok"],
  ["stop", "Detener", "stop"],
  ["tokens", "Tokens hoy"],
  ["ctx", "Contexto"],
  ["savings", "Ahorros", "save"],
  ["plan", "Modo plan", "plan"],
  ["review", "Revisar", "review"],
  ["commit", "Commit", "commit"],
  ["compact", "Compactar", "compact"],
  ["hist", "Historial", "hist"],
  ["undo", "Deshacer", "undo"],
  ["model", "Modelo", "model"],
  ["tests", "Pruebas", "tests"],
  ["pr", "Abrir PR", "pr"],
];
export const SHORTCUT_KEYS = [
  ["mic", "Micrófono", "mic"],
  ["rec", "Grabar", "rec", "⇧⌘5"],
  ["video", "Video", "video"],
  ["wallpaper", "Fondo", "wallpaper"],
  ["shot", "Captura", "shot", "⇧⌘3"],
  ["area", "Recorte", "area", "⇧⌘4"],
  ["spot", "Spotlight", "spot", "⌘ Espacio"],
  ["lock", "Bloquear", "lock", "⌃⌘Q"],
  ["mission", "Ventanas", "mission", "⌃↑"],
  ["desk", "Escritorio", "desk", "fn F11"],
  ["clip", "Portapapeles", "clip"],
  ["dark", "Modo oscuro", "dark"],
  ["emoji", "Emojis", "emoji", "⌃⌘ Espacio"],
  ["quit", "Forzar salida", "quit", "⌥⌘Esc"],
];
/* Widget and page ids. They are stored in profiles and settings, so their values never change. */
export const WIDGET = {
  BRIGHTNESS: "brillo",
  OUTPUT: "salida",
  NOW_PLAYING: "sonando",
  MONITO: "monito",
  MIC: "micro",
  CLAUDE: "claude",
  BLUETOOTH: "bt",
  CLOCK: "hora",
  MAC: "mac",
  WEATHER: "clima",
  SAVINGS: "ahorro",
};
export const PAGES = [
  { id: WIDGET.CLAUDE, n: "Claude" },
  { id: WIDGET.NOW_PLAYING, n: "Sonando" },
  { id: WIDGET.BLUETOOTH, n: "Bluetooth" },
  { id: WIDGET.CLOCK, n: "Hora" },
  { id: WIDGET.MAC, n: "Mac" },
  { id: WIDGET.WEATHER, n: "Clima" },
  { id: WIDGET.SAVINGS, n: "Ahorro" },
];

/* inside a folder, two of the eight keys are Back and More */
export const KEYS_PER_PAGE = 6;
