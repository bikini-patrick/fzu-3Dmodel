"""Build only the local version. No remote API or publication steps."""
from pathlib import Path
import json,re,shutil,base64
from network import at
from east_frame import J
from shaowu import local as S
from site64 import W
from views import T
R=Path(__file__).resolve().parents[1]
A=R/'site/assets'
TPL=R/'work/template'
def template(f):return (TPL/f).read_text(encoding='utf8')
def write(f,text):(R/'site'/f).write_text(text,encoding='utf8',newline='\n')
def bundle(name,s,payload):
    idx=[];n=0
    with (A/(name+'.bin')).open('wb') as f:
        for k,v in payload.items():
            idx.append([k,n,n+len(v)]);f.write(v);n+=len(v)
    s,count=re.subn(r"fetchPack\('"+name+r"\.bin',\d+,\[\[.*?\]\]\)","fetchPack('"+name+".bin',"+str(n)+","+json.dumps(idx)+")",s)
    assert count==1
    print(name,n)
    return s
flight=(R/'work/flight/flight.html').read_text(encoding='utf8')
assets=json.loads(flight.split('const DATA=',1)[1].split(';</script>',1)[0])
page=template('assets/flight.html')
loader=page[page.index('async function fetchPack'):page.index('const DATA=')]
page=flight.split('const DATA=',1)[0]+loader+'const DATA={};</script>'+flight.split('const DATA=',1)[1].split(';</script>',1)[1]
page=page.replace("world.load().then(","fetchPack('flight.bin',1,[[0]]).then(pack=>{Object.assign(DATA,pack);return world.load()}).then(")
page=re.sub(r'const bytes=s=>\{.*?return a\};','const bytes=s=>s;',page)
assert "const bytes=s=>s;" in page
write('assets/flight.html',bundle('flight',page,{k:base64.b64decode(v,validate=True) for k,v in assets.items()}))
shutil.copyfile(R/'work/flight/flight-data.js',A/'flight-data.js')
walk=template('assets/walk.html')
# Assemble the 13 segments from V8.1 directly. The old template mesh is unnecessary.
order = ('woods.png','sky.jpg','world.gz','chunks.gz','wall.jpg','grass.jpg','pave.jpg',
         'road.jpg','paveN.jpg','wallN.jpg','roadN.jpg','grassN.jpg','walk.bin.gz')
payload={name:(R/('output' if name in order[:4] else 'data')/name).read_bytes() for name in order}
walk=bundle('terrain',walk,payload)
# Position, compass direction in radians, nearest legacy panorama, optional elevated view.
stops=[
 ['西一门广场',*at(0,22),-2.87,'Teaching',0],
 ['下穿地道',*at(-120,1),1.735,'Teaching',22],
 ['生活区南路口',-276,-618.1,-.094,'Zijin',0],
 ['邵武楼东侧',*S(43,25),-1.56,'Shaowu',0],
 ['64 号楼南侧',*W(-47,-56.8),.23,'Residence64',0],
 ['图书馆双桥',*T(157,10.1,0)[:2],-2.85,'Lake',0],
 ['东门北步道',*T(480,29.7,0)[:2],-2.58,'Gate',0,.018],
 ['晋江楼南广场',*J(-7,-96),1.859,'Jinjiang',0,.34],
 ['晋江楼北路',*J(-54,68),.28,'Jinjiang',0,.08],
 ['晋江楼东廊',*J(63,-52),1.96,'Jinjiang',0,.13],
 ['东门片区俯瞰',*J(169,-287),2.503,'Gate',159,-.44],
 ['东门南步道',*T(486,-29.7,0)[:2],2.73,'Gate',0,.012]]
