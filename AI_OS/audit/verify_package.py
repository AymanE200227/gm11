"""Read-only package/operational-inventory checks; writes only audit/package-checks.json."""
import ast
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import sys

HERE = Path(__file__).resolve().parent
SYSTEM = HERE.parent
EXPECTED = {
    "MASTER_REQUIREMENTS.md": "25da85afad905ad53011f9d6e0e21409e3054ca7ccded382f67f80f5606e422a",
    "REQUIREMENTS_TRACEABILITY.md": "b88600667c460f74229083d63b9fb9b5d194abd86da74496c3d648e519f9a4b6",
    "ACCEPTANCE_CRITERIA.md": "45b76382c3fdcbec4b5c686ad6d48d2ca77da6ddf1cf2beebd053b7877882adf",
    "GLOSSARY.md": "dc6533b051bbaa982487c2f3016a0bf32974e31f8bd3f9c4b585831a1e19dc1c",
    "SECURITY_REQUIREMENTS.md": "8b87a5504041e9d4a89e3b68fa5124b36c408a7e6e6f98209c2e7b0e3dc7724d",
    "SYSTEM_PRINCIPLES.md": "0bfe2e1aaaf4f8333f87e5d9fb9216439f5beF6685860a488b8eb5f810e352cc",
    "HANDOFFS/STAGE_2_ARCHITECTURE.md": "9e9fe9d8a6a76e48ec278a0f3424dcf0c34f188cebd5d132924ad86465622f88",
}
# The baseline is the Stage 1 digest recorded before implementation, not a new digest blessing new requirements.


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    checks = {"stage1": {name: {"sha256": sha(SYSTEM / name), "matches_baseline": sha(SYSTEM / name) == expected.lower()}
                         for name, expected in EXPECTED.items()}}
    source = json.loads((HERE / "independent-results.json").read_text())
    checks["audited_sources_unchanged"] = all(sha(SYSTEM / name) == fingerprint for name, fingerprint in source["source_hashes"].items())
    paths = list((SYSTEM / "runtime" / "uaaeos").glob("*.py"))
    imports, parsed = set(), []
    for file in paths:
        tree = ast.parse(file.read_text(encoding="utf-8"))
        parsed.append(file.name)
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                imports.update(part.name.split(".")[0] for part in node.names)
            elif isinstance(node, ast.ImportFrom) and not node.level and node.module:
                imports.add(node.module.split(".")[0])
    checks["runtime_syntax"] = {"parsed": parsed, "non_stdlib_imports": sorted(imports - sys.stdlib_module_names)}
    broken, links = [], 0
    for file in SYSTEM.rglob("*.md"):
        content = file.read_text(encoding="utf-8-sig")
        for link in re.findall(r"\]\(([^)]+)\)", content):
            target = link.strip("<>").split("#")[0]
            if not target or "://" in target or target.startswith("mailto:"):
                continue
            if ":" in target and re.search(r":\d+$", target):
                target = re.sub(r":\d+$", "", target)
            links += 1
            if not (file.parent / target).exists():
                broken.append({"file": str(file.relative_to(SYSTEM)), "target": target})
    checks["local_links"] = {"checked": links, "broken": broken}
    requirements_text = (SYSTEM / "REQUIREMENTS_TRACEABILITY.md").read_text()
    baseline_ids = re.findall(r"^\| ([A-Z]\d\d) \|", requirements_text, re.M)
    baseline_priorities = {key: priority.strip() for key, priority in re.findall(
        r"^\| ([A-Z]\d\d) \| [^|]+ \| ([^|]+) \|", requirements_text, re.M)}
    matrix = HERE / "REQUIREMENTS_COMPLIANCE.md"
    if matrix.exists():
        rows = re.findall(r"^\| ([A-Z]\d\d) \| ([^|]+) \| ([^|]+) \|", matrix.read_text(encoding="utf-8"), re.M)
        mapped = [r[0] for r in rows]
        checks["compliance_matrix"] = dict(requirements=len(baseline_ids), rows=len(rows),
            exact_coverage=set(baseline_ids) == set(mapped) and len(mapped) == len(set(mapped)),
            original_priorities_preserved=all(baseline_priorities.get(key) == priority.strip() for key, priority, _ in rows),
            mandatory_statuses={status: sum(priority.strip() == "Mandatory" and state.strip() == status for _, priority, state in rows)
                for status in ("PASS", "FAIL", "BLOCKED", "NOT TESTED")})
    state = Path(os.environ["LOCALAPPDATA"]) / "UAAEOS" / "state.sqlite"
    if state.exists():
        before = sha(state)
        db = sqlite3.connect(state.as_uri() + "?mode=ro", uri=True)
        try:
            checks["operational_store_read_only"] = {"schema": [row[0] for row in db.execute("SELECT version FROM schema_meta")],
                "counts": {table: db.execute("SELECT count(*) FROM " + table).fetchone()[0]
                    for table in ("projects", "records", "tasks", "jobs", "evidence")}, "capabilities": [], "skills": []}
            inventory = checks["operational_store_read_only"]
            for kind, payload in db.execute("SELECT r.kind,v.payload FROM records r JOIN record_revisions v ON r.id=v.id AND r.current_revision=v.revision WHERE r.kind IN ('capability','skill')"):
                record = json.loads(payload)
                if kind == "capability":
                    obs = record["observation"]
                    inventory["capabilities"].append({key: obs.get(key) for key in ("exact_id", "scope", "efforts", "observed_at", "advertised", "configured", "exercised", "price", "context_limit")})
                else:
                    candidate = record["candidate"]
                    skill = Path(candidate["path"])
                    inventory["skills"].append({key: candidate.get(key) for key in ("name", "version", "status", "validation_ref", "rollback_ref")})
                    inventory["skills"][-1].update(path_exists=skill.is_file(), source_hash_matches=skill.is_file() and sha(skill) == candidate["sha256"])
        finally:
            db.close()
        checks["operational_store_read_only"]["unchanged_during_read"] = before == sha(state)
    (HERE / "package-checks.json").write_text(json.dumps(checks, indent=2), encoding="utf-8")
    print(json.dumps(checks, indent=2))
    valid = (not broken and checks["audited_sources_unchanged"] and
             not checks["runtime_syntax"]["non_stdlib_imports"] and
             all(row["matches_baseline"] for row in checks["stage1"].values()) and
             checks.get("compliance_matrix", {}).get("exact_coverage") and
             checks.get("compliance_matrix", {}).get("original_priorities_preserved"))
    return 0 if valid else 1


if __name__ == "__main__":
    sys.exit(main())
