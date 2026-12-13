"""Relocate a disposable installation, then exercise interrupted staging and rollback."""
import ast
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

SYSTEM = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(SYSTEM / "runtime"))
sys.path.insert(0, str(SYSTEM / "tests"))

from test_execution import approve_fixture, setup_task
from test_stage5 import proof
from uaaeos.context import save_task
from uaaeos.coordination import save_skill
from uaaeos.core import encode, hash_file, inspect_root
from uaaeos.execution import run_local, validate_execution_approval
from uaaeos.memory import Store, validate_proof_links
from uaaeos.core import Problem
from uaaeos.verification import review_evidence, record_evidence


def inventory(root):
    return {p.relative_to(root).as_posix(): hash_file(p) for p in sorted(root.rglob("*")) if p.is_file()}


def verify_dependencies(runtime):
    imports = set()
    for path in runtime.rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_bytes())):
            if isinstance(node, ast.Import):
                imports.update(alias.name.split(".")[0] for alias in node.names)
            elif isinstance(node, ast.ImportFrom) and node.level == 0 and node.module:
                imports.add(node.module.split(".")[0])
    assert imports - sys.stdlib_module_names == {"platform_windows"}
    assert (runtime / "uaaeos/platform_windows.py").is_file()
    return sorted(imports)


def seed(workspace):
    base = workspace / "original"
    base.mkdir()
    shutil.copytree(SYSTEM / "runtime" / "uaaeos", base / "runtime" / "uaaeos",
                    ignore=shutil.ignore_patterns("__pycache__"))
    with Store(base / "state", initialize=True) as store:
        root = base / "project"
        project, _ = setup_task(store, root)
        (root / "AGENTS.md").write_text("Disposable migration fixture")
        refs = []
        for version in ("skill", "rollback"):
            package = root / version
            package.mkdir()
            (package / "SKILL.md").write_text("# Reviewed fixture\n")
            (package / "smoke.py").write_text("from pathlib import Path\n"
                                               "assert Path(__file__).with_name('SKILL.md').read_text().startswith('# Reviewed')\n")
            task = save_task(store, project, dict(objective=version, owner="fixture owner", next_action="verify",
                             instruction_paths=["AGENTS.md"], acceptance={"A": {"criterion": "Package executes"}}))
            spec = dict(adapter="local", target=version, trusted_local=True, authorization_ref=version,
                        argv=[sys.executable, f"{version}/smoke.py"], inputs=[f"{version}/smoke.py", f"{version}/SKILL.md"])
            job, _ = run_local(store, project, task["id"], approve_fixture(store, project, task["id"], spec))
            assert job["exit_code"] == 0
            evidence = record_evidence(store, project, task["id"], proof("runtime_works", job_id=job["id"]))
            review_evidence(store, project, task["id"], evidence["id"], "fixture reviewer", "Ran package smoke test", "PASS")
            refs.append(evidence["id"])
        item = store.put(project, dict(kind="discovery", state="verified_fact", author="fixture",
                                      sources=["rehearsal"], evidence_ids=[refs[-1]]))
        entry = root / "skill" / "SKILL.md"
        candidate = dict(name="rehearsal-skill", version="1", path=str(entry), sha256=hash_file(entry),
                         execution_trust="first_party", owner="fixture", source="reviewed source",
                         compatibility="Windows", dependencies=[], permissions=[], maintenance_observed_at="fixture",
                         intended_use="migration validation", license_review="first party", security_review="reviewed",
                         approval_ref="fixture", installation_scope="disposable", validation_project_id=project,
                         validation_ref=refs[0], rollback_ref=refs[1], rollback_path=str(root / "rollback" / "SKILL.md"))
        revision = 0
        for status in ("listed", "inspected", "approved-for-scoped-install", "staged", "tested", "operational"):
            saved = save_skill(store, dict(candidate, status=status), revision)
            candidate, revision = dict(saved["candidate"], id=saved["id"]), saved["revision"]
        backup = store.backup()
        assert store.get(None, saved["id"])["candidate"]["status"] == "operational"
    manifest = dict(project=project, fact=item["id"], skill=saved["id"], task=task["id"],
                    snapshot=backup.relative_to(base).as_posix(), backup_sha256=hash_file(backup),
                    files={name: inventory(base / name) for name in ("runtime", "project")}, approval=spec)
    (workspace / "fixture.json").write_text(encode(manifest), encoding="utf-8")
    (workspace / "current.json").write_text(encode({"root": "original"}), encoding="utf-8")
    return manifest


