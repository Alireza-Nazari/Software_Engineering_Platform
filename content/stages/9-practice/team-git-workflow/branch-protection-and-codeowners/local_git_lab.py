"""Show what Git stores locally; this does not emulate GitHub protection."""

import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory


def main() -> None:
    # Keep the disposable repository beside this example, then remove it on exit.
    with TemporaryDirectory(prefix="git-policy-lab-", dir=Path(__file__).parent) as name:
        repo = Path(name).resolve()
        env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
        env.update({"GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull})

        def git(*args: str) -> str:
            return subprocess.run(
                ["git", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", *args],
                cwd=repo, env=env, check=True, capture_output=True, text=True,
            ).stdout.strip()

        git("init", "--quiet", "--initial-branch=main", "--template=")
        git("config", "user.name", "Lesson Author")
        git("config", "user.email", "lesson@example.invalid")
        (repo / ".github").mkdir()
        (repo / "payments").mkdir()
        (repo / ".github/CODEOWNERS").write_text(
            "* @harbor/maintainers\n"
            "/payments/ @harbor/payments\n"
            "/.github/ @harbor/platform\n", encoding="utf-8",
        )
        (repo / "payments/refund.py").write_text("LIMIT = 10\n", encoding="utf-8")
        git("add", ".")
        git("commit", "--quiet", "-m", "Add initial ownership map")
        git("switch", "--quiet", "-c", "refund-fix")
        (repo / "payments/refund.py").write_text("LIMIT = 20\n", encoding="utf-8")
        git("add", "payments/refund.py")
        git("commit", "--quiet", "-m", "Increase refund limit")

        print("Changed paths:")
        print(git("diff", "--name-only", "main...HEAD"))
        print("Ownership map on main:")
        print(git("show", "main:.github/CODEOWNERS"))
        git("switch", "--quiet", "main")
        git("commit", "--quiet", "--allow-empty", "-m", "Local direct commit")
        print("Local direct commit:", git("log", "-1", "--format=%s"))
        print("Remote count:", len(git("remote").splitlines()))


if __name__ == "__main__":
    main()
