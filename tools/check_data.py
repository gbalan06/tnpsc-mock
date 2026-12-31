"""Check data/*.json after an edit. Run: python tools/check_data.py"""
import json
import pathlib
import re
import sys
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOPICS = {"tamil", "science", "geography", "history", "polity", "economy", "tnculture", "aptitude"}
SIGNS = "\u0bbe-\u0bc2\u0bc6-\u0bc8\u0bca-\u0bcd"
problems = []

for path in sorted((ROOT / "data").glob("*.json")):
    questions = json.loads(path.read_text(encoding="utf-8"))["questions"]

    def bad(n, why):
        problems.append(f"{path.name} Q{n}: {why}")

    if [q["n"] for q in questions] != list(range(1, 201)):
        bad("*", "question numbers must be 1 to 200 in order")
    for q in questions:
        n = q["n"]
        if q["t"] not in TOPICS or (q["t"] == "tamil") != (n <= 100):
            bad(n, f"wrong subject {q['t']}")
        if q["a"] != "ALL" and not re.fullmatch(r"[A-D](/[A-D])*", q["a"]):
            bad(n, f"wrong answer format {q['a']}")
        if n > 100 and not q.get("qt"):
            bad(n, "Tamil text missing")
        for side in ("o", "ot"):
            if side in q and len(q[side]) != 4:
                bad(n, f"{side} must have 4 options")
            if side in q and "h" in q and any(x.count("|") != q["h"].count("|") for x in q[side]):
                bad(n, f"{side} does not fit the column header")
        if "fig" in q and not (ROOT / "assets" / "figs" / q["fig"]).exists():
            bad(n, f"figure {q['fig']} not found")
        for text in [q["q"], q.get("qt", ""), *q["o"], *q.get("ot", [])]:
            if unicodedata.normalize("NFC", text) != text:
                bad(n, "text is not NFC")
            if re.search(f"[{SIGNS}][{SIGNS}]|(?:^|[^\u0b95-\u0bb9])[{SIGNS}]", text):
                bad(n, f"broken Tamil letter: {text[:40]}")
    print(f"{path.name}: {len(questions)} questions")

print("\n".join(problems) or "No problems found")
sys.exit(bool(problems))
