#!/usr/bin/env python3
"""Connect the 5 h and 7 d limits of Claude Code with gato_dev.

python3 connect-claude.py              connect (saves a copy of settings.json first)
python3 connect-claude.py disconnect   leave the status line as it was

An optional second argument points to another settings.json.
"""

from __future__ import annotations

import base64
import json
import os
import shutil
import sys
import time
from pathlib import Path

DATA = Path.home() / "Library/Application Support/Panorama"
# These two names are already on people's Macs, and Claude Code runs the script from there.
SCRIPT = DATA / "limites.sh"
PREVIOUS = DATA / "statusline-anterior.json"
SOURCE = Path(__file__).resolve().parent / "src/claude-limits.sh"
AGENT_BAR = "/.claude-code-bar/statusline.sh"


def save(path: Path, text: str, settings: dict, status_line: dict | None) -> None:
    """Change only statusLine, with a backup first and an atomic write."""
    backup = Path(f"{path}.before-gato_dev-{time.strftime('%Y%m%d-%H%M%S')}")
    shutil.copy2(path, backup)
    backup.chmod(0o600)
    if status_line is None:
        settings.pop("statusLine", None)
    else:
        settings["statusLine"] = status_line
    updated = json.dumps(settings, indent=2, ensure_ascii=False)
    if text.endswith("\n"):
        updated += "\n"
    temporary = Path(f"{path}.gato_dev")
    temporary.write_text(updated, encoding="utf-8")
    shutil.copymode(path, temporary)
    os.replace(temporary, path)
    print("Copia anterior:", backup)


def main() -> None:
    disconnect = len(sys.argv) > 1 and sys.argv[1] in ("disconnect", "quitar")
    path = Path(sys.argv[2]) if len(sys.argv) > 2 else Path.home() / ".claude/settings.json"
    path = path.resolve()
    text = path.read_text(encoding="utf-8")
    settings = json.loads(text)
    status_line = settings.get("statusLine")
    current = (status_line or {}).get("command", "")
    own_command = f'/bin/sh "{SCRIPT}"'
    encoded = base64.b64encode(own_command.encode()).decode()
    connected = own_command in current or encoded in current

    if disconnect:
        if not connected:
            sys.exit("No estaba conectado.")
        save(path, text, settings, json.loads(PREVIOUS.read_text(encoding="utf-8")))
        print("Listo: barra de estado como antes.")
        return

    (DATA / "limites").mkdir(parents=True, exist_ok=True)
    shutil.copy(SOURCE, SCRIPT)
    if connected:
        print("Ya estaba conectado; actualicé el guion.")
        return
    if current and (AGENT_BAR not in current or "--wrap" in current):
        sys.exit("Ya usas otra barra de estado; no la toco. Habría que combinarlas a mano.")

    PREVIOUS.write_text(json.dumps(status_line), encoding="utf-8")
    command = f"{current} --wrap {encoded}" if current else own_command
    save(path, text, settings, {**(status_line or {"type": "command"}), "command": command})
    print("Conectado.")


if __name__ == "__main__":
    main()
