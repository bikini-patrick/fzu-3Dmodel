'use strict';
(()=>{
const $=id=>document.getElementById(id),many=q=>Array.from(document.querySelectorAll(q)),film=$('film'),fly=$('flight'),stage=$('stage'),rail=$('rail'),slider=$('seek');
const theme=new Audio('assets/theme.mp3');theme.loop=true;theme.preload='none';theme.volume=.64;
const clamp=(n,a,b)=>Math.min(Math.max(a,n),b),pad=n=>String(n).padStart(2,'0'),clock=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
const icon=(el,name)=>el.querySelector('use').setAttribute('href','#i-'+name);
const describe=(el,text)=>{el.setAttribute('aria-label',text);el.title=text};
const atlas=createAtlas(i=>{jump(i);if($('map').classList.contains('expanded'))atlas.expand(false)});
let mode='',data,now=0,current=-1,active=false,speed=1,loop=true,quiet=true,ready=false,started=false,failure=false,req=0,prevTime=0,waiter,returnMode='',restore=false,hoverTimer,toaster,helpPlay=false;
let scrollTimer=0,autoResume=false;
const memory={flight:0,film:0},isTour=()=>mode==='flight'||mode==='film';
const isFilm=()=>mode==='film',reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
function toast(msg,ms=3500){clearTimeout(toaster);$('toast').textContent=msg;$('toast').hidden=false;toaster=setTimeout(()=>$('toast').hidden=true,ms)}
function at(t){let i=0;while(i<data.chapters.length-1&&t+1e-6>=data.chapters[i+1].t)i++;return i}
function refreshPlay(){
 if(!active)$('overlay').classList.remove('dormant');
 many('button.play').forEach(b=>{icon(b,active?'pause':'play');describe(b,active?'暂停':'播放')});
 $('largePlay').hidden=active||!$('wait').hidden;
}
function sound(){
 film.muted=quiet;icon($('sound'),quiet?'quiet':'vol');describe($('sound'),quiet?'开启配乐':'关闭配乐');
 if(active&&!quiet&&mode==='flight'&&ready){
   if(theme.paused){theme.currentTime=now%40;theme.play().catch(()=>{if(mode==='flight'&&active&&!quiet){quiet=true;sound()}})}
 }else theme.pause();
}
function schedule(){
 if(req||!active||!isTour()||(!isFilm()&&!ready))return;
 req=requestAnimationFrame(time=>{
  req=0;if(!active||!isTour())return;
  if(isFilm()){paint(film.currentTime)}
  else{
   const dt=prevTime?Math.min(.32,(time-prevTime)/1000):0;prevTime=time;
   const next=now+dt*speed;
   if(next>=data.duration&&!loop){paint(data.duration,true);playing(false);return}
   paint(next%data.duration);
  }
  schedule()
 });
}
function playing(yes){
 if(!isTour())return;
 if(yes&&now>=data.duration-.005)seek(0);
 active=!!yes;prevTime=0;
 if(!active){cancelAnimationFrame(req);req=0;film.pause();theme.pause()}
 else if(isFilm()){
  film.playbackRate=speed;film.muted=quiet;
  film.play().catch(e=>{
    if(mode!=='film'||!active||e.name==='AbortError')return;
    if(!quiet&&e.name==='NotAllowedError'){quiet=true;sound();playing(true);return}
    playing(false);toast('点播放键开始观看。请使用支持 H.264 的浏览器。')
  })
 }
 refreshPlay();sound();schedule();
}
function updateScroll(){
 const vertical=isFilm()&&matchMedia('(min-width:1001px)').matches;
 $('back').disabled=rail.scrollLeft<2;$('forward').disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-3;
 if(vertical)return;
 $('all').title=rail.classList.contains('open')?'收起章节':'展开全部章节';
}
function reveal(i,animate){
 const el=rail.children[i];if(!el)return;
 const b=el.getBoundingClientRect(),r=rail.getBoundingClientRect();
 const behavior=animate&&!reduced?'smooth':'instant';
 if(isFilm()&&matchMedia('(min-width:1001px)').matches){
  if(b.top<r.top+1||b.bottom>r.bottom-3)rail.scrollBy({top:b.top-r.top-(r.height-b.height)*.42,behavior})
 }else if(!rail.classList.contains('open')&&(b.left<r.left||b.right>r.right-1)){
   rail.scrollBy({left:b.left-r.left-(r.width-b.width)/2,behavior})
 }
}
function chapter(i){
 if(current===i)return;
 rail.children[current]?.removeAttribute('aria-current');
 current=i;rail.children[i].setAttribute('aria-current','true');
 $('counter').textContent=pad(i+1);$('current').textContent=data.chapters[i].name;
 clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>reveal(i,true),0);
}
function paint(t,force=false){
 if(!isTour())return;
 now=clamp(t,0,data.duration);memory[mode]=now;
 if(mode==='flight'&&ready)fly.contentWindow.postMessage({type:'fzu-time',time:now},'*');
 if(!force&&paint.lastMode===mode&&Math.abs(paint.last-now)<.018)return;
 paint.lastMode=mode;paint.last=now;
 const i=at(now);chapter(i);atlas.update(now,i);
 $('now').textContent=clock(now);slider.value=now;
 slider.style.setProperty('--played',now/data.duration*100+'%');
 slider.setAttribute('aria-valuetext',clock(now)+' '+data.chapters[i].name)
}
function seek(t){
 if(!isTour())return;
 t=clamp(t,0,data.duration);
 if(isFilm())film.currentTime=t;else if(!quiet)theme.currentTime=t%40;
 prevTime=0;paint(t,true)
}
function jump(i){
 if(!isTour())return;
 const index=(i+data.chapters.length)%data.chapters.length;
 seek(data.chapters[index].t);
 if(!active)playing(true);
}
function build(){
 const length=atlas.bind(data,isFilm());current=-1;
 rail.classList.remove('open');$('all').setAttribute('aria-pressed','false');
 $('all').nextElementSibling.hidden=false;$('all').querySelector('span').textContent='全部';
 rail.replaceChildren();$('ticks').replaceChildren();
 $('total').textContent=clock(data.duration);slider.max=data.duration;
 $('summary').textContent=data.chapters.length+' 段  ·  '+(isFilm()?'40 秒':(length/1000).toFixed(2)+' km');
 data.chapters.forEach((c,i)=>{
  const el=document.createElement('button');
  el.className='card';el.title=c.name;el.setAttribute('aria-label',clock(c.t)+' '+c.name);
  const path='assets/'+(isFilm()?'stills/':'views/')+c.thumb+'.jpg';
  el.innerHTML='<span class="thumb"><img alt="" draggable="false" src="'+path+'"><time>'+clock(c.t)+'</time></span><span class="cardName"><i>'+pad(i+1)+'</i><span>'+c.name+'</span></span>';
  el.onclick=()=>{
   if(rail.classList.contains('open'))$('all').click();
   jump(i);reveal(i,false);
   if(stage.getBoundingClientRect().top < -35)window.scrollTo({top:0,behavior:reduced?'instant':'smooth'});
  };rail.appendChild(el);
  if(i){const tick=document.createElement('i');tick.style.left=100*c.t/data.duration+'%';$('ticks').appendChild(tick)}
 });
 rail.scrollLeft=rail.scrollTop=0;requestAnimationFrame(updateScroll);
}
function fail(msg){
 failure=true;ready=false;clearTimeout(waiter);
 if(mode==='flight'){
  location.replace('#film');toast((msg||'浏览器暂时无法绘制三维模型')+'，已切换至高清短片。',5500);
 }
}
function route(){
 const m=location.hash.slice(1),next=['flight','film','walk'].includes(m)?m:'flight';
 if(next===mode)return;
 if(next==='flight'&&failure){failure=false;started=false;fly.removeAttribute('src')}
 if(isTour()){playing(false);atlas.expand(false)}
 clearTimeout(waiter);autoResume=false;
 mode=next;document.body.dataset.mode=mode;
 many('nav a').forEach(a=>{if(a.hash==='#'+mode)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 $('tour').hidden=!isTour();$('free').hidden=mode!=='walk';
 film.hidden=!isFilm();fly.hidden=mode!=='flight';$('wait').hidden=mode!=='flight'||ready;
 if(mode==='walk'){
   if(!$('walker').hasAttribute('src'))$('walker').src='assets/walk.html';
 }
 else{
   data=isFilm()?FILM:FLIGHT;
   if(isFilm()){film.loop=loop}
   else if(!ready){
    if(!started){started=true;fly.src='assets/flight.html'}
    waiter=setTimeout(()=>{if(!ready&&mode==='flight')fail('三维场景载入超时')},150000)
   }
   build();seek(memory[mode]>=data.duration-.005?0:memory[mode]);playing(!document.hidden);
   if(document.hidden)autoResume=true;
 }
 window.scrollTo(0,0)
}
addEventListener('message',e=>{
 if(e.source!==fly.contentWindow)return;
 if(e.data?.type==='progress'&&mode==='flight')document.querySelector('#wait span').textContent=e.data.text;
 if(e.data?.type==='fzu-ready'){
  ready=true;clearTimeout(waiter);
  if(mode==='flight'){
    $('wait').hidden=true;refreshPlay();paint(now,true);prevTime=0;sound();schedule()
  }
 }
 if(e.data?.type==='fzu-fail')fail(e.data.message)
});
film.onended=()=>{if(isFilm()&&!loop){paint(40,true);playing(false)}};
film.onseeked=()=>{if(isFilm())paint(film.currentTime,true)};
film.onerror=()=>{if(isFilm()){playing(false);toast('无法读取原片，请保留 assets 文件夹并检查 H.264 播放支持。')}};
film.onpause=()=>{if(isFilm()&&active&&film.paused&&!film.ended&&!film.seeking)playing(false)};
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){autoResume=active;if(active)playing(false)}
 else if(autoResume){autoResume=false;playing(true)}
});
function toggle(){playing(!active)}
many('button.play').forEach(b=>b.onclick=toggle);
$('prev').onclick=()=>jump(current-1);$('next').onclick=()=>jump(current+1);
$('overlay').onclick=e=>{if(!e.target.closest('#vidbar,#view'))toggle()};
$('sound').onclick=()=>{quiet=!quiet;sound()};
$('rate').onchange=e=>{speed=Number(e.target.value);film.playbackRate=speed};
$('repeat').onclick=()=>{$('repeat').setAttribute('aria-pressed',loop=!loop);film.loop=loop};
slider.onpointerdown=()=>{restore=active;playing(false)};
slider.oninput=()=>seek(Number(slider.value));
const finishScrub=()=>{if(restore&&isTour()){restore=false;if(now<data.duration||loop)playing(true)}};
window.addEventListener('pointerup',finishScrub);window.addEventListener('pointercancel',finishScrub);
slider.onpointermove=e=>{
 if(e.pointerType!=='mouse')return;
 const r=slider.getBoundingClientRect(),x=clamp(e.clientX-r.left,0,r.width),t=x/r.width*data.duration;
 const o=$('hover');o.hidden=false;o.textContent=clock(t)+'  '+data.chapters[at(t)].name;o.style.left=clamp(x,48,Math.max(48,r.width-48))+'px'
};
slider.onpointerleave=()=>{$('hover').hidden=true};
$('all').onclick=()=>{
 const open=rail.classList.toggle('open');$('all').setAttribute('aria-pressed',open);
 $('all').nextElementSibling.hidden=open;$('all').querySelector('span').textContent=open?'收起':'全部';updateScroll();if(!open)reveal(current,false)
};
rail.onscroll=updateScroll;
function browse(dir){rail.scrollBy({left:dir*rail.clientWidth*.86,behavior:reduced?'instant':'smooth'})}
$('back').onclick=()=>browse(-1);$('forward').onclick=()=>browse(1);
rail.onwheel=e=>{if(rail.scrollWidth-rail.clientWidth>5&&!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX)){e.preventDefault();rail.scrollLeft+=e.deltaY}};
new ResizeObserver(updateScroll).observe(rail);
function syncScreen(){
 const on=!!document.fullscreenElement||stage.classList.contains('zoomed');
 for(const id of ['screen','fullStage','view']){
  const b=$(id);icon(b,on?'min':'max');describe(b,on?'退出全屏':id==='screen'?'网页全屏':'画面全屏')
 }
 $('overlay').classList.remove('dormant')
}
async function full(target){
 try{
   if(document.fullscreenElement)await document.exitFullscreen();
   else if(stage.classList.contains('zoomed'))stage.classList.remove('zoomed');
   else await target.requestFullscreen()
 }catch{
   if(target===stage||isTour())stage.classList.toggle('zoomed');
   else toast('此浏览器可用系统全屏功能')
 }syncScreen()
}
$('overlay').onpointermove=()=>{clearTimeout(hoverTimer);$('overlay').classList.remove('dormant');hoverTimer=setTimeout(()=>{if(active)$('overlay').classList.add('dormant')},2800)};
stage.onfocusin=()=>$('overlay').classList.remove('dormant');
$('screen').onclick=()=>full(document.documentElement);$('fullStage').onclick=$('view').onclick=()=>full(stage);
document.addEventListener('fullscreenchange',syncScreen);
$('guide').onclick=()=>{helpPlay=active;if(active)playing(false);$('help').showModal()};
$('help').onclose=()=>{if(helpPlay&&isTour())playing(true)};
for(const box of many('dialog'))box.onclick=e=>{if(e.target===box&&!(e.clientX>=box.getBoundingClientRect().left&&e.clientX<=box.getBoundingClientRect().right&&e.clientY>=box.getBoundingClientRect().top&&e.clientY<=box.getBoundingClientRect().bottom))box.close()};
document.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]'))return;
 if(e.key==='Escape'){atlas.expand(false);stage.classList.remove('zoomed');syncScreen();return}
 if(e.target.matches('select,input'))return;
 const dir=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;

 if(!isTour())return;
 if(dir){e.preventDefault();jump(current+dir)}
 if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();toggle()}
 if(e.code==='KeyF')full(stage)
});
$('share').onclick=async()=>{
 const url=location.origin+location.pathname+(mode==='flight'?'':'#'+mode);
 try{
  if(navigator.share&&matchMedia('(pointer: coarse)').matches){await navigator.share({title:document.title,url});return}
  await navigator.clipboard.writeText(url);toast('云游链接已复制',2400)
 }catch(e){if(e.name!=='AbortError')window.prompt('复制云游链接',url)}
};
window.addEventListener('hashchange',route);route();
})();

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
