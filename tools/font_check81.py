"""Recreate V8.1 glyph caches in isolation and compare; writes only when --rebuild is given."""
import argparse
import gzip
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ('fonts81','letters','dialtext','fascia','gate_text81')
PLANS = ('baseline.gz','campus.json.gz','quads.gz')
FILES = ('letters.json.gz','dial.gz','fascia.gz','gate.json.gz') + PLANS


def check(name,original,updated):
    old,new = map(json.loads,(original,updated))
    if name in PLANS:
        old.pop('inscription')
        new.pop('inscription')
        if old!=new:
            raise ValueError('Plan contents changed outside inscription: '+name)
    elif list(old)!=list(new) or (name=='fascia.gz' and any(list(old[k])!=list(new[k]) for k in old)):
        raise ValueError('Character list changed: '+name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--rebuild',action='store_true',help='replace the seven standalone V8.1 data files')
    args = parser.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        dest = Path(temp)
        for name in ('src','data'):
            (dest/name).mkdir()
        for mod in SCRIPT:
            shutil.copyfile(ROOT/'src'/(mod+'.py'),dest/'src'/(mod+'.py'))
        shutil.copytree(ROOT/'licenses/fonts',dest/'licenses/fonts')
        for name in FILES:
            path = ROOT/'data'/name
            if path.resolve()!=path or not path.is_file():
                raise ValueError('Expected an ordinary file: '+name)
            if name in PLANS:
                shutil.copyfile(path,dest/'data'/name)
        for mod in SCRIPT[1:]:
            subprocess.run([sys.executable,'-B','src/'+mod+'.py'],cwd=dest,check=True)
        for name in FILES:
            a,b = [gzip.decompress((base/'data'/name).read_bytes()) for base in (ROOT,dest)]
            check(name,a,b)
            if not args.rebuild and a!=b:
                raise ValueError('Unexpected cache data: '+name)
        if args.rebuild:
            for name in FILES:
                shutil.copyfile(dest/'data'/name,ROOT/'data'/name)
        print('PASS 7 standalone font tables and plan caches')


if __name__=='__main__':
    main()
