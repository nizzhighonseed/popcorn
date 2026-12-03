"""Docker execution worker.

This process is the only place untrusted code is executed. It consumes jobs
from Redis and runs submissions inside locked-down, throwaway Docker
containers with no network access.
"""
