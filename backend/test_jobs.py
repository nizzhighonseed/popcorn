import sys
sys.path.insert(0, '.')
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

# Test creating a C job with hello world
print("=== Test: POST /api/jobs/run ===")
response = client.post(
    "/api/jobs/run",
    json={
        "language": "C",
        "sourceCode": "#include <stdio.h>\\nint main() { printf(\"Hello from C\\n\"); return 0; }",
        "stdin": ""
    }
)
print(f"Status: {response.status_code}")
data = response.json()
print(f"Response: {data}")
job_id = data.get("job_id")
print(f"Job ID: {job_id}")

if job_id:
    print(f"\n=== Test: GET /api/jobs/{job_id} (poll for status) ===")
    # Poll a few times to see status change
    import time
    for i in range(5):
        time.sleep(1)
        response2 = client.get(f"/api/jobs/{job_id}")
        if response2.status_code == 200:
            data2 = response2.json()
            print(f"Poll {i+1}: status={data2.get('status')}, verdict={data2.get('verdict')}")
            if data2.get('status') == 'COMPLETED':
                print(f"  stdout: {data2.get('stdout', '')[:100]}")
                print(f"  stderr: {data2.get('stderr', '')[:100]}")
                break
        else:
            print(f"Poll {i+1}: status code {response2.status_code}")
            break