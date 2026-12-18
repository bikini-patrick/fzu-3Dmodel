// Time is owned by the parent so the map and the camera can never drift apart.
(() => {
 const route=window.FLIGHT;
 if(!route||!route.samples.length)throw Error('缺少飞行数据');
 const world=worldPass();
 const track=route.samples;
 const count=track.length-1;
 const course=norm([.86,-.58,1.02]);
 let t=0,pending=false,loaded=false,ready=false,prev=-1,drawTime=0,prevT=0;
 let quality=innerWidth<=640?896:1280,check=0,avg=34;
 let refine;
 const pose=time=>{
   const j=clamp(time/route.duration*count,0,count),i=Math.min(Math.floor(j),count-1),u=j-i;
   const from=track[i],to=track[i+1];
   return from.slice(1).map((x,n)=>x+(to[n+1]-x)*u);
 };
 function schedule(){
   if(loaded&&!pending&&!window.failed){pending=true;requestAnimationFrame(draw)}
 }
 function paint(still){
   const [x,y,z,az,alt]=pose(t);
   const w=cvs.clientWidth,h=cvs.clientHeight;
   if(!w||!h)return false;
   const ratio=min(max(devicePixelRatio||1,still?1.9:1.3),(still?2048:quality)/max(w,h));
   const width=Math.max(1,Math.round(w*ratio)),height=Math.max(1,Math.round(h*ratio));
   if(cvs.width!==width||cvs.height!==height){cvs.width=width;cvs.height=height}
   const aspect=w/h;
   const vf=tan(24.5*rad)*Math.pow(clamp((16/9)/aspect,.68,2.35),.53);
   world.render([x,y,z],az,alt,vf*aspect,vf,course,false);
   return true;
 }
 function draw(ms){
   pending=false;
   if(window.failed)return;
   // Estimate frame cost only during continuous playback; a stalled parent should
   // not force a lower resolution when the viewer resumes.
   if(prev>=0&&ms>prev&&ms-prev<500&&t!==prevT&&abs(t-prevT)<.7){
     avg=.85*avg+.15*max(drawTime,ms-prev);
     if(++check>=20){
        if(avg>47)quality=Math.max(576,Math.round(quality*.8));
        if(avg<24)quality=Math.min(1664,Math.round(quality*1.16));
        check=0;
     }
   }
   const before=performance.now();
   prev=ms;prevT=t;
   if(!paint(false))return;
   drawTime=performance.now()-before;
   if(!ready){
      if(g.getError()!==g.NO_ERROR||g.isContextLost())throw Error('三维场景载入失败');
      ready=true;window.parent.postMessage({type:'fzu-ready'},'*')
   }
   clearTimeout(refine);
   refine=setTimeout(()=>{if(!pending&&!window.failed&&prevT===t)paint(true)},360)
 }
 addEventListener('message',e=>{
    if(e.source!==window.parent||e.data?.type!=='fzu-time'||!Number.isFinite(e.data.time))return;
    const next=clamp(e.data.time,0,route.duration);
    if(next!==t){t=next;schedule()}
 });
 cvs.addEventListener('webglcontextlost',()=>window.flightFailure('浏览器已暂停图形加速'));
 addEventListener('resize',schedule);
 if('ResizeObserver' in window)new ResizeObserver(schedule).observe(cvs);
 world.load().then(()=>{loaded=true;schedule()}).catch(()=>window.flightFailure('无法载入校园模型'));
})();
