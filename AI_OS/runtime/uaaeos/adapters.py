"""Bounded project discovery and profile reuse. Project contents are data."""
import json
import os
from pathlib import Path
import re
import shutil

from .core import Problem, digest, hash_file, utc
from .policy import contained


MARKERS = ("package.json", "pyproject.toml", "Cargo.toml", "go.mod", ".git", "AGENTS.md", "build.gradle")
DOCUMENTS = {"README.md", "ARCHITECTURE.md", "PROJECT_AUDIT.md", "KNOWN_ISSUES.md",
             "AGENTS.md", "AGENTS.override.md", "package.json", "pyproject.toml",
             "Cargo.toml", "go.mod", "build.gradle", "requirements.txt"}
IGNORED = {".git", "node_modules", ".gradle", "build", "dist", "output", "data", ".venv",
           "venv", "__pycache__", "stage6", "stage5_1", "audit", "remediation", "reference",
           "assets", "images", "models", "textures", "Downloads", ".codex"}


def project_root(store, start):
    start = Path(start).resolve(strict=True)
    if start.is_file():
        start = start.parent
    registered = [Path(row[0]) for row in store.db.execute("SELECT root FROM projects")
                  if start.is_relative_to(Path(row[0]))]
    if registered:
        return max(registered, key=lambda path: len(path.parts))
    for path in (start, *start.parents):
        if not store.root.is_relative_to(path) and any((path / marker).exists() for marker in MARKERS):
            return path
    return start


def inventory(root):
    files, truncated = {}, False
    for directory, dirs, names in os.walk(root, followlinks=False):
        here = Path(directory)
        depth = len(here.relative_to(root).parts)
        dirs[:] = sorted(name for name in dirs if name not in IGNORED
                         and not (here / name).is_symlink() and not (here / name).is_junction()) if depth < 2 else []
        for name in sorted(names):
            path = here / name
            if path.is_symlink() or not path.is_file():
                continue
            if len(files) >= 2000:
                truncated = True
                break
            stat = path.stat()
            files[path.relative_to(root).as_posix()] = [stat.st_size, stat.st_mtime_ns]
        if truncated:
            break
    return files, truncated


def discover_profile(store, project, start):
    root = store.project(project)
    entries, truncated = inventory(root)
    paths = sorted(name for name in entries if Path(name).name in DOCUMENTS)
    # Governing ancestors may sit outside the registered project.
    instructions = []
    for parent in reversed((root, *root.parents)):
        for name in ("AGENTS.override.md", "AGENTS.md"):
            path = parent / name
            if path.is_file():
                instructions.append({"path": str(path), "sha256": hash_file(path)})
                break
    home = Path.home() / ".codex"
    for name in ("AGENTS.override.md", "AGENTS.md"):
        path = home / name
        if path.is_file():
            instructions.insert(0, {"path": str(path), "sha256": hash_file(path)})
            break
    hashes = {name: hash_file(contained(root, name)) for name in paths}
    key = digest({"inventory": entries, "instructions": instructions, "documents": hashes,
                  "tools": {name: shutil.which(name) for name in ("python", "node", "npm", "git", "codex", "blender")}})
    record_id = "project-profile-" + project
    try:
        old = store.get(project, record_id, raw=True)
    except Problem as error:
        if error.code != "unknown_record":
            raise
        old = None
    if old and old["profile"]["fingerprint"] == key:
        return dict(old["profile"], cache_hit=True, profile_revision=old["revision"])

    snippets, remaining = {}, 12000
    for name in paths:
        path = contained(root, name)
        if path.stat().st_size > 256 * 1024:
            continue
        text = path.read_text(encoding="utf-8-sig", errors="replace")
        if remaining > 0:
            snippets[name] = text[:min(1500, remaining)]
            remaining -= len(snippets[name])
    types, commands, dependencies = [], [], {}
    if "package.json" in hashes:
        try:
            package = json.loads((root / "package.json").read_text(encoding="utf-8-sig"))
        except ValueError as error:
            raise Problem("project_manifest", "The package manifest is invalid JSON.") from error
        types.append("node")
        dependencies = {**package.get("dependencies", {}), **package.get("devDependencies", {})}
        commands = [["npm", "run", name] for name in sorted(package.get("scripts", {}))
                    if re.search(r"test|lint|check|build|verify", name)]
    if "pyproject.toml" in hashes or any(name.endswith(".py") for name in entries):
        types.append("python")
    for marker, kind in (("Cargo.toml", "rust"), ("go.mod", "go"), ("build.gradle", "android")):
        if any(Path(name).name == marker for name in hashes):
            types.append(kind)
    if any(name.endswith(".blend") for name in entries):
        types.append("blender")
    if not types:
        types.append("generic")
    profile = {"root": str(root), "types": types, "fingerprint": key, "instructions": instructions,
               "documents": hashes, "snippets": snippets, "dependencies": dependencies,
               "verification_candidates": commands, "inventory_truncated": truncated,
               "inventory_count": len(entries), "observed_at": utc(),
               "tools_on_path": {name: shutil.which(name) for name in ("python", "node", "npm", "git", "codex", "blender")},
               "limitations": ["Discovery reads at most two directory levels and 2000 ordinary files.",
                               "Documentation excerpts are observations for host review."]}
    record = store.put(project, {"id": record_id, "kind": "project_profile", "state": "assumption",
                                "author": "project adapter", "sources": [str(root)], "profile": profile,
                                "dependencies": hashes}, old["revision"] if old else 0)
    return dict(profile, cache_hit=False, profile_revision=record["revision"])
