import json, os, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BUILD = os.path.join(ROOT, 'src', 'build.py')
SRC = os.path.join(ROOT, 'src')
SAMPLE = os.path.join(ROOT, 'data', 'sample', 'data.json')


def run(script, *args, env=None):
    """Runs one of the repo's scripts and returns the finished process. env adds to (or, with None values, removes from) the environment."""
    full = {k: v for k, v in os.environ.items() if k not in ('SITE_URL', 'SITE_REPO', 'DATA_REPO', 'BUILD_COMMIT')}
    full.update(env or {})
    return subprocess.run([sys.executable, '-I', script, *args], capture_output=True, text=True, env=full)


def build(mode, *extra, env=None):
    out = tempfile.mkdtemp()
    p = run(BUILD, out, mode, *extra, env=env)
    page = os.path.join(out, 'index.html')
    if not os.path.exists(page):
        return p, None
    with open(page, encoding='utf-8') as f:
        return p, f.read()


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def dump(obj):
    fd, path = tempfile.mkstemp(suffix='.json')
    with os.fdopen(fd, 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False)
    return path
