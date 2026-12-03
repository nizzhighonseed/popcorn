import sys
import base64
sys.path.insert(0, '.')
from app.worker.runner import execute_job, SPECS, _script, MAX_SOURCE_BYTES, COMPILE_MARKER

# Test base64 encoding
code = '#include <stdio.h>\\nint main() {\\n    printf("Hello World\\\\n");\\n    return 0;\\n}'
encoded = base64.b64encode(code.encode('utf-8')).decode('ascii')
print('Source code length:', len(code))
print('Encoded length:', len(encoded))
print('Max allowed:', MAX_SOURCE_BYTES)
print('Within limit:', len(encoded) <= MAX_SOURCE_BYTES)

# Test the script
spec = SPECS['C']
script = _script(spec)
print()
print('Script:', script[:100] + '...' if len(script) > 100 else script)

# Now test actual execution
print()
print('=== Running execution ===')
result = execute_job({
    'language': 'C',
    'sourceCode': code,
    'stdin': '',
})
print('Result:', result)