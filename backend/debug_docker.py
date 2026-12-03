import sys
import subprocess
sys.path.insert(0, '.')
from app.config import settings

# Test basic docker command
print('Testing docker...')
try:
    result = subprocess.run(
        ['docker', 'ps'],
        capture_output=True,
        timeout=5,
        check=False,
    )
    print('docker ps exit code:', result.returncode)
    print('stdout:', result.stdout[:100] if result.stdout else 'empty')
    print('stderr:', result.stderr[:100] if result.stderr else 'empty')
except Exception as e:
    print('Error:', e)

# Test docker run with a simple command
print()
print('Testing docker run...')
try:
    result = subprocess.run(
        ['docker', 'run', '--rm', '-i', '--name', 'test-cmd', 
         '--network', 'none',
         '--cpus', settings.docker_cpu,
         '--memory', '256m',
         '--memory-swap', '256m',
         '--pids-limit', '100',
         '--cap-drop', 'ALL',
         '--security-opt', 'no-new-privileges',
         '--read-only',
         '--tmpfs', '/tmp:rw,exec,nosuid,size=64m',
         '-e', 'CM_SOURCE_B64=echo hello',
         'python:3.12-slim',
         'sh', '-c', 'echo "Hello from docker"'],
        capture_output=True,
        timeout=30,
        check=False,
    )
    print('docker run exit code:', result.returncode)
    print('stdout:', result.stdout[:200] if result.stdout else 'empty')
    print('stderr:', result.stderr[:200] if result.stderr else 'except')
except Exception as e:
    print('Error:', e)