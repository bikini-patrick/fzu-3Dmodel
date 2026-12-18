"""Offline comparison made from the actual V8 and V8.1 surface packs."""
from network import *
import argparse
from pathlib import Path
parser=argparse.ArgumentParser()
parser.add_argument('--baseline', type=Path, help='optional path to the original V8 quads.gz')
baseline=parser.parse_args().baseline or D.parents[1]/'v8/data/quads.gz'
if not baseline.is_file():parser.error('Provide the optional V8 quads.gz with --baseline to regenerate the comparison. The finished SVG is included.')
from east_frame import J,T,c,s
from shapely.affinity import affine_transform
import xml.etree.ElementTree as ET
clip=east.rect(J,-154,-217,165,103)
def coord(p):
    x,y=p[0]-547.37,p[1]-365.55
    return f'{(154+c*x+s*y)*2:.2f},{(103+s*x-c*y)*2:.2f}'
def path(g):
    if g.is_empty:return ''
    if g.geom_type=='Polygon':
        return ''.join('M'+' '.join(map(coord,r.coords[:-1]))+'Z' for r in (g.exterior,*g.interiors))
    if g.geom_type=='LineString':
        return 'M'+' '.join(map(coord,g.coords))
    return ''.join(path(p) for p in getattr(g,'geoms',[]))
out=['''<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="951" viewBox="0 0 1440 951">
<style>text{font-family:"Microsoft YaHei UI","Microsoft YaHei",sans-serif;fill:#173c3b} .key{font-size:17px}.label{font-size:17px;font-weight:bold;text-anchor:middle;paint-order:stroke;stroke:#fafaf6;stroke-width:5px;stroke-linejoin:round}</style>
<rect width="1440" height="951" fill="#faf9f5"/>
<text x="62" y="47" font-size="15" font-weight="bold" letter-spacing="3">FUZHOU  UNIVERSITY   /   QISHAN    ·    08.1</text>
<text x="60" y="101" font-size="38" font-weight="bold">东门至晋江楼  ·  路网对照</text>
<text x="1376" y="93" font-size="17" text-anchor="end">同一比例尺  /  模型平面投影  /  非测绘图</text>
<path d="M62 126 H1378" stroke="#b5c7bf"/>
<defs><clipPath id="trim"><rect width="638" height="640" rx="12"/></clipPath></defs>''']
def draw(g,fill,stroke='none',w=0):
    d=path(g.intersection(clip).simplify(.17))
    out.append(f'<path d="{d}" fill="{fill}" fill-rule="evenodd" stroke="{stroke}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"/>')
def label(g,name):
    x,y=coord(g).split(',')
    out.append(f'<text class="label" x="{x}" y="{y}">{name}</text>')
for new in (False,True):
    q=read('quads.gz') if new else json.loads(gzip.decompress(baseline.read_bytes()))
    layers={l[1]:l[-1] for l in q['layers']}
    x=(740 if new else 62)
    title='V8.1    专项精修后' if new else 'V8    原路网'
    out.append(f'<text x="{x}" y="169" font-size="23" font-weight="bold">{title}</text><g transform="translate({x} 189)" clip-path="url(#trim)"><rect width="638" height="640" fill="#d7e5cf"/>')
    for key,col in [('奋楫湖','#83bbca'),('步道与广场','#faf8ef'),('公共道路','#869499'),('主干道标线','#fffefb'),('嘉锡大道','#e6d6b4'),('晋江楼 · 四面通廊与南广场','#eee5d7'),('晋江楼 · 赭红步道','#c77554'),('东门 · 翼侧连廊','#e7dfca'),('东门 · 铺地','#f5eddf'),('晋江楼 · 弯道隔离绿带','#689266'),('旗山大道 · 分向标线','#edf5ef'),('旗山大道 · 中央绿化','#729d70'),('东门 · 广场侧过街线','#ffe298'),('东门 · 绿岛','#7c9e69')]:
        if key in layers:draw(shape(layers[key]),col)
    if not new:draw(east.rect(T,493.5,-88,514.5,88),'#869499')
    for name in layers:
        if name.startswith('嘉锡大道 · 花坛'):draw(shape(layers[name]),'#82a16b')
    draw(shape(layers['校园围边']),'#7a7971')
    for _,_,_,kind,g,p in q['buildings']:
        if kind=='tower':continue
        draw(shape(g),'#fffef9' if kind=='podium' else '#c6c8bc','#b3afa0',1.2)
    for sign in (-1,1):draw(east.rect(T,431.85,sign*26.1-2.33,438.15,sign*26.1+2.33),'#72564d')
    draw(east.rect(T,435.7,-19.6,442.3,19.6),'#534e43')
    if new:
        for key in ('gate north','gate south','gate to lobby','east crossing'):
            g=east.routes()[key]
            draw(g,'none','#fff',6)
            draw(g,'none','#006b65',3.4)
        for k in ('front lane','link west','link south','east lane'):
            draw(east.routes()[k],'none','#ffc75c',3.4)
    label(J(0,0),'晋江楼')
    label(T(452,-47),'东门')
    label(T(323,-7),'嘉锡大道')
    label(J(0,77),'北侧道路')
    if new:
        label(J(28,-84),'南广场')
        label(J(-108,-57),'两条联络路')
        label(J(131,-46),'旗山大道')
    out.append('''<path d="M27 607v9h100v-9" stroke="#234544" stroke-width="2" fill="none"/>
    <text x="76" y="603" text-anchor="middle" class="label">50 m</text>
    <g transform="translate(590 52) rotate(-16.5)"><path d="M0 -22L-8 6L0 1L8 6Z" fill="#173c3b"/><text class="label" y="-25">N</text></g></g>''')
out.append('''<path d="M62 868h35" stroke="#006b65" stroke-width="5"/><text x="110" y="875" class="key">已验证步行路线</text>
<path d="M315 868h35" stroke="#ffc75c" stroke-width="5"/><text x="364" y="875" class="key">楼侧通道与联络路</text>
<text x="1378" y="875" class="key" text-anchor="end">线路为模型抽检样例，不表示实际交通组织。</text>
<text x="62" y="919" style="fill:#62716d;font-size:15px">福州大学旗山校区   /   本地对照图      ·      参考校园总平面图与现场照片      ·      © OpenStreetMap contributors  /  ODbL 1.0</text></svg>''')
svg=''.join(out);ET.fromstring(svg)
(D.parent/'output/Roads-81.svg').write_text(svg,encoding='utf8')

