// ===================== FOOTBALL PREVIEW: setup (players, ball, crowd, sfx) =====================
const $=id=>document.getElementById(id);
const PX=STAD_CX,PZ=STAD_CZ,HW=52.5,HH=34,PY=.09,GW=3.66,GH=2.44,BR=.22;
const TEAMS=[
 {name:'HARBOR CITY',short:'HCF',kit:'#1c4fd8',trim:'#f5c431',shorts:'#f5c431',sock:'#1c4fd8',gk:'#19b36b',dir:1},
 {name:'VISITORS',short:'VIS',kit:'#d9232e',trim:'#ffffff',shorts:'#ffffff',sock:'#d9232e',gk:'#f0a020',dir:-1}];
const SLOTS=[['GK',-.94,0],['DF',-.6,-.68],['DF',-.62,-.24],['DF',-.62,.24],['DF',-.6,.68],['MF',-.28,-.42],['MF',-.2,0],['MF',-.28,.42],['FW',.3,-.6],['FW',.38,.05],['FW',.3,.6]];
const NUMS=[1,2,5,4,3,8,6,7,11,10,9];
const FB={state:'intro',cam:0,t:0,matchT:0,half:1,score:[0,0],halfLen:150,stateT:0,kickTeam:0,speed:1,night:true,passTarget:null,msg:'',excite:0,lastGoalTeam:0};

// ---------- player models ----------
const SKIN=['#f1c9a5','#d9a27a','#b5774e','#8a5434','#5e3a24','#3e2616'].map(c=>stdMat(c,.62));
const HAIRC=['#14100d','#2a1a10','#4a3220','#c9a45a','#0b0b0b'].map(c=>stdMat(c,.55));
const BOOTC=['#0d0e10','#f2f2f2','#ff7a1a','#2bd1ff','#d6ff3a'].map(c=>stdMat(c,.35,.2));
const kitMats={};
function kitMat(c,r=.7){return kitMats[c]||(kitMats[c]=stdMat(c,r))}
const NAMES=[['MARTINS','OKAFOR','SILVA','ADEYEMI','LOPEZ','HARRIS','DIALLO','COSTA','MBAYE','ODUYA','KANE'],['REYES','BRANDT','NOVAK','SANTOS','IVANOV','COLE','FOFANA','MOREAU','ALVES','DUBOIS','ROSSI']];
const PG={torso:new THREE.CylinderGeometry(.2,.158,.58,16),shoulder:new THREE.SphereGeometry(.075,10,8),thigh:new THREE.CylinderGeometry(.088,.068,.46,10),
  short:new THREE.CylinderGeometry(.118,.132,.27,12,1,true),shortC:new THREE.CylinderGeometry(.14,.158,.12,14),sock:new THREE.CylinderGeometry(.058,.05,.4,10),band:new THREE.CylinderGeometry(.064,.064,.06,10),
  boot:new THREE.BoxGeometry(.105,.075,.27),toe:new THREE.SphereGeometry(.052,8,6),
  upper:new THREE.CylinderGeometry(.066,.06,.2,8),lower:new THREE.CylinderGeometry(.049,.042,.3,8),hand:new THREE.SphereGeometry(.045,8,6),
  head:new THREE.SphereGeometry(.112,18,14),hair:new THREE.SphereGeometry(.118,16,10,0,TAU,0,PI*.52),neck:new THREE.CylinderGeometry(.045,.054,.1,8),ear:new THREE.SphereGeometry(.026,6,5)};
