import re
import os

# Check frontend files for job-related API calls
base = r'C:\Users\LENOVO\Downloads\AssistCode\frontend'
files = [
    os.path.join(base, 'components', 'rooms', 'room-session.tsx'),
    os.path.join(base, 'components', 'workspace', 'code-workspace.tsx'),
]

for f in files:
    if os.path.exists(f):
        with open(f, 'r') as fh:
            content = fh.read()
        # Find job-related endpoints
        matches = re.findall(r'["\']/[^"\']*jobs[^"\']*["\']', content)
        print(f"{f}: {len(matches)} job endpoints found")
        for m in matches:
            print(f"  {m}")
        # Also check for old /api/run or /api/submit
        old_matches = re.findall(r'["\']/[api]/run["\']|["\']/[api]/submit["\']', content)
        if old_matches:
            print(f"  OLD endpoints (/api/run or /api/submit): {old_matches}")
    else:
        print(f"{f}: not found")