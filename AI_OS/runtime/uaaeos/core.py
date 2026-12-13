import hashlib
import json
from pathlib import Path
import platform
import shutil
import sqlite3
import subprocess
from datetime import datetime, timezone
from uuid import uuid4


class Problem(Exception):
    def __init__(self, code, message, exit_code=2):
        super().__init__(message)
        self.code, self.exit_code = code, exit_code


def utc():
    return datetime.now(timezone.utc).isoformat()


def identifier():
    return str(uuid4())


def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, allow_nan=False)


def hash_file(path):
    with Path(path).open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def digest(value):
    return hashlib.sha256(encode(value).encode("utf-8")).hexdigest()


def inspect_root(root):
    root = Path(root).resolve(strict=True)
    if not root.is_dir():
        raise Problem("invalid_root", "The project root must be a directory.")
    candidates = {
        "AGENTS.md", "README.md", "pyproject.toml", "package.json", "Cargo.toml",
        "go.mod", "Makefile", "build.gradle", "build.gradle.kts",
    }
    files = {
        name: hash_file(root / name) for name in sorted(candidates)
        if (root / name).is_file() and (root / name).resolve().is_relative_to(root)
    }
    scripts = {}
    if "package.json" in files:
        try:
            scripts = json.loads((root / "package.json").read_text(encoding="utf-8-sig")).get("scripts", {})
            scripts = sorted(scripts) if isinstance(scripts, dict) else []
        except (ValueError, AttributeError):
            scripts = []
    tools = {name: bool(shutil.which(name)) for name in ("git", "node", "npm", "codex")}
    repo = None
    if tools["git"]:
        try:
            result = subprocess.run(
                ["git", "--no-optional-locks", "rev-parse", "--show-toplevel"],
                cwd=root, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=5,
            )
            if result.returncode == 0:
                repo = result.stdout.strip()
        except (OSError, subprocess.TimeoutExpired):
            pass
    return {
        "root": str(root), "git_root": repo, "files": files,
        "observed_package_scripts": scripts, "tools_on_path": tools,
        "runtime": {"os": platform.system(), "python": platform.python_version(), "sqlite": sqlite3.sqlite_version},
        "host_policy": None, "fingerprint": digest(files),
    }
