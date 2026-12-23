// ===================== game: cameras, HUD, minimap, objectives, loop =====================
const $=id=>document.getElementById(id);
Env.fmtClock=()=>{const h=Env.time|0,m=((Env.time-h)*60)|0;return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')};
const G={state:'loading',camMode:0,camNames:['CHASE','FAR','HOOD','DRIVER'],mission:0,km:0,top:0,toastT:0,lightsAuto:true,acc:0,t:0,fps:60,fpsAcc:0,fpsN:0,lowT:0};
const MISSIONS=[
  {key:'train',name:'Training Ground',title:'Drive to the Training Ground',msg:'TRAINING GROUND — Drills unlock in the next build.',col:[.2,1,.5]},
  {key:'hq',name:'Club HQ',title:'Meet the manager at Club HQ',msg:'CLUB HQ — Contract talks coming in the next build.',col:[.4,.7,1]},
  {key:'stadium',name:'Stadium',title:'Head to the Stadium for matchday',msg:'STADIUM — Matchday gameplay coming in the next build.',col:[1,.8,.2]},
  {key:'beach',name:'South Beach',title:'Cross the causeway to South Beach',msg:'SOUTH BEACH — Beach life and sponsor deals come in the next build.',col:[1,.4,.8]},
  {key:'home',name:'Home',title:'Drive back home',msg:'HOME — Rest, sleep and customise in the next build.',col:[.6,.8,1]}];

LM.pos.beach={x:0,z:-790,yaw:0};
// ---- objective marker
const beamMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{uCol:{value:new THREE.Color(1,.75,.2)},uTime:GU.uTime},
  vertexShader:'varying float vY;void main(){vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float vY;uniform vec3 uCol;uniform float uTime;void main(){float a=(1.-vY/160.)*.55*(.8+.2*sin(vY*.15-uTime*3.));gl_FragColor=vec4(uCol*2.2,a);}'});
