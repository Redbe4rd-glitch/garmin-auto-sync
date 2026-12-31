from html.parser import HTMLParser
from pathlib import Path
import re
import sys


ROOT = Path(__file__).resolve().parent.parent
HTML_FILE = ROOT / "intervals.html"


class StructureParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.inline_handlers = []
        self.local_assets = []

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if "id" in values:
            self.ids.append(values["id"])
        for name, value in attrs:
            if name.lower().startswith("on") and name.lower() in ("onclick", "onchange", "onsubmit"):
                self.inline_handlers.append(name)
        for name in ("src", "href"):
            value = values.get(name)
            if value and not re.match(r"(?:https?:|//|#|data:)", value):
                self.local_assets.append(value)


def balance_javascript(path):
    text = path.read_text()
    depth = 0
    state = "code"
    quote = ""
    escape = False
    mismatches = []

    i = 0
    while i < len(text):
        char = text[i]
        next_char = text[i + 1] if i + 1 < len(text) else ""

        if state == "line_comment":
            if char == "\n":
                state = "code"
        elif state == "block_comment":
            if char == "*" and next_char == "/":
                state = "code"
                i += 1
        elif state == "string":
            if escape:
                escape = False
            elif char == "\\":
                escape = True
            elif char == quote:
                state = "code"
        elif state == "template":
            if escape:
                escape = False
            elif char == "\\":
                escape = True
            elif char == "`":
                state = "code"
        else:
            if char == "/" and next_char == "/":
                state = "line_comment"
                i += 1
            elif char == "/" and next_char == "*":
                state = "block_comment"
                i += 1
            elif char in ("\"", "'"):
                state = "string"
                quote = char
            elif char == "`":
                state = "template"
            elif char == "{":
                depth += 1
            elif char == "}":
                depth -= 1
                if depth < 0:
                    mismatches.append("Extra closing brace")
                    depth = 0
        i += 1

    if state in ("string", "template"):
        mismatches.append("Unclosed string/template")
    if depth != 0:
        mismatches.append(f"Unbalanced braces: {depth}")
    return mismatches


parser = StructureParser()
parser.feed(HTML_FILE.read_text())

errors = []

duplicates = sorted({item for item in parser.ids if parser.ids.count(item) > 1})
if duplicates:
    errors.append("Duplicate HTML IDs: " + ", ".join(duplicates))

if parser.inline_handlers:
    errors.append("Inline handlers found: " + ", ".join(sorted(set(parser.inline_handlers))))

for asset in parser.local_assets:
    asset_path = ROOT / asset.split("?", 1)[0]
    if not asset_path.exists():
        errors.append(f"Missing local asset: {asset}")

for path in sorted(ROOT.glob("intervals*.js")):
    for mismatch in balance_javascript(path):
        errors.append(f"{path.name}: {mismatch}")

for path in sorted(ROOT.glob("intervals*.js")):
    if not path.stat().st_size:
        errors.append(f"Empty JavaScript file: {path.name}")

if errors:
    print("Validation failed:")
    for error in errors:
        print(f"- {error}")
    sys.exit(1)

print("Validation passed:")
print(f"- {len(parser.ids)} unique HTML IDs")
print(f"- {len(list(ROOT.glob('intervals*.js')))} JavaScript modules")
print("- No inline handlers")
print("- All local assets found")