function numberTex(n,col){const[c,g]=mkCanvas(128,128);g.clearRect(0,0,128,128);g.fillStyle=col;g.font='900 96px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(String(n),64,70);return toTex(c,{repeat:false})}
function backTex(n,name,col){const[c,g]=mkCanvas(256,320);g.clearRect(0,0,256,320);g.fillStyle=col;g.textAlign='center';g.textBaseline='middle';g.font='800 40px sans-serif';g.fillText(name,128,40);g.font='900 190px sans-serif';g.fillText(String(n),128,190);return toTex(c,{repeat:false})}
function textTex(t,col,w=256,h=64,f=34){const[c,g]=mkCanvas(w,h);g.clearRect(0,0,w,h);g.fillStyle=col;g.font='900 '+f+'px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,w/2,h/2+2);return toTex(c,{repeat:false})}
const shirtTex={};
function shirtMat(ti,gk){
  const key=ti+(gk?'g':'');if(shirtTex[key])return shirtTex[key];
  const T=TEAMS[ti],[c,g]=mkCanvas(256,128);
  const base=gk?T.gk:T.kit;g.fillStyle=base;g.fillRect(0,0,256,128);
  if(!gk){
    if(ti===0){g.fillStyle='rgba(0,0,0,.18)';for(let x=0;x<256;x+=32)g.fillRect(x,0,16,128);g.fillStyle=T.trim;g.fillRect(0,0,256,7);g.fillRect(0,121,256,7)}
    else{g.fillStyle='rgba(255,255,255,.9)';g.fillRect(0,48,256,14);g.fillStyle='rgba(0,0,0,.14)';for(let x=0;x<256;x+=32)g.fillRect(x,0,16,128);g.fillStyle='#fff';g.fillRect(0,0,256,7)}
  }else{g.fillStyle='rgba(0,0,0,.22)';g.fillRect(0,70,256,58)}
  const m=new THREE.MeshStandardMaterial({map:toTex(c),roughness:.62});shirtTex[key]=m;return m;
}
function makePlayer(ti,idx){
  const T=TEAMS[ti],gk=idx===0,g=new THREE.Group(),R=Math.random;
  const kit=kitMat(gk?T.gk:T.kit,.62),sh=kitMat(gk?'#15171c':T.shorts,.6),sock=kitMat(gk?'#15171c':T.sock,.7),trim=kitMat(T.trim,.6),skin=SKIN[(R()*SKIN.length)|0],hairM=HAIRC[(R()*HAIRC.length)|0],boot=BOOTC[(R()*BOOTC.length)|0];
  const add=(geo,mat,x,y,z,par=g)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;par.add(m);return m};
  const torso=add(PG.torso,shirtMat(ti,gk),0,1.2,0);torso.scale.z=.7;
  add(PG.shoulder,kit,-.205,1.43,0).scale.set(1,.9,.9);add(PG.shoulder,kit,.205,1.43,0).scale.set(1,.9,.9);
  const hips=add(PG.shortC,sh,0,.93,0);hips.scale.z=.74;
  const neck=add(PG.neck,skin,0,1.53,0),head=add(PG.head,skin,0,1.655,0);head.scale.set(.96,1.1,1.02);
  add(PG.ear,skin,-.108,1.655,0,g);add(PG.ear,skin,.108,1.655,0,g);
  const hair=add(PG.hair,hairM,0,1.675,-.004);const hs=R();if(hs<.22){hair.scale.set(.98,.5,.98);hair.position.y=1.7}else if(hs<.45){hair.scale.set(1.04,1.25,1.08);hair.position.y=1.675}
  const leg=(x)=>{const p=new THREE.Group();p.position.set(x,.87,0);g.add(p);add(PG.thigh,skin,0,-.22,0,p);add(PG.short,sh,0,-.11,0,p).scale.z=.95;
    add(PG.sock,sock,0,-.66,0,p);const b=add(PG.band,trim,0,-.5,0,p);b.scale.set(1.05,.7,1.05);add(PG.boot,boot,0,-.9,-.065,p);add(PG.toe,boot,0,-.9,-.19,p).scale.set(1.0,.75,.9);return p};
  const legL=leg(-.105),legR=leg(.105);
  const arm=(x)=>{const p=new THREE.Group();p.position.set(x,1.455,0);g.add(p);add(PG.upper,kit,0,-.1,0,p);add(PG.lower,gk?kit:skin,0,-.33,0,p);add(PG.hand,gk?kitMat('#f2f2f2'):skin,0,-.5,0,p);return p};
  const armL=arm(-.275),armR=arm(.275);
  const back=new THREE.Mesh(new THREE.PlaneGeometry(.3,.375),new THREE.MeshBasicMaterial({map:backTex(NUMS[idx],NAMES[ti][idx],gk?'#ffffff':T.trim),transparent:true,depthWrite:false}));back.position.set(0,1.2,.152);g.add(back);
  const spons=new THREE.Mesh(new THREE.PlaneGeometry(.26,.065),new THREE.MeshBasicMaterial({map:textTex(ti?'AERO':'NOVA',gk?'#ffffff':T.trim),transparent:true,depthWrite:false}));spons.position.set(0,1.28,-.152);spons.rotation.y=PI;g.add(spons);
  g.traverse(o=>{if(o.isMesh&&o!==back&&o!==spons)o.receiveShadow=false});
  scene.add(g);
  return{team:ti,idx,role:SLOTS[idx][0],num:NUMS[idx],name:NAMES[ti][idx],g,legL,legR,armL,armR,torso,head,hair,neck,x:0,z:0,vx:0,vz:0,wx:0,wz:0,yaw:0,state:'idle',stateT:0,phase:Math.random()*6,stam:1,human:false,
    skill:gk?(ti?.9:1):(ti?.68+Math.random()*.06:.9+Math.random()*.06),pickCD:0,tackleCD:0,shotCD:0,holdT:0,saveCD:0,charge:0,kickAnim:9,gkDive:0,sprinting:false,celebrate:0};
}
const players=[[],[]];let ALL=[];
function buildPlayers(){for(let t=0;t<2;t++)for(let i=0;i<SLOTS.length;i++){const p=makePlayer(t,i);players[t].push(p)}ALL=players[0].concat(players[1])}

// ---------- markers ----------
const ringHuman=new THREE.Mesh(new THREE.RingGeometry(.62,.78,40),new THREE.MeshBasicMaterial({color:new THREE.Color(2.2,1.6,.3),transparent:true,opacity:.95,depthWrite:false,side:THREE.DoubleSide}));ringHuman.rotation.x=-PI/2;scene.add(ringHuman);
const ringTarget=new THREE.Mesh(new THREE.RingGeometry(.55,.68,40),new THREE.MeshBasicMaterial({color:new THREE.Color(.4,1.6,2.4),transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide}));ringTarget.rotation.x=-PI/2;scene.add(ringTarget);
const arrowH=new THREE.Mesh(new THREE.ConeGeometry(.16,.34,4),new THREE.MeshBasicMaterial({color:new THREE.Color(2.4,1.8,.4)}));arrowH.rotation.x=PI;scene.add(arrowH);

// ---------- ball ----------
const ball={x:PX,y:BR,z:PZ,vx:0,vy:0,vz:0,owner:null,lastTouch:null,noPick:null,noPickT:0,q:new THREE.Quaternion(),mesh:null};
function ballTex(){const[c,g]=mkCanvas(256,128);g.fillStyle='#f6f6f2';g.fillRect(0,0,256,128);g.fillStyle='#15171c';const R=rng(4);
  for(let i=0;i<16;i++){const x=R()*256,y=16+R()*96,r=9+R()*6;g.beginPath();for(let k=0;k<5;k++){const a=k/5*TAU-PI/2;g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r)}g.fill()}return toTex(c)}