const objBeam=new THREE.Mesh(new THREE.CylinderGeometry(2.4,2.4,160,24,1,true).translate(0,80,0),beamMat);objBeam.frustumCulled=false;scene.add(objBeam);
const ringMat=new THREE.MeshBasicMaterial({color:new THREE.Color(2,1.6,.5),transparent:true,opacity:.8,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
const ring=new THREE.Mesh(new THREE.RingGeometry(7,8,48),ringMat);ring.rotation.x=-PI/2;ring.position.y=.2;scene.add(ring);
function targetPos(){return LM.pos[MISSIONS[G.mission].key]}
function setMission(k){G.mission=k%MISSIONS.length;const m=MISSIONS[G.mission],p=targetPos();objBeam.position.set(p.x,0,p.z);ring.position.set(p.x,.2,p.z);
  beamMat.uniforms.uCol.value.setRGB(...m.col);ringMat.color.setRGB(m.col[0]*2,m.col[1]*2,m.col[2]*2);$('objTitle').textContent=m.title}
function toast(t,sub){const el=$('toast');el.innerHTML='<b>'+t+'</b>'+(sub?'<span>'+sub+'</span>':'');el.classList.add('show');G.toastT=4.2}

// ---- minimap
const mm=$('minimap'),mctx=mm.getContext('2d');
const isPark=(i,j)=>zoneOf(i,j)!=='core'&&!isSpecialBlock(i,j)&&rng((hash2(i,j,3)*4294967295)>>>0)()<.12;
function drawMinimap(){
  const S=mm.width,g=mctx,sc=S/330;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,S,S);g.save();g.beginPath();g.arc(S/2,S/2,S/2-2,0,TAU);g.clip();
  g.fillStyle='#10151e';g.fillRect(0,0,S,S);
  g.translate(S/2,S*.58);g.rotate(Foc.yaw);g.scale(sc,sc);g.translate(-Foc.pos.x,-Foc.pos.z);
  const ci=Math.round(Foc.pos.x/CELL),cj=Math.round(Foc.pos.z/CELL),R=3;
  g.fillStyle='#14506e';g.fillRect(Foc.pos.x-700,BAY.z0,1400,BAY.z1-BAY.z0);g.fillRect(Foc.pos.x-700,-1600,1400,1600+BAY.shoreZ);
  for(let i=ci-R;i<=ci+R;i++)for(let j=cj-R;j<=cj+R;j++){
    const x0=i*CELL+HALF,z0=j*CELL+HALF,s=CELL-2*HALF;let c='#1b2230';
    if(isStadiumBlock(i,j)||waterRow(j)||j<=-10)continue;
    const sp=Object.entries(SPECIAL).find(([k,v])=>v.i===i&&v.j===j);
    if(sp)c={home:'#2f4f9a',train:'#2a7d4a',hq:'#b8922a'}[sp[0]];else if(j===-9)c='#6f6446';else if(j===-7||j===-8)c='#5a3a5c';else if(isPark(i,j))c='#1f4a2d';else{const z=zoneOf(i,j);c=z==='core'?'#27324a':z==='mid'?'#222b3b':'#1c2331'}
    g.fillStyle=c;g.fillRect(x0,z0,s,s);
  }
  g.fillStyle='#455069';g.lineCap='butt';
  for(let i=ci-R;i<=ci+R+1;i++)for(let j=cj-R;j<=cj+R;j++){if(edgeExistsZ(i,j))g.fillRect(i*CELL-RW/2,j*CELL-RW/2,RW,CELL+RW)}
  for(let j=cj-R;j<=cj+R+1;j++)for(let i=ci-R;i<=ci+R;i++){if(edgeExistsX(i,j))g.fillRect(i*CELL-RW/2,j*CELL-RW/2,CELL+RW,RW)}
  g.fillStyle='#2f5f3a';g.fillRect(HOLE.x0,HOLE.z0,HOLE.x1-HOLE.x0,HOLE.z1-HOLE.z0);g.fillStyle='#e8ecf2';g.beginPath();g.ellipse(STAD_CX,STAD_CZ,92,78,0,0,TAU);g.fill();g.fillStyle='#43a043';g.fillRect(STAD_CX-52,STAD_CZ-34,105,68);
  // traffic
  g.fillStyle='#9fb0c8';for(const c of Traffic.cars)if(c.alive)g.fillRect(c.x-2,c.z-2,4,4);
  // objective
  const t=targetPos(),m=MISSIONS[G.mission];g.restore();
  g.save();g.beginPath();g.arc(S/2,S/2,S/2-2,0,TAU);g.clip();
  const dx=t.x-Foc.pos.x,dz=t.z-Foc.pos.z,f=[-Math.sin(Foc.yaw),-Math.cos(Foc.yaw)],r=[Math.cos(Foc.yaw),-Math.sin(Foc.yaw)];
  let sx=(dx*r[0]+dz*r[1])*sc,sy=-(dx*f[0]+dz*f[1])*sc;const cx=S/2,cy=S*.58;let px=cx+sx,py=cy+sy;const maxR=S/2-16,dd=Math.hypot(px-S/2,py-S/2);
  if(dd>maxR){px=S/2+(px-S/2)/dd*maxR;py=S/2+(py-S/2)/dd*maxR}
  g.fillStyle=`rgb(${m.col.map(v=>v*255|0)})`;g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(px,py,7,0,TAU);g.fill();g.stroke();
  // player arrow
  g.translate(cx,cy);g.fillStyle='#ffc233';g.strokeStyle='#000';g.lineWidth=1.5;g.beginPath();g.moveTo(0,-11);g.lineTo(8,9);g.lineTo(0,5);g.lineTo(-8,9);g.closePath();g.fill();g.stroke();
  g.restore();
}
// ---- HUD
const gauge=$('gauge'),gctx=gauge.getContext('2d');
function drawGauge(){
  const g=gctx,W=gauge.width,H=gauge.height,cx=W/2,cy=H*.62,Rr=H*.52;g.clearRect(0,0,W,H);
  const a0=PI*.78,a1=PI*2.22,sp=clamp(Car.speedKmh/300,0,1),rp=clamp((Car.rpm-800)/6700,0,1);
  g.lineCap='round';g.lineWidth=10;g.strokeStyle='rgba(255,255,255,.12)';g.beginPath();g.arc(cx,cy,Rr,a0,a1);g.stroke();
  const gr=g.createLinearGradient(0,0,W,0);gr.addColorStop(0,'#3fb6ff');gr.addColorStop(.6,'#ffc233');gr.addColorStop(1,'#ff3b30');
  g.strokeStyle=gr;g.beginPath();g.arc(cx,cy,Rr,a0,a0+(a1-a0)*sp);g.stroke();
  g.lineWidth=5;g.strokeStyle='rgba(255,255,255,.12)';g.beginPath();g.arc(cx,cy,Rr-16,a0,a1);g.stroke();
  g.strokeStyle=rp>.88?'#ff3b30':'#ffffff';g.beginPath();g.arc(cx,cy,Rr-16,a0,a0+(a1-a0)*rp);g.stroke();
  g.fillStyle='rgba(255,255,255,.5)';g.font='600 10px sans-serif';g.textAlign='center';
  for(let k=0;k<=6;k++){const a=a0+(a1-a0)*k/6;g.fillText(k*50,cx+Math.cos(a)*(Rr+16),cy+Math.sin(a)*(Rr+16)+3)}
}
let hudT=0;
function updateHUD(dt){
  hudT+=dt;if(hudT<1/30)return;hudT=0;
  $('spd').textContent=Math.round(Player.active?0:Car.speedKmh);
  $('gear').textContent=Car.reverse?'R':Car.speedKmh<2&&!Input.throttle?'N':Car.gear+1;
  drawGauge();drawMinimap();
  $('clock').textContent=Env.fmtClock();
  const t=targetPos(),d=Math.hypot(t.x-Foc.pos.x,t.z-Foc.pos.z);$('objDist').textContent=d>1000?(d/1000).toFixed(1)+' km':Math.round(d)+' m';
  const ang=Math.atan2(t.x-Foc.pos.x,-(t.z-Foc.pos.z))+Foc.yaw;$('objArrow').style.transform=`rotate(${(-ang*180/PI)|0}deg)`;
  const zn=zoneOf(Math.round(Foc.pos.x/CELL-.5),Math.round(Foc.pos.z/CELL-.5)),pz=Foc.pos.z;$('district').textContent=pz<BAY.z1&&pz>BAY.z0?'Biscayne Bay':pz<=BAY.z0?(pz<-955?'Ocean':'South Beach'):({core:'Downtown',mid:'Midtown',sub:'Harbor Heights'})[zn];
  $('cam').textContent=(Player.active?['CHASE','FAR','HIS EYES'][Player.view]:G.camNames[G.camMode])+' CAM';
  document.body.classList.toggle('foot',Player.active);{const pr=Player.prompt(),pe=$('prompt');if(pe.textContent!==pr)pe.textContent=pr;pe.classList.toggle('show',!!pr)}$('radio').textContent=Audio.radio?'♪ HARBOR FM':'RADIO OFF';
  $('lights').classList.toggle('on',Car.headlights);
}

// ---- camera
const cam={pos:new THREE.Vector3(),look:new THREE.Vector3(),yawOff:0,pitchOff:0,shake:0,bob:0,init:false,vYaw:0};
const lerpAng=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
function updateCamera(dt){
  if(Player.active){Player.updateCamera(dt);return}
  const sp=Math.abs(Car.vf);
  if(Input.drag){cam.yawOff-=Input.mouseDX*.006;cam.pitchOff=clamp(cam.pitchOff+Input.mouseDY*.004,-.5,.6)}
  else{cam.yawOff=damp(cam.yawOff,0,G.camMode===3?3:1.6,dt);cam.pitchOff=damp(cam.pitchOff,0,2,dt)}
  cam.shake=Math.max(0,cam.shake-dt*2.5);if(Car.impact>.01)cam.shake=Math.max(cam.shake,Car.impact);
  const shk=cam.shake*.25+sp/90*.012;
  let fov=62+clamp(sp/60,0,1)*16;
  const velYaw=sp>3?Math.atan2(-Car.vel.x,-Car.vel.z):Foc.yaw;
  if(G.camMode===3||G.camMode===2){
    const local=G.camMode===3?Car.cockpit.getWorldPosition(new THREE.Vector3()):new THREE.Vector3().fromArray(Car.v.def.hood).applyMatrix4(Car.group.matrixWorld);
    cam.bob+=dt*sp*.9;local.y+=Math.sin(cam.bob)*.004*clamp(sp/20,0,1);
    camera.position.copy(local);camera.near=G.camMode===3?.04:.15;camera.updateProjectionMatrix();
    const e=new THREE.Euler(cam.pitchOff*(-1)+(G.camMode===3?-.03:-.06),cam.yawOff+(G.camMode===3?Car.steerIn*.16:0),0,'YXZ');
    camera.quaternion.copy(Car.group.quaternion).multiply(new THREE.Quaternion().setFromEuler(e));
    fov=G.camMode===3?78+clamp(sp/70,0,1)*10:66+clamp(sp/60,0,1)*14;
    Car.group.visible=true;
  }else{
    if(camera.near!==.15){camera.near=.15;camera.updateProjectionMatrix()}
    const far=G.camMode===1,dist=(far?9.5:6.3)+sp*.018,h=(far?3.6:2.1)+sp*.004;
    const yaw=lerpAng(Foc.yaw,velYaw,clamp(sp/22,0,1)*.65)+cam.yawOff;
    const want=new THREE.Vector3(Foc.pos.x+Math.sin(yaw)*dist,Car.y+h+cam.pitchOff*5,Foc.pos.z+Math.cos(yaw)*dist);
    // keep camera out of buildings
    const look0=new THREE.Vector3(Foc.pos.x,Car.y+1.2,Foc.pos.z);
    let tt=1;const test=(p)=>{let inside=false;World.near(p.x,p.z,(bx)=>{if(bx&&p.x>bx.x0-.4&&p.x<bx.x1+.4&&p.z>bx.z0-.4&&p.z<bx.z1+.4)inside=true});return inside};
    const probe=new THREE.Vector3();for(;tt>.25;tt-=.15){probe.lerpVectors(look0,want,tt);if(!test(probe))break}
    want.lerpVectors(look0,want,Math.max(tt,.25));
    if(!cam.init){cam.pos.copy(want);cam.init=true}
    const k=1-Math.exp(-(far?5:7.5)*dt);cam.pos.lerp(want,k);cam.pos.y=Math.max(cam.pos.y,Car.y+.6);
    camera.position.copy(cam.pos);
    const ahead=new THREE.Vector3(-Math.sin(yaw+PI)*0,0,0);
    cam.look.set(Foc.pos.x-Math.sin(Foc.yaw)*5,Car.y+1.3+cam.pitchOff*3,Foc.pos.z-Math.cos(Foc.yaw)*5);
    camera.lookAt(cam.look);
  }
  if(shk>0.001){camera.position.x+=(Math.random()-.5)*shk;camera.position.y+=(Math.random()-.5)*shk;camera.position.z+=(Math.random()-.5)*shk}
  camera.fov=damp(camera.fov,fov,5,dt);camera.updateProjectionMatrix();
}

// ---- main loop
let last=performance.now();
function step(dt){
  Input.poll();
  const P=Input.pressed;
  if(P.has('KeyV')){if(Player.active)Player.view=(Player.view+1)%3;else G.camMode=(G.camMode+1)%4}
  if(P.has('KeyF'))Player.interact();
  if(P.has('KeyC')){Car.setPaint(Car.paint+1);toast(PAINTS[Car.paint][0].toUpperCase(),'Paint changed')}
  if(P.has('KeyL')){Car.headlights=!Car.headlights;G.lightsAuto=false}
  if(P.has('KeyR')){Audio.ready&&Audio.toggleRadio()}
  if(P.has('KeyT')){Env.time=(Env.time+3)%24;Env.update(0,true);toast(Env.fmtClock(),'Time of day')}
  if(P.has('KeyX')){Car.teleport(LM.pos.home.x,LM.pos.home.z,0);toast('BACK HOME','Car reset')}
  if(P.has('KeyP')||P.has('Escape'))togglePause(true);
  Car.hornOn=!Player.active&&Input.down('KeyH');Car.throttleOn=!Player.active&&Input.throttle>.1;
  if(G.lightsAuto)Car.headlights=Env.night>.45;
  // fixed-step physics
  G.acc+=dt;let n=0;while(G.acc>=1/90&&n<6){Car.update(1/90);G.acc-=1/90;n++}if(n===6)G.acc=0;
  Player.update(dt);
  Traffic.update(dt,Foc.pos.x,Foc.pos.z);Peds.update(dt,Foc.pos.x,Foc.pos.z);
  FX.skid(Car,dt);FX.exhaust(Car,dt);if(Car.hitPoint){FX.sparks(Car.hitPoint.x,Car.hitPoint.z);Car.hitPoint=null}
  Audio.update(Car,dt,G.camMode===3&&!Player.active);
  G.km+=Car.speedKmh/3600*dt;G.top=Math.max(G.top,Car.speedKmh);
  // objective
  const t=targetPos();if(Math.hypot(t.x-Foc.pos.x,t.z-Foc.pos.z)<9&&Car.speedKmh<80){const m=MISSIONS[G.mission];toast(m.name.toUpperCase()+' REACHED',m.msg.split('—')[1]||'');setMission(G.mission+1)}
  ring.scale.setScalar(1+.06*Math.sin(World.clock*4));ring.material.opacity=.55+.25*Math.sin(World.clock*4);
  if(G.toastT>0){G.toastT-=dt;if(G.toastT<=0)$('toast').classList.remove('show')}
  if(G.camMode===3&&!Player.active)drawCluster(Car.speedKmh,Car.rpm,Car.reverse?'R':Car.gear+1,Env.night);
}
function frame(now){
  requestAnimationFrame(frame);
  let dt=Math.min((now-last)/1000,.05);last=now;
  if(G.state==='loading')return;
  G.fpsAcc+=dt;G.fpsN++;if(G.fpsAcc>1){G.fps=G.fpsN/G.fpsAcc;G.fpsAcc=0;G.fpsN=0;$('fps').textContent=Math.round(G.fps)+' fps';autoQuality()}
  if(G.state==='play'){step(dt)}else{Input.poll()}
  const sdt=G.state==='play'?dt:0;
  Env.update(sdt);World.updateMats(sdt);LM.lit.forEach(f=>f());
  World.update(Foc.pos.x,Foc.pos.z,G.state==='play'?2:0);
  FX.update(sdt);updateCamera(G.state==='play'?dt:Math.min(dt,.02));
  updateLightRig(Foc.pos);updateHUD(dt);
  gradePass.uniforms.uTime.value=now/1000;gradePass.uniforms.uSpeed.value=damp(gradePass.uniforms.uSpeed.value,clamp((Car.speedKmh-90)/180,0,1)*(G.camMode===3?.8:1),3,dt);
  composer.render();
  Input.endFrame();
}
function autoQuality(){
  if(G.state!=='play'||!G.autoQ)return;
  if(G.fps<28){G.lowT++;if(G.lowT>=4){const order=['ultra','high','medium','low'],k=order.indexOf(qualityKey);if(k<order.length-1){setQuality(order[k+1]);toast('QUALITY → '+quality.name,'Auto-adjusted for performance');syncMenu()}G.lowT=0}}else G.lowT=0}
G.autoQ=true;

// ---- menus
function togglePause(on){
  if(G.state==='loading'||G.state==='intro')return;
  G.state=on?'pause':'play';$('pause').classList.toggle('show',on);if(!on)last=performance.now();
  if(on)Audio.ready&&Audio.master.gain.setTargetAtTime(.15,Audio.ctx.currentTime,.1);else Audio.ready&&Audio.master.gain.setTargetAtTime(.85,Audio.ctx.currentTime,.1)}
function syncMenu(){document.querySelectorAll('[data-q]').forEach(b=>b.classList.toggle('sel',b.dataset.q===qualityKey));$('tod').value=Env.time;$('autoq').checked=G.autoQ;$('freeze').checked=!!Env.paused}
document.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{setQuality(b.dataset.q);syncMenu()});
$('tod').oninput=e=>{Env.time=parseFloat(e.target.value);Env.update(0,true)};
$('freeze').onchange=e=>Env.paused=e.target.checked;$('autoq').onchange=e=>G.autoQ=e.target.checked;
$('resume').onclick=()=>togglePause(false);
$('startBtn').onclick=startGame;
function startGame(){
  $('intro').classList.add('hide');$('hud').classList.add('show');G.state='play';last=performance.now();
  try{Audio.init()}catch(e){console.warn(e)}
  setTimeout(()=>toast('WELCOME TO '+GAME.city.toUpperCase(),'Follow the gold beam · V = camera · F = get out / in'),600);
}
$('intro').addEventListener('pointerdown',()=>{if(G.state==='intro')startGame()});
window.focus();
addEventListener('keydown',e=>{if(G.state==='intro'&&(e.code==='Enter'||e.code==='Space'))startGame()});

