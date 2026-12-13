from datetime import datetime, timezone
import os
from pathlib import Path
import re

from .core import Problem

SECRET_FIELDS = {
    "password", "passwd", "passphrase", "secret", "token", "apikey", "authorization",
    "proxyauthorization", "credential", "credentials", "accesstoken", "refreshtoken",
    "idtoken", "authtoken", "sessiontoken", "clientsecret", "privatekey", "secretkey",
    "accesskeyid", "secretaccesskey", "xapikey", "cookie", "setcookie",
}
SECRET_TEXT = re.compile(
    r'(?i)(\bbearer\s+)([^\s,;"\x27]+)|'
    r'(?<![\w-])(["\x27]?([a-z][a-z0-9_-]*)["\x27]?[ \t]*[:=][ \t]*)'
    r'''("(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|\[REDACTED\]|[^\r\n,;}\]]+)'''
)
PRIVATE_KEY = re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----.*?"
                         r"(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|\Z)", re.S)


def secret_field(name):
    return re.sub(r"[^a-z0-9]", "", name.casefold()) in SECRET_FIELDS


def redact_match(match):
    if match[1]:
        return match[1] + "[REDACTED]"
    if not secret_field(match[4]):
        # Still scan the value for bearer credentials or embedded assignments.
        return match[3] + SECRET_TEXT.sub(redact_match, match[5])
    quote = match[5][0] if match[5][0] in "\"'" else ""
    return match[3] + quote + "[REDACTED]" + quote


def redact(value, canaries=()):
    if isinstance(value, dict):
        return {
            key: "[REDACTED]" if secret_field(key) else redact(item, canaries)
            for key, item in value.items()
            if not any(canary and canary in key for canary in canaries)
        }
    if isinstance(value, list):
        return [redact(item, canaries) for item in value]
    if isinstance(value, str):
        for canary in canaries:
            if canary:
                value = value.replace(canary, "[REDACTED]")
        return SECRET_TEXT.sub(redact_match, PRIVATE_KEY.sub("[REDACTED]", value))
    return value


def contained(root, target):
    root = Path(root).resolve(strict=True)
    target = Path(target)
    if ".." in target.parts:
        raise Problem("path_escape", "Traversal is outside the declared write scope.", 3)
    path = (root / target).resolve()
    if not path.is_relative_to(root):
        raise Problem("path_escape", "The resolved path is outside the declared scope.", 3)
    return path


def state_root(path):
    raw = os.fspath(path)
    if raw.startswith(("\\\\", "//")):
        raise Problem("state_location", "Use a local state directory.", 3)
    root = Path(path).resolve()
    if str(root).startswith(("\\\\", "//")) or any(part.casefold().startswith("onedrive") for part in root.parts):
        raise Problem("state_location", "Use a local state directory outside OneDrive.", 3)
    return root


def authorize(action, grant, host_allowed, now=None):
    """Evaluate a host-supplied grant. The caller authenticates its source."""
    if (host_allowed is not True or not isinstance(grant, dict)
            or grant.get("revoked", False) is not False
            or not isinstance(grant.get("source"), str) or not grant["source"].strip()):
        return False
    if grant.get("expires_at") is not None:
        try:
            if datetime.fromisoformat(grant["expires_at"]) <= (now or datetime.now(timezone.utc)):
                return False
        except (TypeError, ValueError):
            return False
    fields = ("operation", "project_id", "account", "target", "egress")
    return all(field in action and field in grant and type(action[field]) is type(grant[field])
               and action[field] == grant[field] for field in fields)
