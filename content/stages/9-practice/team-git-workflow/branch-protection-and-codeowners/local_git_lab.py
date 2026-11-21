"""Run an offline Git ref-update gate; this does not emulate GitHub reviews."""

import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory


def main() -> None:
    # Keep both disposable repositories beside this example, then remove them on exit.
    with TemporaryDirectory(prefix="git-policy-lab-", dir=Path(__file__).parent) as name:
        root = Path(name).resolve()
        repo = root / "work"
        repo.mkdir()
        env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
        env.update({
            "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": os.devnull,
            "LC_ALL": "C", "LANG": "C",
        })

        def run_git(*args: str, check: bool = True) -> subprocess.CompletedProcess[str]:
            return subprocess.run(
                ["git", "-c", "commit.gpgsign=false", *args],
                cwd=repo, env=env, check=check,
                stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
            )

        def git(*args: str) -> str:
            return run_git(*args).stdout.strip()

        print(git("--version"))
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

        # Seed main before installing the gate. The remote is a local bare repository.
        git("init", "--bare", "--quiet", "--initial-branch=main", "--template=", "../remote.git")
        git("remote", "add", "origin", "../remote.git")
        git("push", "--quiet", "origin", "main")
        initial_main = git("--git-dir=../remote.git", "rev-parse", "refs/heads/main")
        hook = root / "remote.git/hooks/pre-receive"
        hook.parent.mkdir(exist_ok=True)
        hook.write_text(
            '#!/bin/sh\n'
            'while read -r old_oid new_oid ref; do\n'
            '    if [ "$ref" = "refs/heads/main" ]; then\n'
            '        echo "policy: direct updates to refs/heads/main are blocked; use a reviewed PR." >&2\n'
            '        exit 1\n'
            '    fi\n'
            'done\n'
            'exit 0\n', encoding="utf-8",
        )
        hook.chmod(0o755)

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

        for branch in ("refund-fix", "main"):
            print(f"$ git push --no-progress origin {branch}")
            result = run_git("push", "--no-progress", "origin", branch, check=False)
            print("\n".join(line.rstrip() for line in result.stdout.splitlines()))
            print("Exit status:", result.returncode)
            if branch == "refund-fix":
                assert result.returncode == 0, result.stdout
                assert git("--git-dir=../remote.git", "rev-parse", "refs/heads/refund-fix") == git(
                    "rev-parse", "refund-fix",
                )
            else:
                assert result.returncode != 0, "The gate unexpectedly accepted main."
                assert "remote: policy: direct updates to refs/heads/main are blocked" in result.stdout
                assert "pre-receive hook declined" in result.stdout

        unchanged = git("--git-dir=../remote.git", "rev-parse", "refs/heads/main") == initial_main
        assert unchanged, "Rejected push moved remote main."
        print("Remote main unchanged:", unchanged)


if __name__ == "__main__":
    main()