function buildBall(){const m=new THREE.Mesh(new THREE.SphereGeometry(BR,24,16),new THREE.MeshStandardMaterial({map:ballTex(),roughness:.38,metalness:0,emissive:new THREE.Color(.08,.08,.08)}));m.castShadow=true;scene.add(m);ball.mesh=m}

// ---------- goal nets ----------
function buildNets(){
  const mat=new THREE.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,opacity:.28});
  const back=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.07,side:THREE.DoubleSide,depthWrite:false});
  for(const s of[-1,1]){
    const gx=PX+s*HW,depth=2.4,cx=gx+s*depth/2;
    const g1=new THREE.Mesh(new THREE.BoxGeometry(depth,GH,GW*2,5,5,12),mat);g1.position.set(cx,PY+GH/2,PZ);scene.add(g1);
    const g2=new THREE.Mesh(new THREE.BoxGeometry(depth,GH,GW*2),back);g2.position.copy(g1.position);scene.add(g2);
    // goal posts (white) as proper cylinders over the stadium boxes
    const pm=stdMat('#ffffff',.3);
    for(const z of[-GW,GW]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,GH,10),pm);p.position.set(gx,PY+GH/2,PZ+z);p.castShadow=true;scene.add(p)}
    const cb=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,GW*2,10),pm);cb.rotation.x=PI/2;cb.position.set(gx,PY+GH,PZ);cb.castShadow=true;scene.add(cb);
  }
  // corner flags
  for(const sx of[-1,1])for(const sz of[-1,1]){const pole=new THREE.Mesh(new THREE.CylinderGeometry(.015,.015,1.5,6),stdMat('#ffffff'));pole.position.set(PX+sx*HW,PY+.75,PZ+sz*HH);scene.add(pole);
    const fl=new THREE.Mesh(new THREE.PlaneGeometry(.35,.25),new THREE.MeshBasicMaterial({color:0xffc233,side:THREE.DoubleSide}));fl.position.set(PX+sx*HW+.18*-sx,PY+1.35,PZ+sz*HH);scene.add(fl)}
}

