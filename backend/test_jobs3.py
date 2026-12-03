import sys
sys.path.insert(0, '.')
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

# Test creating a C job - with explicit content type
print("=== Test: POST /api/jobs/run with headers ===")
response = client.post(
    "/api/jobs/run",
    content='{"language": "C", "sourceCode": "#include <stdio.h>\\nint main() { printf(\"Hello\\\\n\"); return 0; }", "stdin": ""}',
    headers={"Content-Type": "application/json"}
)
print(f"Status: {response.status_code}")
print(f"Response: {response.json()}")

job_id = response.json().get("job_id")
if job_id:
    print(f"\n=== Test: GET /api/jobs/{job_id} ===")
    import time
    time.sleep(2)
    response2 = client.get(f"/api/jobs/{job_id}")
    print(f"Status: {response2.status_code}")
    print(f"Response: {response2.json()}")