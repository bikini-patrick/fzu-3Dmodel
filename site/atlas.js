'use strict';
function createAtlas(onJump) {
 const el=id=>document.getElementById(id),map=el('map'),plane=el('plane'),pins=el('pins'),dot=el('marker'),arrow=dot.firstElementChild;
 const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
 const labels={
 flight:[
 ['东门',624,239],['嘉锡大道',475,175],['思勤湖',310,72],['图书馆',191,110],['公共教学区',31,226],['邵武楼',-191,313],
 ['化学学院',-171,228],['丁香园',-395,-160],['生活区',-410,-320],['紫荆园',-384,-573],['64 号楼',-521,-689],['望舒湖',-456,-770],['校园全景',-588,-423],['教学楼群',-90,85],['北区学院',170,595],['北区工科组团',600,543],['晋江楼',531,385]],
 film:[
 ['中轴',409,180],['东门',624,239],['图书馆',191,110],['公共教学区',31,226],['晋江楼',531,385],['邵武楼',-191,313],
 ['俊枝楼',-26,-152],['紫荆园',-384,-572],['64 号楼',-521,-689],['体育综合馆',-127,-563],['大学科技园',640,-642],['科技园 7 号楼',407,-707],
 ['山北行政楼',484,5],['山南行政楼',230,-420],['福友阁',451,-439],['翠微湖',344,-389],['中轴远眺',325,154]]};
 let duration=1,walked=0,track,photos,steps,stations,points,loc,active=-1,w=0,h=0,k=1,z=1,cx=0,cy=0,following=false,lastPose,scheduled=0;
 const path=el('done'),route=el('route'),dots=el('waypoints');
 // Distances use 3D coordinates in local metres. Hard cuts start new subpaths.
 function bind(data,isFilm){
  duration=data.duration;walked=0;track=data.samples;photos=isFilm;stations=data.chapters;loc=isFilm?labels.film:labels.flight;
  active=-1;lastPose=null;steps=new Float64Array(track.length);points=new Float64Array(track.length);
  const starts=new Set(stations.map(c=>Math.round(c.t*30)));let d='';
  for(let i=0;i<track.length;i++){
   const [t,x,y,a]=track[i],b=track[i-1],jump=!i||(isFilm&&starts.has(i));
   if(i){steps[i]=steps[i-1]+(jump?0:Math.hypot(x-b[1],y-b[2],a-b[3]));points[i]=points[i-1]+(jump?0:Math.hypot(x-b[1],y-b[2]))}
   d+=(jump?'M':'L')+x.toFixed(2)+' '+(-y).toFixed(2);
  }
  ['shadow','base','done'].forEach(id=>el(id).setAttribute('d',d));
  path.style.display=isFilm?'none':'';
  pins.replaceChildren();dots.replaceChildren();
  stations.forEach((c,i)=>{
   const [name,x,y]=loc[i],button=document.createElement('button');button.textContent=name;button.className='label';button.title='跳至 '+c.name;button.onclick=()=>onJump(i);pins.append(button);
   const p=track[Math.round(c.t*(isFilm?30:20))],q=document.createElementNS('http://www.w3.org/2000/svg','circle');
   q.setAttribute('cx',p[1]);q.setAttribute('cy',-p[2]);dots.append(q);
  });
  reset();return steps.at(-1)
 }
 function bounds(){
  w=map.clientWidth;h=map.clientHeight;if(!w||!h)return;
  k=Math.min(w/1880,h/1980)*z;
  // Keep a square base layer, with margins filled in the same neutral tone on wider displays.
  cx=clamp(cx,-Math.max(0,1100-w/(2*k)),Math.max(0,1100-w/(2*k)));
  cy=clamp(cy,-Math.max(0,1100-h/(2*k)),Math.max(0,1100-h/(2*k)));
  if(!photos)path.style.strokeDasharray=(walked*k)+'px 100000px';
  const size=k*2200;
  plane.style.width=plane.style.height=size+'px';
  plane.style.transform='translate('+(w/2-k*(cx+1100))+'px,'+(h/2+k*(cy-1100))+'px)';
  for(const b of dots.children)b.setAttribute('r',3.4/k);
  const sizeM=[5,10,20,50,100,200,500].filter(r=>r*k<=69).at(-1)||5;
  el('ruler').textContent=sizeM+' m';el('ruler').style.width=sizeM*k+'px';
  el('locate').setAttribute('aria-pressed',following);el('plus').disabled=z>=6;el('minus').disabled=z<=1;
  paintLabels();if(lastPose)marker(...lastPose);
 }
 function paintLabels(){
  if(!stations||!w)return;
  const occupied=[[0,0,43,60],[w-55,0,55,177],[0,h-36,75,36],[w-139,h-21,140,21]];
  const list=[active, ...(photos?[1,2,8,4,6,14,10,9,3,12,5,11,7,13,0,15,16]:[0,3,10,16,5,7,14,9,2,4,15,8,1,11,6,13,12])].filter(i=>i>=0);
  const done=new Set();let n=0;
  for(const i of list){
   if(done.has(i))continue;done.add(i);const [name,x,y]=loc[i],btn=pins.children[i];
   btn.classList.toggle('is-on',i===active);btn.setAttribute('aria-pressed',i===active);
   const xx=w/2+(x-cx)*k,yy=h/2-(y-cy)*k;
   const bw=14+Array.from(name).reduce((s,ch)=>s+(/[\x00-\x7f]/.test(ch)?6:11.6),0),bh=22;
   btn.hidden=true;
   if(xx<-20||xx>w+20||yy<-20||yy>h+20||n>Math.max(9,w*h/17800)*Math.sqrt(z))continue;
   const choices=[[xx-bw/2,yy-29],[xx-bw/2,yy+8],[xx-bw-8,yy-10],[xx+8,yy-10]];
   for(let [l,t] of choices){
    if(l<4||l+bw>w-4||t<4||t+bh>h-4)continue;
    if(occupied.some(([u,v,b,d])=>l<u+b+4&&l+bw+4>u&&t<v+d+4&&t+bh+4>v))continue;
    btn.style.left=Math.round(l)+'px';btn.style.top=Math.round(t)+'px';btn.hidden=false;occupied.push([l,t,bw,bh]);n++;break;
   }
  }
 }
 function marker(x,y,head){
   const X=w/2+(x-cx)*k,Y=h/2-(y-cy)*k;
   dot.style.transform='translate('+X.toFixed(1)+'px,'+Y.toFixed(1)+'px)';
   arrow.style.transform='rotate('+head.toFixed(2)+'deg)';
 }
 function update(t,index){
   if(!track)return;
   const f=photos?Math.floor(t*30+1e-5):t*(track.length-1)/duration;
   const j=clamp(Math.floor(f),0,track.length-1),v=track[j],r=track[j+1]||v;
   const u=photos?0:clamp(f-j,0,1),a=n=>v[n]+(r[n]-v[n])*u;
   const x=a(1),y=a(2),deg=90-a(4)*180/Math.PI,bearing=((Math.round(deg)%360)+360)%360;
   const along=arr=>arr[j]+((arr[j+1]??arr[j])-arr[j])*u;
   if(!photos){walked=along(points);path.style.strokeDasharray=(walked*k)+'px 100000px'}
   if(active!==index){active=index;paintLabels()}
   lastPose=[x,y,deg];
   if(following){cx=x;cy=y;if(!scheduled)scheduled=requestAnimationFrame(()=>{scheduled=0;bounds()})}
   else marker(x,y,deg);
   const write=(id,value)=>{const node=el(id);if(node.textContent!==value)node.textContent=value};
   write('km',(along(steps)/1000).toFixed(2));write('alt',a(3).toFixed(1));
   write('degree',bearing+'°');write('direction',['北','东北','东','东南','南','西南','西','西北'][Math.round(bearing/45)%8]);
 }
 function reset(){z=1;following=false;cx=cy=0;bounds()}
 function zoom(fac,dx=0,dy=0){
   const old=k;z=clamp(z*fac,1,6);k=Math.min(w/1880,h/1980)*z;
   if(!following){cx+=dx/old-dx/k;cy+=dy/k-dy/old}
   if(z===1)return reset();bounds();
 }
 el('locate').onclick=()=>{
  if(following||!lastPose)return reset();following=true;z=Math.max(2.25,z);
  [cx,cy]=lastPose;bounds();
 };
 el('plus').onclick=()=>zoom(1.36);el('minus').onclick=()=>zoom(1/1.36);
 function expand(force){
  const is=map.classList.toggle('expanded',force===undefined?!map.classList.contains('expanded'):force);
  el('expand').querySelector('use').setAttribute('href',is?'#i-min':'#i-max');
  el('expand').title=is?'缩回地图':'展开地图';el('expand').setAttribute('aria-label',el('expand').title);bounds()
 }
 el('expand').onclick=()=>expand();
 map.onwheel=e=>{if(e.ctrlKey)return;e.preventDefault();const b=map.getBoundingClientRect();zoom(Math.exp(-clamp(e.deltaY,-220,220)*.0017),e.clientX-b.left-w/2,e.clientY-b.top-h/2)};
 const fingers=new Map();
 function gap(){const [a,b]=fingers.values();return Math.hypot(a[0]-b[0],a[1]-b[1])}
 map.onpointerdown=e=>{if(e.button!==0||e.target.closest('button,a'))return;map.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY])};
 map.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return;const prev=fingers.get(e.pointerId),d=fingers.size===2?gap():0;
  fingers.set(e.pointerId,[e.clientX,e.clientY]);following=false;
  if(d>0)return zoom(gap()/d);
  cx-=(e.clientX-prev[0])/k;cy+=(e.clientY-prev[1])/k;bounds();
 };
 map.onpointerup=map.onpointercancel=map.onlostpointercapture=e=>fingers.delete(e.pointerId);
 new ResizeObserver(()=>{if(track)bounds()}).observe(map);
 return {bind,update,reset,expand};
}
