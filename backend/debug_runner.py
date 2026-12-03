import sys
sys.path.insert(0, '.')
from app.worker.runner import docker_available, _base_args, _script, SPECS

print('Docker available:', docker_available())
print('C spec:', SPECS['C'])
print('_script(C):', _script(SPECS['C']))
print()
# Test base args
args = _base_args('test-container', 256)
print('Base args:', args[:5], '...')