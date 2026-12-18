"""Recheck lateral clearance against the shipped collision bytes, in metres."""
from pathlib import Path
import sys,gzip
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'src'))
from network import D, east as E, shape, read, sh, Point
from east_frame import T,J
grid=np.frombuffer(gzip.decompress((D/'walk.bin.gz').read_bytes()),dtype='u1').reshape(8192,8192)
def test(p):
    a,b=np.floor((np.asarray(p)+1024)*4).astype(int).T
    h=grid[b,a].astype(int)
    assert h.max()<255 and abs(np.diff(h)).max()<=4
for side in [-1,1]:
    for j in range(11):
        test([J(side*x,91*((j+.5)/11-.5)) for x in np.linspace(56,61,101)])
    for v in np.linspace(29.15,32.1,60):
        test([T(u,side*v) for u in np.linspace(409,490,1621)])
    test([T(x,side*29.7) for x in np.linspace(409,523,2281)])
print('PASS 22 column gaps and two 2.95 m wide gate strips, both extended to Qishan Avenue')
for line in [E.curve,E.front,E.side,*E.ties,E.north,E.south]:
    for d in [-2,-1,0,1,2]:
        g=line.offset_curve(d) if d else line
        assert g.geom_type=='LineString'
        test(sh.get_coordinates(sh.line_interpolate_point(g,np.linspace(0,g.length,round(g.length*20)+1))))
print('PASS 35 centre and lateral probes')
q=read('quads.gz')
layers={a[1]:a[-1] for a in q['layers']}
sep=shape(layers['晋江楼 · 弯道隔离绿带'])
assert sep.geom_type=='Polygon' and sep.area>30 and sep.distance(shape(layers['公共道路']))>.4
print('PASS separator',round(sep.area,2),'m2, gap',round(E.outer.distance(E.inside),2),'m')

