from __future__ import annotations

import subprocess

import pytest

import app.worker.runner as runner

ALL_LANGS = ["C", "CPP", "JAVA", "PYTHON", "JAVASCRIPT", "CSHARP"]


def test_all_six_languages_have_specs() -> None:
    for lang in ALL_LANGS:
        assert lang in runner.SPECS, lang
        spec = runner.SPECS[lang]
        assert spec["image"]
        assert spec["filename"]
        assert spec["run"]


@pytest.mark.parametrize(
    "lang,filename,compile_substr,run_substr",
    [
        ("C", "main.c", "gcc /tmp/main.c -O2 -std=c11", "/tmp/prog"),
        ("CPP", "main.cpp", "g++ /tmp/main.cpp -O2 -std=c++17", "/tmp/prog"),
        ("JAVA", "Main.java", "javac", "java"),
        ("PYTHON", "main.py", None, "python3"),
        ("JAVASCRIPT", "main.js", None, "node"),
        ("CSHARP", "main.cs", "mcs", "mono"),
    ],
)
def test_per_language_commands(lang, filename, compile_substr, run_substr) -> None:
    spec = runner.SPECS[lang]
    assert spec["filename"] == filename
    assert run_substr in spec["run"]
    if compile_substr:
        assert compile_substr in spec["compile"]
    else:
        assert not spec.get("compile")


def test_java_compiles_and_runs_Main() -> None:
    spec = runner.SPECS["JAVA"]
    assert "javac" in spec["compile"] and "Main.java" in spec["compile"]
    assert "Main" in spec["run"]


def _completed(returncode=0, stdout=b"3\n", stderr=b""):
    return subprocess.CompletedProcess(args=[], returncode=returncode, stdout=stdout, stderr=stderr)


def _exec(monkeypatch, lang, *, returncode=0, stdout=b"3\n", stderr=b"", timed_out=False, source="x"):
    monkeypatch.setattr(runner, "docker_available", lambda: True)
    calls = {}

    def fake_run(args, **kwargs):  # noqa: ANN001
        calls.setdefault("runs", []).append((args, kwargs))
        if timed_out:
            raise subprocess.TimeoutExpired(cmd=args, timeout=1)
        return _completed(returncode, stdout, stderr)

    monkeypatch.setattr(runner.subprocess, "run", fake_run)
    res = runner.execute_job({"language": lang, "sourceCode": source, "stdin": "1 2", "timeLimitMs": 2000, "memoryLimitMb": 256})
    return res, calls


@pytest.mark.parametrize("lang", ALL_LANGS)
def test_each_language_successful_run(monkeypatch, lang) -> None:
    res, calls = _exec(monkeypatch, lang, returncode=0, stdout=b"3\n", stderr=b"")
    assert res["verdict"] == "ACCEPTED"
    assert res["stdout"] == "3\n"
    run_args, kwargs = calls["runs"][0]
    joined = " ".join(str(a) for a in run_args)
    assert "docker" in joined and "run" in joined
    assert "--network" in joined and "none" in joined
    assert "--read-only" in joined
    assert "--cap-drop" in joined and "ALL" in joined
    assert "no-new-privileges" in joined
    assert "--pids-limit" in joined
    assert "--memory" in joined
    assert "sh" in joined and "-c" in joined
    assert runner.SPECS[lang]["filename"] in joined
    # stdin delivered
    assert kwargs.get("input") == b"1 2"
    # temporary writable /tmp only
    assert any("tmpfs" in str(a) for a in run_args)


def test_compile_error(monkeypatch) -> None:
    res, _ = _exec(monkeypatch, "CPP", returncode=1, stdout=b"", stderr=b"main.cpp:1: error")
    assert res["verdict"] == "COMPILATION_ERROR"
    assert res["compileOutput"]


def test_runtime_error(monkeypatch) -> None:
    # compiled OK marker emitted, then non-zero runtime exit
    stderr = (runner.COMPILE_MARKER + "\n").encode()
    res, _ = _exec(monkeypatch, "PYTHON", returncode=1, stdout=b"", stderr=stderr + b"Traceback...")
    assert res["verdict"] == "RUNTIME_ERROR"


def test_timeout(monkeypatch) -> None:
    monkeypatch.setattr(runner, "docker_available", lambda: True)
    seen = {}

    def fake_run(args, **kwargs):  # noqa: ANN001
        if args[:2] == ["docker", "run"] or (len(args) > 1 and args[0] == "docker" and args[1] == "run"):
            raise subprocess.TimeoutExpired(cmd=args, timeout=1)
        seen["cleanup"] = args
        return _completed(0, b"", b"")

    monkeypatch.setattr(runner.subprocess, "run", fake_run)
    res = runner.execute_job({"language": "PYTHON", "sourceCode": "while True: pass", "stdin": "", "timeLimitMs": 500, "memoryLimitMb": 256})
    assert res["verdict"] == "TIME_LIMIT_EXCEEDED"
    assert res["timedOut"] is True
    assert seen.get("cleanup", [])[:2] == ["docker", "rm"]
