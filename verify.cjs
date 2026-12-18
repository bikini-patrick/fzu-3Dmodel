const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const local=http.createServer((req,res)=>{
 const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^\/fzu-tour\//,'')||'index.html';
 const f=path.resolve(__dirname,'site',rel);if(!f.startsWith(path.join(__dirname,'site')+path.sep)||!fs.existsSync(f)){res.writeHead(404);res.end();return}
 const type={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.mp3':'audio/mpeg','.mp4':'video/mp4','.svg':'image/svg+xml'}[path.extname(f)]||'application/octet-stream';
 const st=fs.statSync(f),start=Number(req.headers.range?.match(/bytes=(\d+)/)?.[1]||0);
 const head={'Content-Type':type,'Accept-Ranges':'bytes','Content-Length':st.size-start};
 if(req.headers.range)head['Content-Range']='bytes '+start+'-'+(st.size-1)+'/'+st.size;
 res.writeHead(req.headers.range?206:200,head);
 const rs=fs.createReadStream(f,{start});rs.pipe(res);req.on('close',()=>rs.destroy());
});
(async()=>{
 const live=process.env.FZU_TEST_URL || null;
 if(live&&!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(live))throw Error('Loopback test URL required');
 if(!live)await new Promise(ok=>local.listen(0,'127.0.0.1',ok));
 const url=live||'http://127.0.0.1:'+local.address().port+'/fzu-tour/';
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await b.newPage({viewport:{width:1440,height:935}});
 const errs=[];p.on('pageerror',e=>{console.log(e.message);errs.push(e.message)});
 p.on('response',r=>{if(r.status()>=400)errs.push(r.status()+' '+r.url())});
 p.on('requestfailed',r=>{if(!r.failure().errorText.includes('ABORTED'))console.log('failed',r.url(),r.failure())});

 p.setDefaultTimeout(40000);
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>document.querySelector('#wait').hidden&&+document.querySelector('#seek').value>.2);
 const out=process.env.FZU_SNAPSHOTS||path.join(__dirname,'.local','views');fs.mkdirSync(out,{recursive:true});
 await p.evaluate(()=>document.querySelector('button.play').click());
 let transforms=new Set();
 assert.equal(await p.locator('#rail .card').count(),17);
 for(let t of [1.8,43.05,63.7,80.4,92,98,155,165]){
    await p.evaluate(t=>{let range=document.querySelector('#seek');range.value=t;range.dispatchEvent(new Event('input'))},t);
    await p.waitForTimeout(780);
    const coord=await p.locator('#marker').evaluate(el=>el.style.transform);
    console.log('flight',t,coord,await p.innerText('#current'));transforms.add(coord);
    await p.screenshot({path:path.join(out,'flight'+t+'.jpg'),quality:89});
 }
 assert.equal(transforms.size,8);
 await p.click('nav [href="#walk"]');
 const frame=p.frameLocator('#walker');
 await frame.locator('#load').waitFor({state:'hidden'});
 for(const i of [0,1,2,3,4,5,6,7,8,9,10,11]){
   const key=p.locator('#roadlinks button').nth(i);
   await key.click();
   const label=await key.innerText();
   await frame.locator('#title').filter({hasText:label}).waitFor();
   await frame.locator('#load').waitFor({state:'hidden'});
   await p.waitForTimeout(440);
   assert.equal(await key.getAttribute('aria-pressed'),'true');
   assert.equal(await frame.locator((i==1||i==10)?'#fly':'#walk').getAttribute('aria-pressed'),'true');
   console.log('place',i,label);
   await p.screenshot({path:path.join(out,'road'+i+'.jpg'),quality:90});
   if([0,4,6,7,8,9,11].includes(i)){
    let fc=p.frames().find(f=>f.url().includes('walk.html'));await fc.locator('canvas').first().click({position:{x:270,y:270}});
    const before=await fc.locator('canvas').first().screenshot();
    await p.keyboard.down('w');await p.waitForTimeout(1400);await p.keyboard.up('w');await p.waitForTimeout(580);
    const after=await fc.locator('canvas').first().screenshot();assert(!before.equals(after),'WASD');
    await p.keyboard.press('r');await p.waitForTimeout(450);
    assert.equal(await frame.locator('#title').innerText(),label);
    console.log('walk and reset verified');
   }
 }
 await p.setViewportSize({width:390,height:844});
 await p.locator('#roadlinks button').nth(7).click();
 await frame.locator('#title').filter({hasText:'晋江楼南广场'}).waitFor();
 await p.waitForTimeout(520);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.screenshot({path:path.join(out,'mobile-east.jpg'),quality:90});
 await p.locator('#roadlinks button').nth(1).click();
 await frame.locator('#title').filter({hasText:'下穿地道'}).waitFor();
 await p.waitForTimeout(620);
 await p.screenshot({path:path.join(out,'mobile.jpg'),quality:90});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await frame.locator('#pano').click();
 await frame.locator('#pano[aria-pressed=true]').waitFor();
 await frame.locator('#load').waitFor({state:'hidden'});
 assert.equal(await frame.locator('#pano').getAttribute('aria-pressed'),'true');
 await p.goto(url+'?east=1#walk',{waitUntil:'domcontentloaded'});
 await p.frameLocator('#walker').locator('#title').filter({hasText:'东门片区俯瞰'}).waitFor();
 console.log('east shortcut ok');console.log('errors',errs);assert.deepEqual(errs,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,600),e.stack.split('\n').slice(-4));process.exitCode=1}).finally(()=>local.close());

