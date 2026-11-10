# SE Academy — offline edition

This folder is the complete academy: every page, the search index, the Python runtime
(Pyodide) and the SQL runtime (sql.js). Nothing is downloaded from the internet while you use
it, and your progress never leaves your computer.

## Start it

You need **one** of: Python 3.8 or newer (recommended), or Node.js 18 or newer. On Windows,
PowerShell alone is enough.

| System | Do this |
|---|---|
| macOS / Linux | Open a terminal in this folder and run `./start.sh` (or `python3 start.py`) |
| Windows | Right-click `start.ps1` and choose **Run with PowerShell**, or run `powershell -ExecutionPolicy Bypass -File .\start.ps1` |
| Any system with Python | `python3 start.py` (Windows: `py start.py`) |

The launcher starts a small web server on your own computer, at
**http://localhost:47321/**, and opens your browser. Keep the terminal window open while you
study; press **Ctrl+C** to stop.

Options (all launchers): `--port 8080` (PowerShell: `-Port 8080`) picks a port,
`--no-browser` (PowerShell: `-NoBrowser`) skips opening the browser.

On macOS, if `./start.sh` says "permission denied", run `chmod +x start.sh` once or use
`sh start.sh`.

## Why a server, and not double-clicking index.html?

Browsers block service workers, WebAssembly loading and IndexedDB on `file://` pages. The
launcher serves the same files from `http://localhost`, which browsers treat as a secure,
private origin.

## Your data

- Progress, notes, flashcards and settings are stored by your browser for the address
  `http://localhost:47321`. **Use the same port every time** to keep them. If 47321 is busy,
  the launcher uses the next free port and tells you; data saved under another port stays there.
- Back up from **Settings → Backup** (a JSON file) before deleting browser data or moving to
  another computer, and restore it there.
- After the first start the academy also works with the launcher stopped for pages you have
  open, but keep the launcher running for normal use.

## Updating

Unzip the new version over this folder (or next to it) and start it the same way, on the
same port. The academy shows **Update available**; reload and your progress is kept.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "needs Python 3.8+ or Node.js 18+" | Install Python from python.org, or use `start.ps1` on Windows |
| Port already in use | `./start.sh --port 8090` |
| Python cells say the runtime is unavailable | Open **Settings → Offline** and download the Python runtime, or reload once |
| Blank page after an update | Reload with the browser's normal reload button; the service worker finishes updating |
| PowerShell refuses to run the script | `powershell -ExecutionPolicy Bypass -File .\start.ps1` |

Sizes of this build are listed in `site/offline-manifest.json` (per package: application,
runtimes, each stage).
