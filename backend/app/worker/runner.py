from __future__ import annotations

import base64
import os
import shutil
import subprocess
import uuid
import time
from typing import Any

from app.config import settings
from app.models import JobRecord, JobStatus

MAX_CAPTURE = 64 * 1024
MAX_SOURCE_BYTES = 200 * 1024
COMPILE_MARKER = "__CM_COMPILE_OK__"

SPECS: dict[str, dict[str, str]] = {
    "C": {
        "image": "gcc:13",
        "filename": "main.c",
        "compile": "gcc /tmp/main.c -O2 -std=c11 -o /tmp/prog",
        "run": "/tmp/prog",
    },
    "CPP": {
        "image": "gcc:13",
        "filename": "main.cpp",
        "compile": "g++ /tmp/main.cpp -O2 -std=c++17 -o /tmp/prog",
        "run": "/tmp/prog",
    },
    "JAVA": {
        "image": "eclipse-temurin:21-jdk-alpine",
        "filename": "Main.java",
        "compile": "javac -d /tmp /tmp/Main.java",
        "run": "java -Xss8m -cp /tmp Main",
    },
    "PYTHON": {
        "image": "python:3.12-slim",
        "filename": "main.py",
        "run": "python3 /tmp/main.py",
    },
    "JAVASCRIPT": {
        "image": "node:20-slim",
        "filename": "main.js",
        "run": "node /tmp/main.js",
    },
    "CSHARP": {
        "image": "mono:6.12",
        "filename": "main.cs",
        "compile": "mcs -out:/tmp/prog.exe /tmp/main.cs",
        "run": "mono /tmp/prog.exe",
    },
}


def docker_available() -> bool:
    if shutil.which("docker") is None:
        return False
    try:
        result = subprocess.run(
            ["docker", "version", "--format", "{{.Server.Version}}"],
            capture_output=True,
            timeout=4,
            check=False,
        )
    except (OSError, subprocess.SubprocessError):
        return False
    return result.returncode == 0


def _base_args(name: str, memory_mb: int) -> list[str]:
    return [
        "docker",
        "run",
        "--rm",
        "-i",
        "--name",
        name,
        "--network",
        "none",
        "--cpus",
        settings.docker_cpu,
        "--memory",
        f"{memory_mb}m",
        "--memory-swap",
        f"{memory_mb}m",
        "--pids-limit",
        settings.docker_pids,
        "--cap-drop",
        "ALL",
        "--security-opt",
        "no-new-privileges",
        "--read-only",
        "--tmpfs",
        "/tmp:rw,exec,nosuid,size=64m",
        "-e",
        "HOME=/tmp",
        "-w",
        "/tmp",
    ]


def _script(spec: dict[str, str]) -> str:
    decode = (
        f"printf '%s' \"$CM_SOURCE_B64\" | base64 -d > /tmp/{spec['filename']}"
    )
    if spec.get("compile"):
        return (
            f"{decode} || exit 1; "
            f"if {spec['compile']}; then "
            f"echo {COMPILE_MARKER} >&2; exec {spec['run']}; "
            "else exit 1; fi"
        )
    return f"{decode} || exit 1; echo {COMPILE_MARKER} >&2; exec {spec['run']}"


def execute_job(job: dict[str, Any]) -> dict[str, Any]:
    """Execute a job stored as a dict and return result dict.
    
    This function takes a JobRecord dict-like object and executes the code,
    returning a result dict with verdict, stdout, stderr, etc.
    
    Docker hardening:
    - Network disabled (--network none)
    - Read-only root filesystem
    - Dropped all capabilities (--cap-drop ALL)
    - No-new-privileges security opt
    - RAM + memory swap limits
    - PID limits
    - Timeout enforcement
    - Output capture cap
    """
    language = str(job.get("language", ""))
    source_code = str(job.get("sourceCode", ""))
    stdin = str(job.get("stdin", ""))
    time_limit_ms = int(job.get("timeLimitMs", 2000))
    memory_limit_mb = int(job.get("memoryLimitMb", 256))
    memory_limit_mb = min(max(memory_limit_mb, 64), 1024)

    spec = SPECS.get(language)
    if not spec:
        return _error("Unsupported language")

    encoded = base64.b64encode(source_code.encode("utf-8")).decode("ascii")
    if len(encoded) > MAX_SOURCE_BYTES:
        return _error("Source code is too large to execute.")

    if not docker_available():
        return _error(
            "Docker is not available inside the execution worker. Ensure the "
            "Docker socket is mounted and the Docker CLI is installed."
        )

    image = spec["image"]
    if settings.docker_image_prefix:
        image = f"{settings.docker_image_prefix}/{image}"

    # Use UUID-based container name for collision resistance
    container_name = f"cm-run-{uuid.uuid4()}"
    
    # Define clear timeout limits: problem time limit with secure global max
    global_max_timeout_ms = settings.runner_max_timeout_ms  # e.g., 30000
    effective_timeout_ms = min(max(time_limit_ms, 500), global_max_timeout_ms) + 5000
    
    started = time.time()
    timed_out = False
    try:
        completed = subprocess.run(
            [
                *_base_args(container_name, memory_limit_mb),
                "-e",
                f"CM_SOURCE_B64={encoded}",
                image,
                "sh",
                "-c",
                _script(spec),
            ],
            input=stdin.encode("utf-8"),
            capture_output=True,
            timeout=effective_timeout_ms / 1000,
            check=False,
        )
        exit_code: int | None = completed.returncode
        stdout = completed.stdout[:MAX_CAPTURE].decode("utf-8", errors="replace")
        stderr = completed.stderr[:MAX_CAPTURE].decode("utf-8", errors="replace")
    except subprocess.TimeoutExpired:
        timed_out = True
        exit_code = None
        stdout = ""
        stderr = ""
        # Always cleanup timed-out containers
        subprocess.run(
            ["docker", "rm", "-f", container_name],
            capture_output=True,
            timeout=10,
            check=False,
        )
    except OSError as error:
        return _error(str(error))

    duration = max(0, int((time.time() - started) * 1000) - 300)
    compiled = COMPILE_MARKER in stderr
    if compiled:
        stderr = stderr.replace(f"{COMPILE_MARKER}\n", "").replace(COMPILE_MARKER, "")

    compile_output = ""
    if timed_out:
        verdict = "TIME_LIMIT_EXCEEDED"
    elif not compiled and spec.get("compile") and exit_code != 0:
        compile_output = stderr
        verdict = "COMPILATION_ERROR"
    elif not compiled and exit_code != 0:
        verdict = "INTERNAL_ERROR"
    elif exit_code != 0:
        verdict = "RUNTIME_ERROR"
    else:
        verdict = "ACCEPTED"

    return {
        "stdout": stdout,
        "stderr": stderr,
        "compileOutput": compile_output,
        "exitCode": exit_code,
        "timedOut": timed_out,
        "executionTimeMs": duration,
        "memoryKb": 0,
        "verdict": verdict,
        "errorMessage": None,
        "runner": "docker",
    }


def _error(message: str) -> dict[str, Any]:
    return {
        "stdout": "",
        "stderr": "",
        "compileOutput": "",
        "exitCode": None,
        "timedOut": False,
        "executionTimeMs": 0,
        "memoryKb": 0,
        "verdict": "INTERNAL_ERROR",
        "errorMessage": message,
        "runner": "docker",
    }