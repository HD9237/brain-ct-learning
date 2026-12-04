"""Safe public demo entry point: no patient upload or filesystem browsing."""
import os
os.environ['BRAIN_CT_PUBLIC_DEMO'] = '1'
from pathlib import Path
exec(compile(Path(__file__).with_name('app.py').read_text(encoding='utf-8'), 'app.py', 'exec'))
