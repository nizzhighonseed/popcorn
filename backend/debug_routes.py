import sys
sys.path.insert(0, '.')
from app.main import app

# Print all routes
print("Available routes:")
for route in app.routes:
    if hasattr(route, 'methods') or hasattr(route, 'path'):
        methods = getattr(route, 'methods', 'N/A')
        path = getattr(route, 'path', 'N/A')
        print(f"  {methods}: {path}")