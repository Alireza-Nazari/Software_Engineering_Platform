"""Serve the teaching app on 127.0.0.1:5055 for curl; set PAUSED=1 to start paused.

Flask's development server is for local experiments only.
"""

import os

from operations_demo import Build, Operations, create_app

state = Operations(Build("2026.11.12.1", "a1b2c3d"), maintenance=os.environ.get("PAUSED") == "1")
create_app(state).run(host="127.0.0.1", port=5055)
