// ===================== FOOTBALL PREVIEW: animation, cameras, HUD, loop =====================
const IS_TOUCH=(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||('ontouchstart' in window);
if(IS_TOUCH){document.body.classList.add('touch');qualityKey='low';quality=QUALITY.low;sun.shadow.mapSize.set(quality.shadow,quality.shadow)}
const camS={fx:PX,fz:PZ,yaw:0,fpYaw:0,fpPitch:-.05,init:false,lastCam:-1};
const lerpAng=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;

function animatePlayers(dt){
  const fp=FB.cam===2;
  for(const p of ALL){
    const g=p.g;g.rotation.order='YXZ';g.position.set(p.x,PY,p.z);g.rotation.y=p.yaw;
    const k=clamp(p.speed/7,0,1),sw=Math.sin(p.phase*2.2);
    let lx=sw*.95*k,rx=-sw*.95*k,al=-sw*.8*k,ar=sw*.8*k,lean=-.14*k,roll=0,dy=0;
    if(p.idx===0&&p.state==='idle'){al=ar=.25}
    if(p.kickAnim<.34){const t=p.kickAnim/.34;rx=t<.35?lerp(0,-1.0,t/.35):lerp(-1.0,1.8,Math.min(1,(t-.35)/.3))*(t>.7?1-(t-.7)/.3:1);lean=-.2;al=1.0;ar=-.7}
    if(p.state==='tackle'){lean=-.55;lx=1.2;rx=-.6;al=-1;ar=1}
    if(p.state==='slide'){lean=1.15;dy=-.42;lx=1.5;rx=1.3;al=-1.2;ar=1.2}
    if(p.state==='stun'){lean=.25;lx=rx=0}
    if(p.state==='dive'){const side=-Math.sin(p.yaw)*p.diveDir;roll=-(side>=0?1:-1)*1.25;dy=.12;al=ar=2.7;lean=0}
    if(p.state==='celebrate'){al=ar=2.9;dy=Math.abs(Math.sin(FB.t*7+p.idx))*.35;lx=rx=0;lean=-.05}
    if(p.idx===0&&p.state==='idle'&&k<.1){al=ar=.5}
    p.legL.rotation.x=lx;p.legR.rotation.x=rx;p.armL.rotation.x=al;p.armR.rotation.x=ar;
    g.rotation.x=lean;g.rotation.z=roll;g.position.y=PY+dy+(p.state==='slide'?0:0);
    const hide=fp&&p===human;p.head.visible=p.hair.visible=p.neck.visible=p.torso.visible=p.armL.visible=p.armR.visible=!hide;
  }
  ball.mesh.position.set(ball.x,PY+ball.y,ball.z);ball.mesh.quaternion.copy(ball.q);
  // markers
  const h=human;
  if(h){ringHuman.visible=true;ringHuman.position.set(h.x,PY+.04,h.z);const s=1+.06*Math.sin(FB.t*6);ringHuman.scale.set(s,s,s);
    arrowH.visible=FB.cam!==2;arrowH.position.set(h.x,PY+2.25+.1*Math.sin(FB.t*5),h.z);arrowH.rotation.y=FB.t*2}
  const pt=FB.passTarget;if(pt&&FB.state==='play'){ringTarget.visible=true;ringTarget.position.set(pt.x,PY+.05,pt.z)}else ringTarget.visible=false;
}

function updateCamera(dt){
  const h=human||players[0][9];const asp=innerWidth/innerHeight;
  let fov=45,near=.25;
  if(FB.state==='goal'&&FB.scorer){
    const s=FB.scorer,a=FB.t*.45+1;camera.position.set(s.x+Math.cos(a)*7,PY+2.2,s.z+Math.sin(a)*7);camera.lookAt(s.x,PY+1.3,s.z);fov=55;
  }else if(FB.cam===0){
    const lead=clamp(ball.vx*.55,-9,9);camS.fx=damp(camS.fx,clamp(ball.x+lead,PX-HW+20,PX+HW-20),2.6,dt);camS.fz=damp(camS.fz,PZ+(ball.z-PZ)*.55,2.6,dt);
    camera.position.set(camS.fx,17.5+Math.abs(ball.z-PZ)*.05,PZ+34+(ball.z-PZ)*.3);camera.lookAt(camS.fx,0,camS.fz-2);FB.camYaw=0;fov=asp<1.4?58:40;
  }else if(FB.cam===1){
    const tgt=h.yaw;camS.yaw=lerpAng(camS.yaw,tgt,1-Math.exp(-3.2*dt));
    if(Input.drag)camS.yaw-=Input.mouseDX*.005;FB.camYaw=camS.yaw;
    const f=[-Math.sin(camS.yaw),-Math.cos(camS.yaw)];
    let px=h.x-f[0]*6.4,pz=h.z-f[1]*6.4;px=clamp(px,PX-HW-4.2,PX+HW+4.2);pz=clamp(pz,PZ-HH-4.2,PZ+HH+4.2);
    camera.position.set(px,PY+3.1,pz);camera.lookAt(h.x+f[0]*7,PY+1.0,h.z+f[1]*7);fov=64;
  }else{
    if(camS.lastCam!==2){camS.fpYaw=h.yaw;camS.fpPitch=-.05}
    if(Input.drag){camS.fpYaw-=Input.mouseDX*.006;camS.fpPitch=clamp(camS.fpPitch-Input.mouseDY*.004,-.9,.55)}
    else camS.fpPitch=damp(camS.fpPitch,-.08,1.5,dt);
    FB.camYaw=camS.fpYaw;const f=[-Math.sin(camS.fpYaw),-Math.cos(camS.fpYaw)],k=clamp(h.speed/7,0,1);
    camera.position.set(h.x+f[0]*.2,PY+1.66+Math.sin(h.phase*4.4)*.035*k,h.z+f[1]*.14);
    camera.quaternion.setFromEuler(new THREE.Euler(camS.fpPitch-.04*k*Math.sin(h.phase*2.2),camS.fpYaw,Math.sin(h.phase*2.2)*.012*k,'YXZ'));
    fov=asp<1.4?88:76;near=.08;
  }
  camS.lastCam=FB.cam;
  if(camera.near!==near){camera.near=near}
  camera.fov=damp(camera.fov,fov,6,dt);camera.updateProjectionMatrix();
  if(FB.state==='goal')camS.lastCam=-1;
}

// ---------- lighting ----------
function setLighting(night){
  FB.night=night;Env.paused=true;Env.time=night?20.6:15.8;Env.update(0,true);
  Object.assign(sun.shadow.camera,{left:-80,right:80,top:60,bottom:-60,near:5,far:520});sun.shadow.camera.updateProjectionMatrix();
  if(night){sun.color.set(0xfff0da);sun.intensity=1.5;moon.intensity=.2;hemi.intensity=.42;hemi.color.set(0x8fa6ff);hemi.groundColor.set(0x1a2a1a)}
}
function lightRig(){if(FB.night){sun.target.position.set(PX,0,PZ);sun.position.set(PX+34,85,PZ+42)}else updateLightRig({x:PX,z:PZ})}

// ---------- HUD ----------
const radar=$('radarC'),rg=radar.getContext('2d');
function drawRadar(){
  const W=radar.width,H=radar.height,m=12,sx=(W-2*m)/(2*HW),sz=(H-2*m)/(2*HH);
  rg.clearRect(0,0,W,H);rg.fillStyle='#16301f';rg.fillRect(m,m,W-2*m,H-2*m);rg.strokeStyle='rgba(255,255,255,.55)';rg.lineWidth=1.5;rg.strokeRect(m,m,W-2*m,H-2*m);
  rg.beginPath();rg.moveTo(W/2,m);rg.lineTo(W/2,H-m);rg.stroke();rg.beginPath();rg.arc(W/2,H/2,9.15*sx,0,TAU);rg.stroke();
  for(const s of[0,1]){const x0=s?W-m-16.5*sx:m;rg.strokeRect(x0,H/2-20.16*sz,16.5*sx,40.32*sz)}
  const P=(x,z)=>[m+(x-PX+HW)*sx,m+(z-PZ+HH)*sz];
  for(const p of ALL){const[x,y]=P(p.x,p.z);rg.fillStyle=p.team?'#ff4d55':'#4d86ff';rg.beginPath();if(p.idx===0)rg.rect(x-4,y-4,8,8);else rg.arc(x,y,4.2,0,TAU);rg.fill();
    if(p===human){rg.strokeStyle='#ffc233';rg.lineWidth=2.5;rg.beginPath();rg.arc(x,y,8,0,TAU);rg.stroke()}}
  const[bx,by]=P(ball.x,ball.z);rg.fillStyle='#fff';rg.beginPath();rg.arc(bx,by,3.2,0,TAU);rg.fill();rg.strokeStyle='#000';rg.lineWidth=1;rg.stroke();
}
let hudT=0,last={};
function setTxt(id,v){if(last[id]!==v){last[id]=v;$(id).textContent=v}}
function updateHUD(dt){
  hudT+=dt;
  const min=Math.min(90,Math.floor(FB.matchT/(FB.halfLen*2)*90));
  setTxt('s0',FB.score[0]);setTxt('s1',FB.score[1]);
  setTxt('clk',(FB.half===1?'1ST HALF':'2ND HALF')+' · '+min+"'");
  const h=human;if(h){setTxt('meNum',h.num);setTxt('meName',h.name+' · '+({FW:'FW',MF:'MF',DF:'DF',GK:'GK'})[h.role]);
    $('stam').style.width=(h.stam*100)+'%';$('stam').style.background=h.tired?'#ff4d55':'';
    $('pwWrap').style.opacity=h.charge>0?1:0;$('pwr').style.width=(h.charge*100)+'%';
    const hb=ball.owner===h;setTxt('aA',hb?'PASS':'TACKLE');setTxt('aB',hb?'SHOOT':'SLIDE');setTxt('aY',hb?'LOB':'SWITCH')}
  setTxt('camlbl',['BROADCAST','BEHIND PLAYER','HIS EYES'][FB.cam]);
  const big=$('msg');const m=FB.state==='play'?'':FB.msg;if(last.msg!==m){last.msg=m;big.textContent=m;big.classList.toggle('show',!!m);big.dataset.k=FB.state}
  if(FB.msg2T>0){FB.msg2T-=dt;setTxt('msg2',FB.msg2);$('msg2').classList.add('show')}else $('msg2').classList.remove('show');
  if(hudT>.07){hudT=0;drawRadar()}
  if(FB.state==='full'&&!last.endShown){last.endShown=1;$('endScore').textContent=FB.score[0]+' – '+FB.score[1];$('endTxt').textContent=FB.score[0]>FB.score[1]?'VICTORY':FB.score[0]<FB.score[1]?'DEFEAT':'DRAW';$('end').classList.add('show')}
}

// ---------- touch ----------
(function bindTouch(){
  const hold=(id,code)=>{const el=$(id);const on=e=>{e.preventDefault();Input.keys.add(code);Input.pressed.add(code);el.classList.add('down')},off=e=>{e.preventDefault();Input.keys.delete(code);el.classList.remove('down')};
    el.addEventListener('pointerdown',on);['pointerup','pointercancel','pointerleave'].forEach(t=>el.addEventListener(t,off))};
  hold('tA','KeyJ');hold('tB','KeyK');hold('tY','KeyL');hold('tS','ShiftLeft');hold('tC','KeyC');hold('tP','KeyP');
  const st=$('stick'),kn=$('knob');let id=null;
  const upd=e=>{const r=st.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=(e.clientX-cx)/(r.width/2),dy=(e.clientY-cy)/(r.height/2);const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l}
    Pad.mx=Math.abs(dx)<.12?0:dx;Pad.my=Math.abs(dy)<.12?0:-dy;kn.style.transform=`translate(${dx*38}px,${dy*38}px)`};
  st.addEventListener('pointerdown',e=>{e.preventDefault();id=e.pointerId;try{st.setPointerCapture(id)}catch(_){}upd(e)});
  st.addEventListener('pointermove',e=>{if(e.pointerId===id)upd(e)});
  const end=e=>{if(e.pointerId===id){id=null;Pad.mx=Pad.my=0;kn.style.transform=''}};st.addEventListener('pointerup',end);st.addEventListener('pointercancel',end);
})();

