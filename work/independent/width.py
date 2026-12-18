import json,gzip,sys,re
import numpy as np,shapely as sh
from pathlib import Path
sys.path.insert(0,'src')
import network as N, precincts as P
A=Path('site/assets')
def check_nav(xy):
 x,y=np.floor((xy+1024)*4).T.astype(int)
 return nav[y,x].astype(int)
def ray(Q):
 idx,t=tree.query(sh.points(Q))
 m=pts[t]
 A=m[:,0,:];B=m[:,1,:]-A;C=m[:,2,:]-A
 U,V=(Q[idx]-A[:,:2]).T
 det=B[:,0]*C[:,1]-C[:,0]*B[:,1]
 with np.errstate(divide='ignore',invalid='ignore'):
  r=(U*C[:,1]-C[:,0]*V)/det
  s=(B[:,0]*V-U*B[:,1])/det
  valid=(r>=-1e-6)&(s>=-1e-6)&(r+s<=1.000001)
  z=A[:,2]+r*B[:,2]+s*C[:,2]
 return idx[valid], z[valid],grp[t[valid]],mat[t[valid]]
def linesamp(line):
 return sh.get_coordinates(sh.line_interpolate_point(line,np.linspace(0,line.length,int(line.length*10)+1)))
for kind,html in [('terrain','walk'),('flight','flight')]:
 page=(A/(html+'.html')).read_text(encoding='utf8')
 raw=(A/(kind+'.bin')).read_bytes()
 size,manifest=re.search("fetchPack\\('"+kind+"\\.bin',(\\d+),(\\[\\[.*?\\]\\])\\)",page).groups()
 assert len(raw)==int(size)
 off=0;items={}
 for f,a,b in json.loads(manifest):
  assert off==a and b<=len(raw) and b>a
  items[f]=raw[a:b];off=b
 assert off==len(raw)
 if kind=='terrain':
  assert items['walk.bin.gz']==Path('data/walk.bin.gz').read_bytes()
  assert all(items[f]==Path('output',f).read_bytes() for f in ['chunks.gz','world.gz'])
  nav=np.frombuffer(gzip.decompress(items['walk.bin.gz']),dtype='u1').reshape(8192,8192)
 world=np.frombuffer(gzip.decompress(items['world.gz']),dtype='u1').reshape(-1,3,10)
 chunks=json.loads(gzip.decompress(items['chunks.gz']))['parts']
 off=0; groups=[]; mats=[];tris=[]
 for group,n,x,y,z,l,m,h,k,*extra in chunks:
  tri=world[off:off+n];off+=n
  if k!=-1 or x> -80 or x+l< -575 or y>410 or y+m< -810 or z>4:continue
  xyz=tri[:,:,:6].view('<u2')*([l/65535,m/65535,h/65535])+[x,y,z]
  v=np.min(xyz[:,:,2],axis=1)<4
  groups.extend([group]*int(v.sum()))
  mats.extend(tri[v,0,9]);tris.append(xyz[v])
 assert off==len(world)
 pts=np.concatenate(tris);grp=np.array(groups);mat=np.array(mats)
 tree=sh.STRtree(sh.box(*pts[:,:,:2].min(axis=1).T,*pts[:,:,:2].max(axis=1).T))
 print(kind,len(world),len(pts))
 for name,l in {**P.routes(),'westA':N.west[0],'westB':N.west[1],'southA':N.south[0],'southB':N.south[1]}.items():
  q=np.vstack([linesamp(l.parallel_offset(1.2,"left")),linesamp(l.parallel_offset(1.2,"right"))]);h=check_nav(q)
  i,z,c,m=ray(q)
  cover=np.zeros(len(q),bool);cover[i[(z>-.01)&(z<.35)&(c==9)]]=True
  bad=(z>.41)&(z<2.1);inter=i[bad]
  print(name,len(q),'blocks',sum(h==255),'step',abs(np.diff(h)).max(),'missing pavement',sum(~cover),'intersections',len(inter),set(c[bad]),q[inter][:1].round(2))
 for d in [-8.25,-4.7,0,4.7,8.25]:
  tt=np.arange(-204.95,205,0.2)
  q=np.array([N.at(t,d) for t in tt]); H=np.array([N.level(t) for t in tt])
  i,z,c,m=ray(q)
  cover=np.zeros(len(q),bool);cover[i[(abs(z-H[i])<.06)&(m==3)]]=True
  hazard=(z-H[i]>.12)&(z-H[i]<4.38)
  mask=hazard&((abs(tt[i])<49)|(z<2.1))
  bad=(z-H[i]>.12)&(z-H[i]<2.2)&(abs(tt[i])>49.5)
  roof=(z-H[i]>.13)&(z-H[i]<5.7)&(abs(tt[i])<48)
  print(d,'no floor',sum(~cover),tt[~cover][:2].round(2),'intrusions',mask.sum(),np.unique(c[mask]),tt[i[mask]][:5].round(2),'min roof',(z-H[i])[roof].min(),'nav into ramp',sum((check_nav(q)!=255)&(abs(tt)>50)&(abs(tt)<203)))


