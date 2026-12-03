import sys
sys.path.insert(0, '.')
with open('backend/app/api/jobs.py', 'r') as f:
    content = f.read()
print(content[:3000])