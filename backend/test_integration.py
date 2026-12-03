import sys
sys.path.insert(0, '.')
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)

# Test 1: Unauthenticated access rejected
print("=== Test 1: Unauthenticated job creation rejected ===")
r = client.post("/api/jobs/run", json={"language": "C", "sourceCode": "#include <stdio.h>\\nint main() { return 0; }", "stdin": ""})
print(f"  POST /api/jobs/run (no auth): {r.status_code} - {r.json().get('detail', 'N/A')}")

# Test 2: Route structure
print("\n=== Test 2: Route structure ===")
from app.main import app as a
routes = []
for route in a.routes:
    if hasattr(route, 'methods') and hasattr(route, 'path'):
        methods = list(route.methods) if hasattr(route, 'methods') else 'N/A'
        path = getattr(route, 'path', 'N/A')
        routes.append(f"  {methods}: {path}")
for r in routes:
    print(r)

# Test 3: Authenticated access (with mock user)
print("\n=== Test 3: Verify routes have correct paths ===")
# Check that /api/jobs/run exists
routes_json = [r for r in routes if '/api/jobs' in r]
print(f"  Jobs routes found: {len(routes_json)}")
for r in routes_json:
    print(f"  {r}")

print("\n=== Tests complete ===")