names=json.loads(walk.split('const DATA=')[1].split(';</script>')[0])['stops']
assert set(i[4] for i in stops)<=set(s['id'] for s in names)
walk=walk.replace('async function visit(i,wanted=mode,keep=false){',"""let roadStop=null;
const routes8="""+json.dumps(stops,ensure_ascii=False)+""";
async function visit(i,wanted=mode,keep=false,point=null){""").replace("  const from=mode;mode=wanted;","""  const from=mode;mode=wanted;
  roadStop=point;
  if(point){
    at=i;az=baseAz=point[3];fov=78;
    const height=world.height(point[1],point[2]);
    if(mode===1&&height<0)throw Error('落点不在步道上');
    zAim=mode===1?height+1.68:point[5];eye=[point[1],point[2],zAim];alt=point[6]??(mode===1?-.04:-.35);if(point[5]>80)fov=71;
  }else""").replace("  syncMenu();draw();if(parent!==window)","""  syncMenu();
  if(roadStop){
    $('#title').textContent=roadStop[0];
    $('#kicker').textContent='V8.1　/　'+(mode===1?'步行':'俯瞰');
    for(const el of document.querySelectorAll('#places button,#atlasList button'))el.setAttribute('aria-pressed','false');
  }
  if(parent!==window)parent.postMessage({type:'v8-view',name:roadStop?.[0]||''},location.origin);
  draw();if(parent!==window)""").replace("if(!e.repeat&&code==='KeyR'){visit(at);return}","if(!e.repeat&&code==='KeyR'){visit(at,mode,false,roadStop);return}")
walk=walk.replace('function visitLink(){',"""window.addEventListener('message',e=>{
 if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='v8-go'||!Number.isInteger(e.data.index))return;
 const point=routes8[e.data.index];if(!point)return;
 visit(spots.findIndex(s=>s.id===point[4]),point[5]?2:1,false,point);
});
function visitLink(){""")
walk=walk.replace('>全景</button>','>原版全景</button>')
write('assets/walk.html',walk)
bar='<div id="roadlinks" aria-label="路网实景定位"><b>V8.1 路网</b>'+''.join('<button disabled aria-pressed="false">'+r[0]+'</button>' for r in stops)+'</div>'
page=template('index.html').replace('<title>云游福大','<title>本地 V8.1 · 云游福大').replace('FUZHOU UNIVERSITY &nbsp; / &nbsp; QISHAN','QISHAN &nbsp; / &nbsp; V8.1 本地版').replace('<section id="free" hidden>',bar+'<section id="free" hidden>').replace('环校飞行与自由漫游采用第四版轻量模型，高清短片采用第五版。','环校飞行、步行和自由飞行采用 V8.1 路网。全景照片、章节缩略图和高清短片保留旧版。').replace('拖动全景可环顾','点击 V8.1 路网按钮可直达新路段，拖动旧版全景可环顾').replace('非官方校园三维作品','本地 V8.1 · 非官方校园三维作品').replace('部分建筑与地形为近似还原','实时模型已更新，静态全景及短片为旧版')
page=page.replace('id="share"','id="share" hidden')
write('index.html',page)
write('style.css',template('style.css')+"""
#share,#roadlinks:has(+ #free[hidden]){display:none!important}
#roadlinks{display:flex;align-items:center;gap:6px;overflow:auto;white-space:nowrap;padding:0 0 10px;color:#0e4749;scrollbar-width:thin}
#roadlinks b{order:-2;font-size:13px;margin-right:5px}
#roadlinks button:nth-of-type(n+7){order:-1}
#roadlinks button{font-size:13px;background:#fff;border-radius:22px;padding:7px 14px;border:1px solid #d0dcd6}
#roadlinks button:disabled{opacity:.6}
#roadlinks button[aria-pressed=true],#roadlinks button:hover{background:#103d40;color:white}
#free{height:calc(100dvh - 183px)}
@media(max-width:700px){#roadlinks button{padding:6px 10px}#free{height:calc(100dvh - 195px)}}
""")
write('app.js',template('app.js')+"""
;(()=>{
const frame=document.getElementById('walker'), buttons=[...document.querySelectorAll('#roadlinks button')];
let startEast=new URLSearchParams(location.search).has("east");
buttons.forEach((b,index)=>b.onclick=()=>{frame.contentWindow.postMessage({type:'v8-go',index},location.origin);frame.focus()});
window.addEventListener('message',e=>{
  if(e.source!==frame.contentWindow||e.origin!==location.origin||e.data?.type!=='v8-view')return;
  buttons.forEach(b=>{b.disabled=false;b.setAttribute('aria-pressed',b.textContent===e.data.name?'true':'false')});
  if(startEast){startEast=false;buttons[10].click()}
});
})();
""")


