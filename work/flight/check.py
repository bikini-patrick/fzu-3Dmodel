import json,sys
import numpy as np
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'src'))
import build_flight as f
delivered=json.loads((ROOT/'site/assets/flight-data.js').read_text(encoding='utf8').split('=',1)[1].strip().rstrip(';'))
v8=f.route()
assert delivered['chapters']==v8['chapters']
assert delivered['duration']==v8['duration']
assert len(v8['samples'])==3361
assert 'worldPass' in f.engine()
points=[('Shao',(-190,313,27),39,51),('Chem',(-181,227,12),51,62),('West',(-260,-62,1),62,69),('NorthDining',(-346,-144,9),62,75),('South',(-234,-623,1),76,86),('Zijin',(-379,-599,8),82,88),('64',(-520,-689,24),88,101),('64road',(-520,-742,1),88,101)]
for route in [delivered,v8]:
 r=np.array(route['samples'])
 az=r[:,4];alt=r[:,5];s=np.sin;c=np.cos
 forward=np.stack([c(alt)*c(az),c(alt)*s(az),s(alt)],axis=1)
 right=np.stack([s(az),-c(az),az*0],axis=1)
 up=np.cross(right,forward)
 vel=np.diff(r[:,1:4],axis=0)*20
 acc=np.diff(vel,axis=0)*20
 print("distance XY, xyz",np.linalg.norm(vel[:,:2],axis=1).sum()/20,np.linalg.norm(vel,axis=1).sum()/20)
 print("max vel acc", np.linalg.norm(vel,axis=1).max(),np.linalg.norm(acc,axis=1).max(),"angle rates",np.abs(np.degrees(np.diff(r[:,4:],axis=0))).max(axis=0)*20,"angle acc",np.abs(np.degrees(np.diff(r[:,4:],axis=0,n=2))).max(axis=0)*400)
 print("min max altitude", r[:,3].min(),r[:,3].max())
 for name,point,t1,t2 in points:
  d=np.array(point)-r[:,1:4]
  dot=lambda v:(v*d).sum(axis=1)
  z=dot(forward)
  h=dot(right)/z/np.tan(np.radians(24.5))/(16/9)
  v=dot(up)/z/np.tan(np.radians(24.5))
  a=np.maximum(abs(h),abs(v))
  a[(z<=0)|(r[:,0]<t1)|(r[:,0]>t2)]=np.inf
  i=a.argmin()
  print(name,round(r[i,0],2),round(h[i],2),round(v[i],2), 'within 70%',round((a<.7).sum()/20,2), 'duration',round((a<1).sum()/20,2))
