"""Serial, in-memory model of a report worker; not a durable queue."""

from dataclasses import dataclass
from typing import Literal

from reportlab_demo import render_pdf


@dataclass
class Job:
    id: str
    owner: str
    amounts: tuple[int, ...]
    state: Literal["queued", "running", "succeeded", "failed"] = "queued"
    artifact: str | None = None
    attempts: int = 0


def work(job: Job, files: dict[str, bytes], fail_upload: bool = False) -> str:
    if job.state == "succeeded":
        return "already ready"
    if job.state != "queued":
        raise ValueError("job is not queued")
    job.state = "running"
    job.attempts += 1
    try:
        pdf = render_pdf(job.amounts)
        if fail_upload:
            raise OSError("simulated storage outage")
        key = f"reports/{job.owner}/{job.id}.pdf"
        files[key] = pdf  # Models a completed private upload.
    except OSError:
        job.state = "queued" if job.attempts < 2 else "failed"
        return "retry scheduled" if job.state == "queued" else "failed"
    except Exception:
        job.state = "failed"
        raise
    job.artifact = key
    job.state = "succeeded"
    return "ready"


def download(job: Job, user: str, files: dict[str, bytes]) -> tuple[int, bytes]:
    if user != job.owner:
        return 404, b""
    if job.state != "succeeded":
        return 409, b""
    if job.artifact is None or job.artifact not in files:
        return 503, b""
    return 200, files[job.artifact]


if __name__ == "__main__":
    job = Job("r-17", "ada", (1250, 875))
    files: dict[str, bytes] = {}
    print("accepted:", 202, job.state)
    print("first attempt:", work(job, files, fail_upload=True))
    print("download before ready:", download(job, "ada", files)[0])
    print("second attempt:", work(job, files))
    print("duplicate delivery:", work(job, files))
    status, body = download(job, "ada", files)
    print("owner download:", status, body.startswith(b"%PDF-"))
    print("other user:", download(job, "bob", files)[0])
    print("stored files:", len(files))
