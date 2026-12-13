"""Trusted launch shim. It can start the command only after containment."""
import json
import subprocess
import sys


def main():
    if len(sys.argv) != 2 or not sys.argv[1].startswith("Local\\UAAEOS-"):
        return 125
    from platform_windows import current_process_is_contained

    line = sys.stdin.buffer.readline(65537)
    if not line or len(line) > 65536 or not current_process_is_contained(sys.argv[1]):
        return 125
    spec = json.loads(line)
    try:
        return subprocess.run(spec["argv"], cwd=spec["cwd"], stdin=subprocess.DEVNULL,
                              shell=False, check=False).returncode
    except OSError:
        print("The selected executable could not start.", file=sys.stderr)
        return 126


if __name__ == "__main__":
    sys.exit(main())
