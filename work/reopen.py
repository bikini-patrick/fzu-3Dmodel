import bpy
from pathlib import Path
R=Path(__file__).resolve().parents[1]
bpy.ops.wm.open_mainfile(filepath=str(R/'output/Qishan-V8.1.blend'))
s=bpy.context.scene
cams=[o for o in s.objects if o.name.startswith('V8_') and o.type=='CAMERA']
assert len(cams)==6
views=sorted([o for o in s.objects if o.name.startswith('V81_') and o.type=='CAMERA'],key=lambda o:o.name)
assert len(views)==4 and s.camera==views[0]
for title in ('晋江楼 · 四面通廊与南广场','东门 · 广场侧过街线','晋江楼 · 赭红步道'):
    assert s.objects.get(title) and len(s.objects[title].data.polygons)>0
print('New views:',[v.name for v in views])
print('V8 views:',[x.name for x in cams])
print('packed images',[(im.name,bool(im.packed_file)) for im in bpy.data.images])
assert all(im.packed_file for im in bpy.data.images if im.source=='FILE')
assert len(s.objects)>13000 and s.cycles.device=='CPU'
assert len([o for o in s.objects if '下穿坡道' in o.name])==1
assert not any(o.name=='生活区 · 通行带' for o in s.objects)
print('Verified',s.name,len(s.objects),len(bpy.data.meshes))
if '--proof' in __import__('sys').argv:
    import sys
    s.render.resolution_x=1120;s.render.resolution_y=630
    s.cycles.samples=5;s.cycles.max_bounces=2
    s.cycles.use_denoising=True
    s.render.threads_mode='FIXED';s.render.threads=10
    s.render.image_settings.file_format='JPEG';s.render.image_settings.quality=94
    for n,view in enumerate(views,1):
        if '--only' in sys.argv and str(n) not in sys.argv:continue
        s.camera=view
        s.render.resolution_x,s.render.resolution_y,s.cycles.samples=(1600,900,9) if n==1 else (1280,720,6)
        s.render.filepath=str(R/('output/Proof-81-%02d.jpg'%n))
        bpy.ops.render.render(write_still=True)
