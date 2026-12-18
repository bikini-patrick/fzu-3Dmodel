"""Offline V8.1 smoke checks. Run from an extracted copy or a fresh checkout."""
import argparse
from pathlib import Path
import hashlib,json,subprocess,sys,shutil,tempfile,xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
def require(ok,reason):
    if not ok:raise RuntimeError(reason)
def sha(p):
    with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def check():
    count=0
    listed=set()
    for row in (ROOT/'SHA256SUMS.txt').read_text('utf8').splitlines():
        digest,name=row.split('  ',1)
        p=ROOT/name
        require(p.resolve()==p and p.is_file() and p.is_relative_to(ROOT) and name not in listed,'Invalid path '+name)
        require(sha(p)==digest,'Changed or incomplete file '+name)
        count+=1
        listed.add(name)
    require({'output/Qishan-V8.1.blend','site/assets/qishan.mp4','site/assets/theme.mp3',
             'site/assets/flight.bin','site/assets/terrain.bin','src/build.py','src/package_site.py',
             'work/template/assets/walk.html','work/flight/flight.html','data/fzu.osm','NOTICE.md'}<=listed,'Missing source or media')
    require(len([n for n in listed if n.endswith('.blend')])==1,'Expected only the V8.1 scene')
    require(len([n for n in listed if n.startswith('site/assets/pano/')])==19,'Missing panoramas')
    source=ET.parse(ROOT/'data/fzu.osm').getroot()
    require(sum(el.tag in ('node','way','relation') for el in source)==11359,'Source count changed')
    for el in source:
        require(not {'user','uid','timestamp','changeset'}.intersection(el.attrib),'OSM editor metadata')
        for t in el.findall('tag'):
            key=t.get('k','')
            require(not key.startswith('contact:') and key not in {'phone','email','addr:housenumber'},'OSM contact field')
    for item in json.loads((ROOT/'licenses/environment.json').read_text('utf8'))['assets']:
        require(item['file'] in listed and sha(ROOT/item['file'])==item['sha256'],item['file'])
    print('PASS',count,'file hashes, 1 scene, 19 panoramas, OSM metadata, environmental materials')
def execute(root,*args):
    subprocess.run([sys.executable,'-B',*args],cwd=root,check=True)
def rebuild():
    # Rebuild the web payloads from existing geometry. Never render or save a .blend.
    with tempfile.TemporaryDirectory(prefix='qishan81-') as d:
        target=Path(d)
        for name in ['data','src','work/template','site/assets/pano']:
            shutil.copytree(ROOT/name,target/name,ignore=shutil.ignore_patterns('__pycache__','*.pyc'))
        (target/'output').mkdir()
        for name in ('chunks.gz','world.gz','woods.png','sky.jpg'):
            shutil.copyfile(ROOT/'output'/name,target/'output'/name)
        for p in (ROOT/'output').glob('View_*.jpg'):
            shutil.copyfile(p,target/'output'/p.name)
        for script in ('build_flight','build_map','package_site','pack_preview'):
            execute(target,'src/'+script+'.py')
        for name in ('index.html','app.js','style.css','assets/map.svg','assets/flight.html','assets/flight-data.js',
                     'assets/flight.bin','assets/walk.html','assets/terrain.bin'):
            require(sha(ROOT/'site'/name)==sha(target/'site'/name),'Build differs '+name)
        require((target/'output/Qishan-Walk.html').stat().st_size>1000000,'Empty offline viewer')
        print('PASS 9 rebuilt site files byte-for-byte and offline panorama fallback')
if __name__=='__main__':
    if not __debug__:raise SystemExit('Use Python without -O')
    cli=argparse.ArgumentParser()
    cli.add_argument('--rebuild-site',action='store_true')
    cli.add_argument('--routes',action='store_true')
    args=cli.parse_args()
    check()
    if args.routes:
        for script in ['src/verify_routes.py','work/independent/east.py','work/independent/clearance.py','work/flight/check.py']:
            execute(ROOT,script)
        execute(ROOT,'work/blocks/check.py','--compiled')
    if args.rebuild_site:rebuild()
