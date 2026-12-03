import re
with open('frontend/components/rooms/room-session.tsx', 'r') as f:
    content = f.read()
# Find all /api/jobs references
matches = re.findall(r'["\']/[^"\']*jobs[^"\']*["\']', content)
print("room-session.tsx /api/jobs references:")
for m in matches:
    print(f"  {m}")

with open('frontend/components/workspace/code-workspace.tsx', 'r') as f:
    content = f.read()
matches = re.findall(r'["\']/[^"\']*jobs[^"\']*["\']', content)
print("\ncode-workspace.tsx /api/jobs references:")
for m in matches:
    print(f"  {m}")