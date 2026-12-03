import sys
sys.path.insert(0, '.')
from app.config import settings

print('api_prefix:', settings.api_prefix)