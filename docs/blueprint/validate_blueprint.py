"""Static blueprint validation. Does NOT test a production chess engine or visual rendering."""
from pathlib import Path
import csv, json, re, subprocess, tempfile
from html.parser import HTMLParser

root = Path(__file__).resolve().parent
dataset = json.loads((root / "02_CURRICULUM_SKILL_GRAPH.json").read_text())
skills = dataset["skills"]
index = {s["id"]: s for s in skills}
assert len(index) == len(skills) == 63
visiting, done = set(), set()
def dfs(node):
    assert node not in visiting, f"Prerequisite cycle at {node}"
    if node in done:
        return
    visiting.add(node)
    for req in index[node]["prerequisites"]:
        assert req in index, f"Unknown skill {req}"
        dfs(req)
    visiting.remove(node)
    done.add(node)
for node in index:
    dfs(node)
assert all(s["content_status"] == "planned" for s in skills)
with (root / "04_QA_ACCEPTANCE_MATRIX.csv").open(encoding="utf-8-sig") as f:
    tests = list(csv.DictReader(f))
assert len(tests) == len({r["test_id"] for r in tests}) == 61
assert all(r["status"] == "NOT_RUN" and not r["evidence_path"] for r in tests)
assert all(r["acceptance_criterion"].strip() for r in tests)
assert all(r["phase"] in [f"P{i:02}" for i in range(12)] for r in tests)

class CheckHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.pages, self.go, self.nav, self.themes = set(), set(), set(), set(), set()
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            assert a["id"] not in self.ids
            self.ids.add(a["id"])
        if tag == "section" and "page" in a.get("class", "").split():
            self.pages.add(a["id"])
        if "data-go" in a: self.go.add(a["data-go"])
        if "data-page" in a: self.nav.add(a["data-page"])
        if tag == "option" and "value" in a: self.themes.add(a["value"])
html = (root / "06_UI_CONCEPT.html").read_text()
p = CheckHTML(); p.feed(html)
assert p.pages == p.nav == {"today", "academy", "match", "review", "progress"}
assert p.go <= p.pages
assert len(p.themes) == 4
assert len(re.findall('data-board="(?:hero|lesson|match|review)"', html)) == 4
script = re.search(r'<script>(.*?)</script>', html, re.S).group(1)
with tempfile.NamedTemporaryFile(suffix=".js", mode="w") as f:
    f.write(script); f.flush()
    subprocess.run(["node", "--check", f.name], check=True)
for link in re.findall(r'\]\(([^)]+)\)', (root / "README.md").read_text()):
    assert (root / link).is_file(), link
print("PASS | 63 unique skills; DAG valid; all content is marked planned")
print("PASS | 61 unique QA criteria; all production tests marked NOT_RUN")
print("PASS | 5 linked screen sections; 4 themes; static HTML IDs; inline JS syntax")
print("PASS | README links resolve")
print("LIMIT | no browser runtime or production engine here; visual/interaction/product QA not run")
