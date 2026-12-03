import sys
sys.path.insert(0, '.')
from app.worker.runner import execute_job

# Test 1: Simple hello world without stdin
with open('backend/test_stdio.c', 'r') as f:
    code = f.read()

print('=== Test 1: Hello World C without stdin ===')
result = execute_job({
    'language': 'C',
    'sourceCode': code,
    'stdin': '',
})
print('Result:', result)
print()

# Test 2: Program with scanf but providing stdin
code2 = '#include <stdio.h>\\nint main() {\\n    int a = 5;\\n    printf("Value: %d\\n", a);\\n    return 0;\\n}'
print('=== Test 2: C program with hardcoded value (no scanf) ===')
result2 = execute_job({
    'language': 'C',
    'sourceCode': code2,
    'stdin': '',
})
print('Result:', result2)
print()

# Test 3: Program with scanf and stdin input
code3 = '#include <stdio.h>\\nint main() {\\n    int num1, num2;\\n    scanf("%d %d", &num1, &num2);\\n    printf("Sum: %d\\n", num1 + num2);\\n    return 0;\\n}'
print('=== Test 3: C program with scanf + stdin "3 5" ===')
result3 = execute_job({
    'language': 'C',
    'sourceCode': code3,
    'stdin': '3 5',
})
print('Result:', result3)