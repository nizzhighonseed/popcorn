def test_worker_import_succeeds() -> None:
    from app.worker.main import process_jobs

    assert callable(process_jobs)