// ---------- loop ----------
let lastT=performance.now(),acc=0;
function frame(now){
  requestAnimationFrame(frame);
  let dt=Math.min((now-lastT)/1000,.05);lastT=now;
  if(FB.state==='boot')return;
  const prs=Input.pressed;
  if(FB.started){
    if(prs.has('KeyC')||prs.has('Tab')){FB.cam=(FB.cam+1)%3}
    if(prs.has('KeyN')){setLighting(!FB.night)}
    if(prs.has('KeyP')||prs.has('Escape')){FB.paused=!FB.paused;$('pause').classList.toggle('show',FB.paused)}
  }
  const run=FB.started&&!FB.paused;
  if(run){
    updateCamera(dt);   // sets FB.camYaw for input mapping
    humanActions(dt);
    acc+=dt*FB.speed;let n=0;while(acc>=1/90&&n<10){simStep(1/90);acc-=1/90;n++}if(n===10)acc=0;
  }else updateCamera(0.016);
  animatePlayers(dt);
  World.updateMats(dt);LM.lit.forEach(f=>f());lightRig();
  crowdU.uTime.value+=dt;crowdU.uAmp.value=.035+FB.excite*.3;Sfx.update(FB.excite);
  gradePass.uniforms.uTime.value=now/1000;
  updateHUD(dt);
  composer.render();Input.endFrame();
}
function startMatch(){
  $('intro').classList.add('hide');$('hud').classList.add('show');FB.started=true;lastT=performance.now();Sfx.init();setTimeout(()=>Sfx.whistle(1),200);camS.lastCam=-1;
}
function restartMatch(){FB.score=[0,0];FB.matchT=0;FB.half=1;FB.ended=false;last.endShown=0;$('end').classList.remove('show');startKickoff(0)}
$('startBtn').onclick=startMatch;$('again').onclick=restartMatch;$('resume').onclick=()=>{FB.paused=false;$('pause').classList.remove('show')};
$('intro').addEventListener('pointerdown',e=>{if(FB.state!=='boot'&&!FB.started&&e.target.id!=='startBtn'&&$('startBtn').classList.contains('ready'))startMatch()});
addEventListener('keydown',e=>{if(!FB.started&&FB.state!=='boot'&&(e.code==='Enter'||e.code==='Space'))startMatch()});
window.focus();

