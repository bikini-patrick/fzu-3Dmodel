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
 p.setDefaultTimeout(live?110000:18000);
 await p.goto(url,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>document.querySelector('#wait').hidden&&+document.querySelector('#seek').value>.2);
 console.log('Start',await p.title(),await p.getAttribute('body','data-mode'),await p.locator('#toast').textContent());
 assert.equal(await p.getAttribute('body','data-mode'),'flight');
 assert.equal(await p.locator('#rail .card').count(),17);
 await p.locator('#rail .card').nth(3).click();await p.waitForTimeout(650);assert.equal(await p.innerText('#current'),'图书馆与日晷');
 await p.screenshot({path:path.join(process.env.FZU_SNAPSHOTS||process.cwd(),'preview.jpg'),quality:82,fullPage:true});
 for(let width of [320,390,768,1024]){await p.setViewportSize({width,height:844});await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)}
 await p.setViewportSize({width:390,height:844});
 await p.screenshot({path:path.join(process.env.FZU_SNAPSHOTS||process.cwd(),'mobile.jpg'),quality:82,fullPage:true});
 console.log('Flight and layouts OK');
 await p.click('nav [href="#film"]');await p.waitForFunction(()=>document.querySelector('#film').currentTime>.15);
 console.log('Film',await p.evaluate(()=>document.querySelector('video').duration));
 await p.locator('#rail button').nth(10).click();await p.waitForFunction(()=>document.querySelector('video').currentTime>=23.5&&!document.querySelector('video').seeking);
 await p.click('nav [href="#walk"]');const frame=p.frameLocator('#walker');
 await frame.locator('#load').waitFor({state:'hidden'});console.log('Pano',await frame.locator('#title').innerText());
 await frame.locator('#fly').click();await frame.locator('#fly[aria-pressed=true]').waitFor({state:'visible'});await frame.locator('#load').waitFor({state:'hidden'});
 await frame.locator('#walk').click();await p.waitForTimeout(450);assert.equal(await frame.locator('#walk').getAttribute('aria-pressed'),'true');
 console.log('Walk',await frame.locator('#title').textContent(),errs);assert.deepEqual(errs,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,650),e.stack.split('\n').slice(-3));process.exitCode=1}).finally(()=>local.close());

