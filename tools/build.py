"""Validate the demo repository and optionally create a fresh Pages artifact."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
NOTICE = 'DEMO / Synthetic data only – not research evidence'
SITE = ('index.html', 'styles.css', 'app.js', 'data/meta.json',
        'data/history.json', 'data/forest.json', 'data/studies.json')
REPO = set(SITE) | {'.gitattributes', '.gitignore', 'README.md',
                    '.github/workflows/pages.yml', '.github/workflows/monthly.yml',
                    'tools/build.py', 'tools/generate.py'}


def check(ok, message):
    if not ok:
        raise SystemExit(message)


def verify():
    files = set()
    for p in ROOT.iterdir():
        if p.name == '.git':
            continue
        check(not p.is_symlink(), 'Unexpected symbolic link')
        for item in ([p] if p.is_file() else p.rglob('*')):
            check(not item.is_symlink(), 'Unexpected symbolic link')
            rel = item.relative_to(ROOT).as_posix()
            if item.is_file():
                files.add(rel)
    check(files == REPO, 'Unexpected repository contents. Use a clean checkout.')
    source = {n: (ROOT / n).read_bytes() for n in sorted(files)}
    for n, raw in source.items():
        text = raw.decode('utf-8')
        check(b'\0' not in raw, 'Binary content rejected')
        check(not re.search(r'(?i)file:/{2}|[a-z]:[\\/]{1,2}(?:users|documents|home|work|projects)[\\/]|(?:/home|/users)/[^/\s]+/|(?:https?:)?//[a-z]|10\.\d{4,9}/|[\w.+-]+@[\w-]+\.[a-z]+|\x2epdf\b|-----BEGIN [^-]+ KEY-----|github_pat_[a-z0-9]{10,}|gh[pousr]_[a-z0-9]{20,}', text),
              'Disallowed content in ' + n)
    subprocess.run([sys.executable, '-B', str(ROOT / 'tools/generate.py'), '--check'], check=True)
    js = source['app.js'].decode('utf-8')
    pins = json.loads(re.search(r'const integrity=(\{.*?\});', js, re.S).group(1))
    for filename in SITE:
        blob = source[filename]
        if filename.endswith('.json'):
            doc = json.loads(blob)
            check(doc.get('demo') is True and doc.get('notice') == NOTICE, 'Demo metadata required')
            check(pins.get(Path(filename).stem) == hashlib.sha256(blob).hexdigest(),
                  'Unexpected dataset fingerprint')
    html = source['index.html'].decode('utf-8')
    check(('<div id="demo" role="note">' + NOTICE + '</div>') in html,
          'The visible demo notice is required')
    check("connect-src 'self'" in html and 'noindex' in html, 'Missing page restrictions')
    check("const notice='" + NOTICE + "';" in js, 'Missing export notice')
    check("#demo{position:sticky" in source['styles.css'].decode('utf-8'), 'Notice must stay in view')
    return {name: source[name] for name in SITE}


def main():
    parser = argparse.ArgumentParser(description=NOTICE)
    parser.add_argument('--out', type=Path, help='New output folder, created only after all checks pass')
    args = parser.parse_args()
    site = verify()
    if args.out:
        check(not args.out.exists(), 'Refusing to replace a prior build')
        args.out.mkdir(parents=True, exist_ok=False)
        for name, raw in site.items():
            dest = args.out / name
            dest.parent.mkdir(exist_ok=True, parents=True)
            with dest.open('xb') as f:
                f.write(raw)
    for name, raw in site.items():
        print(hashlib.sha256(raw).hexdigest(), len(raw), name)
    print('Synthetic site verified')


if __name__ == '__main__':
    main()
