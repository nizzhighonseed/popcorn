import sys
sys.path.insert(0, '.')
from app.api.jobs import create_job
import inspect
print(inspect.signature(create_job))