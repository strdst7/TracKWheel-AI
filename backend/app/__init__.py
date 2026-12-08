"""TrackWise AI backend.

The AI package lives at ``../ai`` in the repo. Docker puts it on PYTHONPATH; for
a plain ``uvicorn app.main:app`` from ``backend/`` we add it here so that there is
exactly one command to run either way.
"""

from __future__ import annotations

import os
import sys

try:  # pragma: no cover - trivial path shim
    import trackwise_ai  # noqa: F401
except ModuleNotFoundError:  # pragma: no cover
    _here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    for _candidate in (os.path.join(_here, "ai"), os.path.join(os.path.dirname(_here), "ai")):
        if os.path.isdir(os.path.join(_candidate, "trackwise_ai")):
            sys.path.insert(0, _candidate)
            break
