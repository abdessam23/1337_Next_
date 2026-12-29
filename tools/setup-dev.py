"""Create missing local Compose configuration; preserve existing values and data."""

import secrets
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def ensure_env(path, defaults):
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    existing = dict(
        line.split("=", 1)
        for line in text.splitlines()
        if "=" in line and not line.lstrip().startswith("#")
    )
    missing = {key: value for key, value in defaults.items() if key not in existing}
    if missing:
        with path.open("a", encoding="utf-8", newline="\n") as output:
            if text and not text.endswith("\n"):
                output.write("\n")
            for key, value in missing.items():
                output.write(f"{key}={value}\n")
    return {**defaults, **existing}


def main():
    for name in ("conf", "secrets"):
        (ROOT / name).mkdir(exist_ok=True)
    backend = ensure_env(
        ROOT / "conf/.env.backend",
        {
            "DJANGO_DEBUG": "1",
            "DJANGO_SECRET_KEY": secrets.token_urlsafe(48),
            "DJANGO_ALLOWED_HOSTS": "localhost,127.0.0.1,backend",
            "DB_NAME": "transcendence",
            "DB_USER": "transcendence",
            "DB_HOST": "database",
            "DB_PORT": "3306",
        },
    )
    ensure_env(
        ROOT / "conf/.env.db",
        {
            "MYSQL_DATABASE": backend["DB_NAME"],
            "MYSQL_USER": backend["DB_USER"],
        },
    )
    ensure_env(ROOT / "conf/.env.front", {"API_PROXY_TARGET": "http://backend:8000"})
    for name in ("root_password.txt", "user_password.txt"):
        path = ROOT / "secrets" / name
        if not path.exists():
            path.write_text(secrets.token_urlsafe(32) + "\n", encoding="utf-8")
            path.chmod(0o600)
    print(
        "Local development configuration is ready. Existing values and database files were preserved."
    )


if __name__ == "__main__":
    main()
