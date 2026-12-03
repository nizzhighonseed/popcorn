import sys
sys.path.insert(0, '.')
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

# Test creating a job - use proper content type
print("=== Test: Create job (run) ===")
response = client.post(
    "/api/jobs/run",
    json={
        "language": "C",
        "sourceCode": "#include <stdio.h>\\nint main() { printf(\"Hello\\n\"); return 0; }",
        "stdin": ""
    }
)
print(f"Status: {response.status_code}")
print(f"Response: {response.json()}")

job_id = response.json().get("job_id")
if job_id:
    print(f"\n=== Test: Get job status for {job_id} ===")
    # Wait a moment for job to be processed
    import time
    time.sleep(2)
    response2 = client.get(f"/api/jobs/{job_id}")
    print(f"Status: {response2.status_code}")
    print(f"Response: {response2.json()}")