"""Create the gato_dev_vN profile and write the version into the manifest.

Usage: profile.py N folder.sdPlugin
"""

import json
import sys
import uuid
import zipfile
from pathlib import Path

PLUGIN = "com.gm24labs.panorama"
MODEL = "20GBD9901"  # Stream Deck +
COLUMNS, ROWS = 4, 2
# Same order as PAGES in bin/js/catalog.js. The ids are stored in profiles: they never change.
PAGES = [
    ("claude", "Claude"),
    ("sonando", "Sonando"),
    ("bt", "Bluetooth"),
    ("hora", "Hora"),
    ("mac", "Mac"),
    ("clima", "Clima"),
    ("ahorro", "Ahorro"),
]


def create_profile(number: int, folder: Path) -> None:
    name = f"gato_dev_v{number}"
    version = f"1.{number + 1}.0.0"

    def make_id(text: str) -> str:
        return str(uuid.uuid5(uuid.NAMESPACE_URL, f"{name}/{text}"))

    def action(kind: str, page: str, column: int, row: int) -> dict:
        return {
            "ActionID": make_id(f"{kind}{page}{column}{row}"),
            "LinkedTitle": True,
            "Name": "Tecla" if kind == "tecla" else "Pantalla y dial",
            "Plugin": {"Name": "Panorama", "UUID": PLUGIN, "Version": version},
            "Resources": None,
            "Settings": {"p": page},
            "State": 0,
            "States": [{}],
            "UUID": f"{PLUGIN}.{kind}",
        }

    def page(key: str, title: str) -> dict:
        dials = {f"{c},0": action("franja", key, c, 0) for c in range(COLUMNS)}
        keys = {
            f"{c},{f}": action("tecla", key, c, f)
            for c in range(COLUMNS)
            for f in range(ROWS)
        }
        return {
            "Controllers": [
                {"Actions": dials, "Type": "Encoder"},
                {"Actions": keys, "Type": "Keypad"},
            ],
            "Icon": "",
            "Name": title,
        }

    profiles = folder / "profiles"
    profiles.mkdir(exist_ok=True)
    for previous in profiles.glob("*.streamDeckProfile"):
        previous.unlink()

    root = make_id("perfil").upper() + ".sdProfile"
    ids = [make_id("pagina/" + key) for key, _ in PAGES]
    index = {
        "Device": {"Model": MODEL, "UUID": ""},
        "Name": name,
        "Pages": {"Current": ids[0], "Default": ids[0], "Pages": ids},
        "Version": "3.0",
    }
    with zipfile.ZipFile(profiles / f"{name}.streamDeckProfile", "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(f"{root}/manifest.json", json.dumps(index))
        for (key, title), i in zip(PAGES, ids):
            z.writestr(f"{root}/Profiles/{i.upper()}/manifest.json", json.dumps(page(key, title)))

    path = folder / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    manifest["Version"] = version
    manifest["Profiles"][0]["Name"] = f"profiles/{name}"
    path.write_text(json.dumps(manifest, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")


if __name__ == "__main__":
    create_profile(int(sys.argv[1]), Path(sys.argv[2]))
