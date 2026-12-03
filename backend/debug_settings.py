import sys
sys.path.insert(0, '.')
from app.config import settings

print('runner_max_timeout_ms:', settings.runner_max_timeout_ms)
print('docker_cpu:', settings.docker_cpu)
print('docker_pids:', settings.docker_pids)