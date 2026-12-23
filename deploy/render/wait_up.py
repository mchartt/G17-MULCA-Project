"""Wait until a local server answers: python wait_up.py URL PID.

Exits 0 at its first answer, 1 if process PID ends or 180 seconds pass.
One process for the whole wait: Render's free plan gives a tenth of a CPU,
and starting Python again for every check slows the server it waits for.
Used by start.sh; standard library only.
"""

import os
import sys
import time
import urllib.error
import urllib.request

TIMEOUT = 180.0
PAUSE = 0.5


def wait_up(url: str, pid: int, timeout: float = TIMEOUT) -> bool:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            os.kill(pid, 0)
        except ProcessLookupError:
            return False
        try:
            urllib.request.urlopen(url, timeout=2).close()
            return True
        except urllib.error.HTTPError as err:
            err.close()
        except OSError:
            pass
        time.sleep(PAUSE)
    return False


if __name__ == "__main__":
    sys.exit(0 if wait_up(sys.argv[1], int(sys.argv[2])) else 1)