// ---------- crowd ----------
const crowdU={uTime:{value:0},uAmp:{value:.05}};
function crowdMat(){const m=new THREE.MeshStandardMaterial({roughness:.85,color:0xffffff});
  m.onBeforeCompile=sh=>{sh.uniforms.uTime=crowdU.uTime;sh.uniforms.uAmp=crowdU.uAmp;
    sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aPh;uniform float uTime,uAmp;').replace('#include <begin_vertex>','#include <begin_vertex>\nfloat bob=max(0.,sin(uTime*(4.+aPh*4.)+aPh*30.));transformed.y+=bob*uAmp*(.35+aPh);')};return m}
function buildCrowd(){
  const st=LM.stand,P=st.P,pts=[],R=rng(77);
  for(const row of st.rows){
    const per=Math.round((330+row.d*7.5)/1.55);
    for(let k=0;k<per;k++){if(R()<.14)continue;
      const t=(k+R()*.5)/per*TAU,p=P(t,row.d,row.y+.02);pts.push({x:p[0],y:p[1],z:p[2]})}
  }
  const n=pts.length,bodyG=new THREE.BoxGeometry(.4,.56,.28).translate(0,.28,0),headG=new THREE.SphereGeometry(.12,8,6).translate(0,.7,0);
  const ph=new Float32Array(n);for(let i=0;i<n;i++)ph[i]=R();
  bodyG.setAttribute('aPh',new THREE.InstancedBufferAttribute(ph,1));headG.setAttribute('aPh',new THREE.InstancedBufferAttribute(ph,1));
  const body=new THREE.InstancedMesh(bodyG,crowdMat(),n),head=new THREE.InstancedMesh(headG,crowdMat(),n);
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(1,1,1),Pp=new THREE.Vector3(),Yv=new THREE.Vector3(0,1,0),C=new THREE.Color();
  const shirts=['#1c4fd8','#1c4fd8','#f5c431','#ffffff','#1c4fd8','#d9232e','#17306f','#f5c431','#e8ecf5'];
  for(let i=0;i<n;i++){const p=pts[i];Q.setFromAxisAngle(Yv,Math.atan2(-(PX-p.x),-(PZ-p.z)));const sc=.9+R()*.25;S.set(sc,sc,sc);M.compose(Pp.set(p.x,p.y,p.z),Q,S);
    body.setMatrixAt(i,M);head.setMatrixAt(i,M);body.setColorAt(i,C.set(L(shirts[(R()*shirts.length)|0])));head.setColorAt(i,C.copy(SKIN[(R()*SKIN.length)|0].color))}
  body.frustumCulled=head.frustumCulled=false;scene.add(body,head);
  FB.crowdN=n;
}

// ---------- sfx ----------
const Sfx={ctx:null,init(){
  if(this.ctx)return;try{const AC=window.AudioContext||window.webkitAudioContext;const c=this.ctx=new AC();
    const m=this.master=c.createGain();m.gain.value=.9;const cp=c.createDynamicsCompressor();m.connect(cp);cp.connect(c.destination);
    const nb=this.nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    const mk=(type,f,q)=>{const s=c.createBufferSource();s.buffer=nb;s.loop=true;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=c.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(m);s.start();return{f:fl,g}};
    this.crowd=mk('bandpass',650,.5);this.crowd2=mk('lowpass',260,.7);
  }catch(e){this.ctx=null}},
  update(ex){if(!this.ctx)return;const t=this.ctx.currentTime;this.crowd.g.gain.setTargetAtTime(.07+ex*.32,t,.15);this.crowd.f.frequency.setTargetAtTime(600+ex*500,t,.2);this.crowd2.g.gain.setTargetAtTime(.1+ex*.2,t,.2)},
  burst(f,d,v,type='lowpass'){if(!this.ctx)return;const c=this.ctx,t=c.currentTime,s=c.createBufferSource();s.buffer=this.nb;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;const g=c.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+d);s.connect(fl);fl.connect(g);g.connect(this.master);s.start(t,Math.random(),d+.05)},
  thump(f,v){if(!this.ctx)return;const c=this.ctx,t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.4,t+.12);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(this.master);o.start(t);o.stop(t+.2)},
  kick(v){this.thump(160,clamp(v/30,.15,.8));this.burst(900,.08,clamp(v/40,.1,.5))},
  tackle(){this.burst(500,.15,.5);this.thump(90,.5)},
  net(){this.burst(2500,.5,.25,'highpass')},
  whistle(n=1){if(!this.ctx)return;const c=this.ctx;for(let i=0;i<n;i++){const t=c.currentTime+i*.32,o=c.createOscillator(),lf=c.createOscillator(),lg=c.createGain(),g=c.createGain();o.type='sine';o.frequency.value=2900;lf.frequency.value=38;lg.gain.value=90;lf.connect(lg);lg.connect(o.frequency);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.18,t+.02);g.gain.setValueAtTime(.18,t+(n>1?.2:.55));g.gain.linearRampToValueAtTime(0,t+(n>1?.24:.6));o.connect(g);g.connect(this.master);o.start(t);lf.start(t);o.stop(t+.7);lf.stop(t+.7)}},
  roar(){FB.excite=1}
};
