import subprocess
result = subprocess.run(['docker', 'images'], capture_output=True, text=True, timeout=10)
print('stdout:', result.stdout[:500] if result.stdout else 'empty')
print('stderr:', result.stderr[:200] if result.stderr else 'empty')
print('returncode:', result.returncode)