"""Build the self-contained RM27 simulator with Python's standard library."""
import base64
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def read(name):
    return (ROOT / name).read_text(encoding="utf-8-sig")


def build():
    match = read("match.js")
    for key, name in [("INTENT", "intent"), ("PACE", "pace"), ("PROFILE", "motion")]:
        path = ROOT / (name + ".json")
        data = read(path) if path.exists() or key != "PROFILE" else "{}"
        match = match.replace(f"__{key}__", data)

    modules = ["zones", "sight", "economy", "systems", "rune", "objectives", "controls", "plans"]
    fields = json.loads(read("assets/fields.json"))
    values = {
        "SCENE": read("scene.js"),
        "MOTION": read("motion.js"),
        "ENGINE": "\n".join([read(name + ".js") for name in modules] + [match]),
        "TIMING": read("timing.json"),
        "BG": base64.b64encode((ROOT / "assets/arena.jpg").read_bytes()).decode("ascii"),
        "DATA": json.dumps(fields, ensure_ascii=False),
    }
    html = read("demo.template")
    for key, value in values.items():
        html = html.replace(f"__{key}__", value)
    output = ROOT / "RM27.html"
    output.write_text(html, encoding="utf8")
    print(output)


if __name__ == "__main__":
    build()