async function boot(){
  const tick=()=>new Promise(r=>requestAnimationFrame(r)),prog=(p,t)=>{$('bar').style.width=(p*100|0)+'%';$('loadMsg').textContent=t};
  FB.state='boot';prog(.1,'Setting up renderer');buildComposer();setLighting(true);await tick();
  prog(.3,'Building the stadium');buildStadium();await tick();
  prog(.55,'Signing the players');buildPlayers();buildBall();buildNets();await tick();
  prog(.75,'Filling the stands');buildCrowd();await tick();
  startKickoff(0);FB.state='kickoff';FB.stateT=1e9;   // frozen until the player starts
  for(const p of ALL){p.g.rotation.order='YXZ'}
  prog(1,'Ready');$('startBtn').classList.add('ready');$('bar').parentElement.style.opacity=0;$('loadMsg').textContent='';
  FB.stateT=2.4;FB.bootDone=true;
  camS.fx=PX;updateCamera(.016);
}
requestAnimationFrame(frame);
boot().catch(e=>{console.error(e);$('loadMsg').textContent='Error: '+e.message});
window.__fb={FB,ball,players,get human(){return human},Input,Pad,start:startMatch,setLighting,setCam:c=>FB.cam=c,simStep,shoot,passTo,renderer,composer:()=>composer,quality:setQuality};