// ---- boot
const IS_TOUCH=(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||('ontouchstart' in window);
if(IS_TOUCH){document.body.classList.add('touch');qualityKey='low';quality=QUALITY.low;sun.shadow.mapSize.set(quality.shadow,quality.shadow)}
(function bindTouch(){
  const hold=(id,code)=>{const el=$(id);const on=e=>{e.preventDefault();Input.keys.add(code);el.classList.add('down')},off=e=>{e.preventDefault();Input.keys.delete(code);el.classList.remove('down')};
    el.addEventListener('pointerdown',on);['pointerup','pointercancel','pointerleave'].forEach(t=>el.addEventListener(t,off))};
  const tap=(id,code)=>$(id).addEventListener('pointerdown',e=>{e.preventDefault();Input.pressed.add(code)});
  tap('tF','KeyF');hold('tS','ShiftLeft');hold('tL','KeyA');hold('tR','KeyD');hold('tG','KeyW');hold('tB','KeyS');hold('tH','Space');tap('tV','KeyV');tap('tL2','KeyL');tap('tP','Escape');
})();
async function boot(){
  const bar=$('bar'),msg=$('loadMsg'),tick=()=>new Promise(r=>requestAnimationFrame(r));
  const prog=(p,t)=>{bar.style.width=(p*100|0)+'%';msg.textContent=t};
  prog(.05,'Setting up renderer');buildComposer();Env.update(0,true);await tick();
  prog(.15,'Building vehicles');Humans.init();Skin.init();document.querySelectorAll('.charFile').forEach(i=>i.addEventListener('change',e=>{const f=e.target.files[0];if(f)Skin.loadFile(f)}));Player.initFig();Traffic.init();Peds.init();FX.init();await Car.build();await tick();
  prog(.3,'Raising landmarks');buildLandmarks();await tick();
  Car.teleport(LM.pos.home.x,LM.pos.home.z,0);Garage.place(LM.pos.home.x,LM.pos.home.z,0);
  const miss=World.want(Foc.pos.x,Foc.pos.z);let done=0;
  for(const[i,j]of miss){World.chunks.set(i+','+j,buildChunk(i,j));done++;if(done%6===0){prog(.35+.6*done/miss.length,'Constructing city blocks');await tick()}}
  Traffic.update(.016,Foc.pos.x,Foc.pos.z);Peds.update(.016,Foc.pos.x,Foc.pos.z);setMission(0);cam.init=false;
  prog(1,'Ready');syncMenu();
  G.state='intro';$('startBtn').classList.add('ready');$('loadMsg').textContent='';$('bar').parentElement.style.opacity=0;
  updateCamera(.016);
}
requestAnimationFrame(frame);
boot().catch(e=>{console.error(e);$('loadMsg').textContent='Error: '+e.message});
window.__game={Garage,makeDyn,VEH,G,Car,Player,Peds,Humans,World,Env,Traffic,camera,start:startGame,setCam:m=>G.camMode=m,setQuality,toast,scene,renderer};
window.__game.dbg={get composer(){return composer},get bloomPass(){return bloomPass},get gradePass(){return gradePass},get renderPass(){return renderPass},hud:(v)=>{$('hud').style.display=v?'':'none'}};
Object.assign(window.__game.dbg,{pmrem,envScene,skyMat,skyUniforms,skyMesh,get envRT(){return envRT},setEnvRT:(t)=>{envRT=t}});
