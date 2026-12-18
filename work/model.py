import bpy,sys,os,runpy
from pathlib import Path
base=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base/'src'))
os.environ['FZU_DEVICE']='CPU'
if 'export' not in sys.argv:
    runpy.run_path(str(base/'src/build.py'),run_name='__main__')
bpy.ops.wm.open_mainfile(filepath=str(base/'output/Qishan-V8.1.blend'))
s=bpy.context.scene
print('REOPEN',s.name,len(s.objects),len(bpy.data.images),flush=True)
assert s.cycles.device=='CPU'
assert any('下穿坡道' in o.name for o in s.objects)
assert not any(o.name=='生活区 · 通行带' for o in s.objects)
runpy.run_path(str(base/'src/export_preview.py'),run_name='__main__')
