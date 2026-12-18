"""Run with python -B work/blocks/check.py --compiled (or --baseline PATH for a historical comparison)."""
import gzip, json, sys
from pathlib import Path
import numpy as np
from shapely.geometry import Polygon
from shapely.ops import unary_union
v8=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(v8/'src'))
import precincts, shaowu, colleges

def area(g):
    return unary_union([Polygon(r[0],r[1:]) for r,tri in g])

def load(where):
    return json.load(gzip.open(where/'data'/'quads.gz'))
compiled='--compiled' in sys.argv
old=None if compiled else load(Path(sys.argv[sys.argv.index('--baseline')+1]) if '--baseline' in sys.argv else v8.parent/'v4')
source=load(v8) if compiled else old
d={n:area(geo) for _,n,_,_,_,geo in source['layers'] if n in ('步道与广场','公共道路','主干道标线')}
r,w,m=d['公共道路'],d['步道与广场'],d['主干道标线']
if not compiled:
    original=r
    r,w,m=precincts.revise(r,w.union(r),m)
    other=unary_union([*[area(b[4]) for b in old['buildings']], *[Polygon(x) for x in colleges.footprints()]])
    assert r.difference(original).intersection(other).area < .01
assert r.is_valid and w.is_valid and m.is_valid
assert r.distance(Polygon(next(shaowu.footprints())))>4
assert r.distance(precincts.parking())>.30
if compiled:
    nav=np.frombuffer(gzip.open(v8/'data'/'walk.bin.gz').read(),np.uint8).reshape(8192,8192)
for k,line in precincts.routes().items():
    walk=k.endswith('walk')
    slab=w.union(r) if walk else r
    assert slab.covers(line.buffer(1.8 if walk else 2.45)), k
    print(k, 'min width', round(2*line.distance(slab.boundary),2))
    if compiled:
        p=np.array([line.interpolate(s).coords[0] for s in np.arange(0,line.length,.1)])
        x,y=np.floor((p+1024)*4).astype(int).T
        samples=nav[y,x].astype(int)
        assert max(samples)<255 and max(abs(np.diff(samples)))<=4, (k,p[samples==255][:3])
print('OK', 'compiled' if compiled else 'unit')
