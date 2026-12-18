"""Run the shipped preview over loopback and check the packaged route switches."""
from pathlib import Path
import subprocess,os,sys,urllib.request,hashlib
R=Path(__file__).resolve().parents[1]
os.chdir(R)
scratch=R/'.local'/'qa'
scratch.mkdir(parents=True,exist_ok=True)
os.environ['FZU_SNAPSHOTS']=str(scratch)
def run(cmd,log):
    with (scratch/log).open('w',encoding='utf8') as f:
        subprocess.run(cmd,check=True,stdout=f,stderr=subprocess.STDOUT)
os.environ['PYTHONUTF8']='1'
server=subprocess.Popen([sys.executable,'-B','src/preview.py','--no-browser'],stdout=subprocess.PIPE,text=True)
try:
    url=server.stdout.readline().strip()
    assert url.startswith('http://127.0.0.1:')
    web=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    for name in ('','assets/map.svg','assets/flight-data.js','assets/terrain.bin','assets/flight.bin','assets/walk.html'):
        data=web.open(url+name,timeout=12).read()
        assert data==(R/'site'/(name or 'index.html')).read_bytes()
    response=web.open(urllib.request.Request(url+'assets/qishan.mp4',headers={'Range':'bytes=210-359'}),timeout=12)
    assert response.status==206 and len(response.read())==150
    os.environ['FZU_TEST_URL']=url
    for name in ['qa','verify']:
        run(['node',str(R/(name+'.cjs'))],name+'_local.log')
        print('Passed:',name)
finally:
    server.terminate()
    server.wait(timeout=5)