def stage(workspace, name, interrupt=False):
    manifest = json.loads((workspace / "fixture.json").read_text(encoding="utf-8"))
    source, destination = workspace / "original", workspace / name
    destination.mkdir(exist_ok=False)
    for folder, files in manifest["files"].items():
        assert inventory(source / folder) == files
        shutil.copytree(source / folder, destination / folder)
        assert inventory(destination / folder) == files
    imports = verify_dependencies(destination / "runtime")
    snapshot = source / manifest["snapshot"]
    assert hash_file(snapshot) == manifest["backup_sha256"]
    with Store(source / "state") as original:
        original.recover_candidate(snapshot, destination / "state")
    if interrupt:
        os._exit(27)  # Separate disposable child, before path rebind or pointer publication.
    project = manifest["project"]
    new_root = destination / "project"
    with Store(destination / "state") as migrated:
        with migrated.transaction():
            profile = inspect_root(new_root)
            moved = migrated.db.execute("UPDATE projects SET root=?,profile=? WHERE id=?",
                                       (os.path.normcase(profile["root"]), encode(profile), project))
            assert moved.rowcount == 1
            for row in migrated.db.execute("SELECT id,revision,payload FROM record_revisions").fetchall():
                record = json.loads(row["payload"])
                if record["kind"] == "skill":
                    candidate = record["candidate"]
                    for key in ("path", "rollback_path"):
                        if key in candidate:
                            relative = Path(candidate[key]).relative_to(source / "project")
                            candidate[key] = str(new_root / relative)
                    migrated.db.execute("UPDATE record_revisions SET payload=? WHERE id=? AND revision=?",
                                        (encode(record), row["id"], row["revision"]))
            migrated.event("rehearsal_path_rebind", {"source_slot": "original", "target_slot": name}, project)
        assert migrated.db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert not migrated.db.execute("PRAGMA foreign_key_check").fetchone()
        validate_proof_links(migrated.db)
        assert migrated.get(project, manifest["fact"])["fresh"]
        assert migrated.get(None, manifest["skill"])["candidate"]["status"] == "operational"
        try:
            validate_execution_approval(migrated, project, manifest["task"], manifest["approval"])
        except Problem as error:
            assert "revoked" in str(error)
        else:
            raise AssertionError("Restoration replayed an old approval")
    settings = {"project": project, "runtime": "runtime", "state": "state", "project_root": "project"}
    (destination / "config.json").write_text(encode(settings), encoding="utf-8")
    readback = json.loads((destination / "config.json").read_text())
    run = subprocess.run([sys.executable, "-B", "-m", "uaaeos", "memory", "query",
        "--state-dir", str(destination / readback["state"]), "--project-id", readback["project"]],
        cwd=destination / readback["runtime"], capture_output=True, text=True, timeout=15, check=True,
        env={k: v for k, v in os.environ.items() if k.upper() != "PYTHONPATH"})
    assert json.loads(run.stdout)["data"][0]["fresh"]
    return {"files": sum(map(len, manifest["files"].values())), "imports": imports, "approval_revoked": True,
            "fact_current": True, "skill_operational": True, "sqlite_integrity": "ok", "cli_exit": run.returncode}


def switch(workspace, slot):
    temporary = workspace / "current.next"
    temporary.write_text(encode({"root": slot}), encoding="utf-8")
    os.replace(temporary, workspace / "current.json")


def main():
    with TemporaryDirectory(prefix="uaaeos-stage51-") as directory:
        workspace = Path(directory)
        manifest = seed(workspace)
        source_files = inventory(workspace / "original")
        branch = subprocess.run([sys.executable, "-B", __file__, "--interrupt", str(workspace)],
                                capture_output=True, text=True, timeout=30)
        assert branch.returncode == 27, branch.stderr
        assert json.loads((workspace / "current.json").read_text()) == {"root": "original"}
        assert not (workspace / "interrupted/config.json").exists()
        migrated = stage(workspace, "relocated")
        switch(workspace, "relocated")
        changed = workspace / "relocated/project/skill/smoke.py"
        changed.write_text("raise RuntimeError('simulated bad update')\n")
        with Store(workspace / "relocated/state") as failed:
            assert failed.get(None, manifest["skill"])["candidate"]["status"] == "degraded"
        restored = stage(workspace, "rollback-slot")
        switch(workspace, "rollback-slot")
        assert json.loads((workspace / "current.json").read_text()) == {"root": "rollback-slot"}
        assert inventory(workspace / "original") == source_files
        print(json.dumps(dict(interrupted_exit=27, interrupted_pointer="original", migrated=migrated,
                              rollback=restored, source_checksums_preserved=True,
                              backup_sha256=manifest["backup_sha256"]), indent=2))


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--interrupt":
        root = Path(sys.argv[2]).resolve(strict=True)
        assert root.parent == Path(os.getenv("TEMP")).resolve() and root.name.startswith("uaaeos-stage51-")
        stage(root, "interrupted", interrupt=True)
    else:
        main()
