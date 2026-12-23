const IDLE_IN={gp:null,steerRaw:0,throttle:0,brake:0,hand:true};
// ===================== player car: model + physics =====================
const PAINTS=[['Harbor Blue','#1747d6'],['Signal Yellow','#f5c431'],['Rosso','#c8102e'],['Pearl White','#eceff4'],['Midnight','#15181f'],['Racing Green','#0f5a3a'],['Sunset Orange','#ff6a1a']];
const carPaint=new THREE.MeshPhysicalMaterial({color:L(PAINTS[0][1]),metalness:.45,roughness:.32,clearcoat:.8,clearcoatRoughness:.08,envMapIntensity:.8});
const carGlass=new THREE.MeshStandardMaterial({color:L('#0b141c'),metalness:.9,roughness:.04,envMapIntensity:1.6,transparent:true,opacity:.82});
const matBlack=new THREE.MeshStandardMaterial({color:L('#0b0c0f'),roughness:.55,metalness:.2});
const matInterior=new THREE.MeshStandardMaterial({color:L('#15171c'),roughness:.8,metalness:.05});
const matLeather=new THREE.MeshStandardMaterial({color:L('#14110e'),roughness:.55});
const matChrome=new THREE.MeshStandardMaterial({color:L('#d0d4da'),metalness:1,roughness:.15,envMapIntensity:1.5});
const matHead=new THREE.MeshBasicMaterial({color:new THREE.Color(1.6,1.6,1.5)});
const matTail=new THREE.MeshBasicMaterial({color:new THREE.Color(1.4,.05,.03)});
const matRubber=new THREE.MeshStandardMaterial({color:L('#101113'),roughness:.9});

function smoothExtrude(pts,depth,bevel){
  const sh=new THREE.Shape();sh.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)sh.lineTo(pts[i][0],pts[i][1]);sh.closePath();
  let g=new THREE.ExtrudeGeometry(sh,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel*.9,bevelSegments:5,curveSegments:1});
  g.translate(0,0,-depth/2);g.rotateY(PI/2);g.deleteAttribute('uv');g.deleteAttribute('normal');
  g=THREE.BufferGeometryUtils.mergeVertices(g,1e-3);g.computeVertexNormals();return g}
function beam(g,a,b,r,mat){const d=new THREE.Vector3().subVectors(b,a),m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,d.length(),8),mat);
  m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());g.add(m);return m}

const clusterCanvas=document.createElement('canvas');clusterCanvas.width=512;clusterCanvas.height=200;
const clusterCtx=clusterCanvas.getContext('2d');const clusterTex=new THREE.CanvasTexture(clusterCanvas);clusterTex.encoding=THREE.sRGBEncoding;
function drawCluster(spd,rpm,gear,night){
  const g=clusterCtx;g.fillStyle='#05080d';g.fillRect(0,0,512,200);
  const dial=(cx,max,val,label,redFrom)=>{
    g.lineWidth=7;g.strokeStyle='#1a2330';g.beginPath();g.arc(cx,112,78,PI*.8,PI*2.2);g.stroke();
    g.strokeStyle=val>redFrom?'#ff3b30':'#3fb6ff';g.beginPath();g.arc(cx,112,78,PI*.8,PI*.8+PI*1.4*clamp(val/max,0,1));g.stroke();
    g.fillStyle='#9fb4c9';g.font='bold 14px sans-serif';g.textAlign='center';
    for(let k=0;k<=8;k++){const a=PI*.8+PI*1.4*k/8;g.fillStyle=k/8*max>redFrom?'#ff6a5e':'#9fb4c9';g.fillText(label==='rpm'?k:Math.round(k/8*max/10)*10,cx+Math.cos(a)*58,112+Math.sin(a)*58+4)}
  };
  dial(110,8,rpm/1000,'rpm',6.8);dial(402,300,spd,'spd',9999);
  g.fillStyle='#fff';g.font='bold 54px sans-serif';g.textAlign='center';g.fillText(Math.round(spd),402,128);
  g.font='bold 14px sans-serif';g.fillStyle='#8aa';g.fillText('km/h',402,150);
  g.fillStyle='#ffc233';g.font='bold 56px sans-serif';g.fillText(gear,110,128);g.font='bold 14px sans-serif';g.fillStyle='#8aa';g.fillText('x1000 rpm',110,152);
  g.fillStyle='#cfe';g.font='bold 20px sans-serif';g.fillText(Env.fmtClock(),256,60);g.fillStyle='#6f8aa0';g.font='13px sans-serif';g.fillText('HARBOR CITY',256,80);
  clusterTex.needsUpdate=true;
}


// ===================== driving physics (dynamic bicycle model, ported from the Purosangue prototype) =====================
function makeDyn(){
  const g=9.81;let P=null;
  const s={x:0,z:0,psi:0,u:0,w:0,r:0,steer:0,delta:0,tp:0,bp:0,cb:0,gear:1,shift:0,rpm:1000,ax:0,ay:0,slip:0,tc:true,brk:0,acc:0,pitchAx:0};
  const eT=r=>{const TQ=P.TQ;for(let i=1;i<TQ.length;i++)if(r<=TQ[i][0]){const a=TQ[i-1],b=TQ[i];return a[1]+(b[1]-a[1])*(r-a[0])/(b[0]-a[0])}return 0};
  const sat=(a,b)=>Math.sin(1.3*Math.atan(b*a));
  const cl=(v,a,b)=>v<a?a:v>b?b:v;
  function sub(h,k){
    const m=P.m,L=P.L,A=P.A,B=P.B,Iz=P.Iz,hcg=P.hcg,RW=P.RW,FD=P.FD,GR=P.GR,REV=3.4*FD,MUF=P.MUF,MUR=P.MUR,BF=P.BF,BR=P.BR;
    const u=s.u,w=s.w,r=s.r,v=Math.abs(u),d=s.delta,cd=Math.cos(d),sd=Math.sin(d);
    const df=P.df*u*u,Nf=cl(m*g*B/L-m*s.pitchAx*hcg/L+df*.4,m*g*.2,1e5),Nr=cl(m*g*A/L+m*s.pitchAx*hcg/L+df*.6,m*g*.2,1e5);
    const hb=k.hb?1:0,gb=1+.25*Math.abs(s.steer)*cl((28-v)/14,0,1),muf=MUF*gb,mur=MUR*gb*(hb?.72:1);
    const capF=muf*Nf,capR=mur*Nr;
    const vf=w+A*r,vr=w-B*r;
    const vlw=u*cd+vf*sd,vtw=-u*sd+vf*cd;
    const den=2.2,alF=Math.atan2(vtw,Math.max(Math.abs(vlw),den)),alR=Math.atan2(vr,Math.max(v,den));
    const gear=s.gear,ratio=gear<0?REV:GR[gear]*FD,sgn=gear<0?-1:1;
    const rpmW=v/RW*ratio*9.549,launch=(s.acc!==0&&ratio>10)?3600:1000,rpmE=Math.max(rpmW,launch);
    let Fd=0;
    if(s.shift<=0){
      if(s.acc!==0&&rpmE<P.cut&&(rpmW<5600||gear>0))Fd=eT(rpmE)*s.tp*(1-s.cb)*ratio*.9/RW*sgn;
      else if(s.acc===0)Fd=-Math.sign(u)*(40+rpmE*.012)*.6*ratio*.9/RW*Math.min(1,v/3);
    }
    s.rpm=rpmE;
    const bmag=Math.max(s.bp*2.0,s.cb*1.25)*m*g,bsign=-Math.sign(u),fsh=cl(Nf/(Nf+Nr),.55,.88);
    let FbF=bsign*bmag*fsh,FbR=bsign*bmag*(1-fsh)+(hb?bsign*.8*capR:0);
    const stopF=v*m/h;const bt=Math.abs(FbF)+Math.abs(FbR);if(bt>stopF&&bt>0){const q=stopF/bt;FbF*=q;FbR*=q}
    const roll=-Math.sign(u)*Math.min(170,v*m/h*.3);
    const dsplit=P.dsplit;
    const lamF=Math.min(1,Math.abs(sat(alF,BF))),lamR=Math.min(1,Math.abs(sat(alR,BR)));
    const mxF=capF*Math.sqrt(Math.max(0,1-lamF*lamF)),mxR=capR*Math.sqrt(Math.max(0,1-lamR*lamR));
    let FxF=Fd*dsplit+FbF,FxR=Fd*(1-dsplit)+FbR;
    if(s.tc){
      FxF=cl(FxF,-.97*mxF-.05*capF,.9*mxF+.05*capF);FxR=cl(FxR,-.97*mxR-.05*capR,.9*mxR+.05*capR);
      if(hb)FxR=Fd*(1-dsplit)+FbR;
    }
    FxF=cl(FxF,-capF,capF);FxR=cl(FxR,-capR,capR);
    const latF=Math.sqrt(Math.max(capF*capF-FxF*FxF,.04*capF*capF)),latR=Math.sqrt(Math.max(capR*capR-FxR*FxR,.04*capR*capR));
    const FyF=-latF*sat(alF,BF),FyR=-latR*sat(alR,BR);
    const aero=-.55*u*v;
    const Fx=FxF*cd-FyF*sd+FxR+aero+roll,Fy=FyF*cd+FxF*sd+FyR-40*w;
    const beta=Math.atan2(w,Math.max(v,3));let Mz=A*(FyF*cd+FxF*sd)-B*FyR-P.yd*r;
    if(s.tc&&v>7){const ex=Math.max(0,Math.abs(beta)-.13);Mz+=Iz*14*Math.sign(beta)*ex*Math.min(1,(v-7)/6)}
    const ax=Fx/m,ay=Fy/m;
    s.u+=(ax+w*r)*h;s.w+=(ay-u*r)*h;s.r+=Mz/Iz*h;
    if(Math.abs(s.u)<.02&&s.acc===0&&s.bp>.1)s.u=0;
    s.x+=(s.u*Math.sin(s.psi)+s.w*Math.cos(s.psi))*h;s.z+=(s.u*Math.cos(s.psi)-s.w*Math.sin(s.psi))*h;s.psi+=s.r*h;
    s.ax+=(ax-s.ax)*Math.min(1,h*10);s.ay+=(ay-s.ay)*Math.min(1,h*10);s.pitchAx=s.ax;
    s.slip=Math.abs(s.w-B*s.r);
  }
  function step(dt,k){
    if(!(dt>1e-4))return;
    const L=P.L,GR=P.GR,FD=P.FD,RW=P.RW,u=s.u,v=Math.abs(u);
    s.acc=k.up?(u<-1.5?0:1):(k.down&&u<=1.5?-1:0);
    s.brk=((k.down&&u>1.5)||(k.up&&u<-1.5))?1:0;
    const tpT=s.acc>0?k.thr:s.acc<0?k.brk:0,bpT=s.brk?(u>1.5?k.brk:k.thr):0;
    s.tp+=(tpT-s.tp)*Math.min(1,(s.acc!==0?8:14)*dt);
    s.bp+=(bpT-s.bp)*Math.min(1,18*dt);
    const sa=k.steer;
    s.steer+=(sa-s.steer)*Math.min(1,(sa?12:14)/(1+v/80)*dt);
    let d;
    const lock=Math.min(.62,90/(v*v+1)+.04),dDirect=s.steer*lock;
    if(u>2.5){
      const rdes=s.steer*(14+5*cl((20-v)/10,0,1))/Math.max(v,4);
      const dc=Math.atan(L*rdes/Math.max(v,4))+.3*(rdes-s.r);
      const wl=cl(1-(v-2.5)/4,0,1);d=cl(wl*dDirect+(1-wl)*dc,-lock,lock);
    }else d=dDirect;
    if(s.tc&&v>8){const be=Math.atan2(s.w,v),ex=Math.abs(be)-.1;if(ex>0)d+=cl(Math.sign(be)*ex*.9,-.25,.25)*Math.min(1,(v-8)/10)}
    const ca=Math.abs(s.steer);
    const cbT=(s.tc&&u>13)?1.0*cl((ca-.3)/.3,0,1)*cl((u-13)/5,0,1):0;s.cb+=(cbT-s.cb)*Math.min(1,(cbT>s.cb?5:9)*dt);
    s.delta=d;
    if(s.shift>0)s.shift-=dt;
    else{
      const top=GR.length-1;
      if(s.acc<0&&u<1.5&&s.gear>0){s.gear=-1;s.shift=.1}
      else if(s.gear<0&&s.acc>0){s.gear=1;s.shift=.1}
      else if(s.gear>0){
        const rp=v/RW*GR[s.gear]*FD*9.549,full=s.acc>0&&s.tp>.5;
        const rup=s.acc>0?P.rup:5200,rdn=s.acc>0?3700:(s.brk?3000:1800);
        if(s.gear<top&&rp>rup&&(full||s.acc===0)){s.gear++;s.shift=.08}
        else if(s.gear>1&&rp<rdn&&rp*GR[s.gear-1]/GR[s.gear]<P.cut-750){s.gear--;s.shift=.08}
      }
    }
    const n=Math.max(1,Math.ceil(dt*240)),h=dt/n;
    for(let i=0;i<n;i++)sub(h,k);
  }
  function reset(){Object.assign(s,{u:0,w:0,r:0,steer:0,delta:0,tp:0,bp:0,cb:0,gear:1,shift:0,rpm:1000,ax:0,ay:0,slip:0,pitchAx:0})}
  return{s,step,reset,setProfile(p){P=p}};
}

// ===================== the cars =====================
const PUROAX={LF:{c:[0.008862945,0.003695461,0.0151375],a:[0.9998772,0.0156632,0.0005344902]},RF:{c:[-0.008862945,0.003695461,0.0151425],a:[0.9998772,-0.01566347,0.0005345776]},LR:{c:[0.008724185,0.003931369,-0.01504656],a:[0.99987,0.01599247,-0.002075372]},RR:{c:[-0.008724185,0.003931369,-0.01505344],a:[0.99987,-0.01599252,-0.002075285]}};
const wax=(m)=>{const o={};for(const q in(m&&m.wheels||{}))o[q]={c:m.wheels[q].c,a:[1,0,0]};return o};
const CIVIL_P={m:1410,L:2.7,A:1.28,B:1.42,Iz:2050,hcg:.52,RW:.31,FD:4.25,GR:[0,3.8,2.2,1.52,1.17,.92,.75],
  TQ:[[0,160],[1000,190],[2000,235],[3000,245],[4000,220],[5500,155],[6500,0]],MUF:1.25,MUR:1.45,BF:15,BR:17,df:1.1,dsplit:.36,yd:480,cut:6500,rup:6000};
const GT_P={m:1700,L:2.74,A:1.29,B:1.45,Iz:2500,hcg:.48,RW:.34,FD:4.1,GR:[0,3.55,2.25,1.62,1.23,.99,.8,.67],
  TQ:[[0,260],[1000,360],[2000,420],[3000,450],[4000,430],[5000,350],[6500,0]],MUF:1.6,MUR:1.8,BF:15,BR:17,df:1.4,dsplit:.38,yd:560,cut:6800,rup:6300};
const SUPER_P={m:1350,L:2.6,A:1.25,B:1.35,Iz:1800,hcg:.42,RW:.33,FD:4.7,GR:[0,3.6,2.4,1.8,1.4,1.12,.91,.76],
  TQ:[[0,300],[1000,420],[2000,560],[3000,650],[4000,700],[5000,700],[6500,600],[8000,0]],MUF:1.8,MUR:2.05,BF:15,BR:17,df:2,dsplit:.36,yd:480,cut:7800,rup:7300};
const SUV_P={m:2200,L:2.75,A:1.25,B:1.5,Iz:3400,hcg:.62,RW:.38,FD:4.6,GR:[0,3.8,2.4,1.7,1.3,1.05,.86,.72],
  TQ:[[0,220],[1000,320],[2000,390],[3000,430],[4000,410],[5000,330],[6000,0]],MUF:1.35,MUR:1.6,BF:15,BR:17,df:1.3,dsplit:.37,yd:720,cut:6200,rup:5700};
const BUS_P={m:5400,L:5.9,A:2.6,B:3.3,Iz:18000,hcg:1.25,RW:.5,FD:4.2,GR:[0,3.4,2.1,1.4,1],
  TQ:[[0,220],[1000,390],[2000,540],[3000,620],[4000,570],[4500,0]],MUF:1.05,MUR:1.2,BF:15,BR:17,df:1.3,dsplit:.38,yd:2100,cut:4700,rup:4300};
const VEH=[
 {id:'hilux',name:'Toyota Hilux 1983',data:'hilux',fitDims:[1.75,1.78,4.7],paint:null,trafficSize:[1.75,1.78,4.7],
  cockpit:[.35,1.24,-.05],hood:[0,1.22,-1.2],sit:-.4,col:{off:1.45,R:1.02},
  head:[.7,.72,-2.2],tail:[.68,.82,2.2],P:SUV_P},
 {id:'bz4x25',name:'Toyota bZ4X 2025',data:'bz4x25',fitLen:4.69,paint:/^CP_/,glass:/^M_GLASS_/,trafficSize:[1.86,1.65,4.69],
  cockpit:[.38,1.12,-.05],hood:[0,1.1,-1.25],sit:-.42,col:{off:1.35,R:1},
  head:[.72,.72,-2.15],tail:[.72,.76,2.15],P:SUV_P},
 {id:'levin',name:'Toyota Corolla Levin AE92',data:'levin',fitDims:[1.65,1.32,4.26],paint:/^body$/,glass:/^(WindowGlass|HeadlightGlass)/,trafficSize:[1.65,1.32,4.26],
  cockpit:[.32,.98,-.12],hood:[0,1.06,-1.2],sit:-.42,col:{off:1.2,R:.95},
  head:[.65,.62,-2.05],tail:[.65,.62,2.05],P:CIVIL_P},
 {id:'bz4x',name:'Toyota bZ4X',data:'bz4x',fitDims:[1.86,1.65,4.69],yawOffset:PI,paint:/^carpaint$/,glass:/^dark_glass/,trafficSize:[1.86,1.65,4.69],
  cockpit:[.38,1.12,-.05],hood:[0,1.1,-1.25],sit:-.42,col:{off:1.35,R:1},
  head:[.72,.72,-2.15],tail:[.72,.76,2.15],P:SUV_P},
 {id:'bus',name:'Toyota Algerian Bus',data:'bus',fitDims:[2.5,3.2,10.5],rotateX:true,paint:/^white_048$/,trafficSize:[2.5,3.2,10.5],
  cockpit:[.35,2.35,-1.3],hood:[0,1.35,-3.8],sit:-.4,col:{off:1.9,R:1.1},
  head:[.98,.82,-4.95],tail:[.98,1.05,4.95],P:BUS_P},
];
const glowTex=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.25,'rgba(255,255,255,.55)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
function loadGLB(b64){return new Promise((res,rej)=>{const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const ld=new THREE.GLTFLoader();if(typeof MeshoptDecoder!=='undefined')ld.setMeshoptDecoder(MeshoptDecoder);ld.parse(u.buffer,'',res,rej)})}
async function buildVehicle(def){
  const gl=await loadGLB(CARDATA[def.data]),sc=gl.scene,V3=THREE.Vector3;sc.updateMatrixWorld(true);
  const axes=def.axes||wax(CARDATA.meta&&CARDATA.meta[def.data]);
  const group=new THREE.Group(),tilt=new THREE.Group(),vis=new THREE.Group();group.name='VEHICLE_ROOT';tilt.name='VEHICLE_TILT';vis.name='VEHICLE_VISUAL';group.rotation.order='YXZ';group.add(tilt);tilt.add(vis);
  const fitBox=new THREE.Box3().setFromObject(sc),fitSize=fitBox.getSize(new V3());
  const rotateX=!!def.rotateX||fitSize.x>fitSize.z;vis.rotation.y=(rotateX?PI/2:PI)+(def.yawOffset||0);
  if(def.fitDims){
    const center=fitBox.getCenter(new V3()),dims=rotateX?[def.fitDims[2],def.fitDims[1],def.fitDims[0]]:def.fitDims;
    vis.scale.set(dims[0]/fitSize.x,dims[1]/fitSize.y,dims[2]/fitSize.z);
    const cx=center.x*vis.scale.x,cz=center.z*vis.scale.z,cos=Math.cos(vis.rotation.y),sin=Math.sin(vis.rotation.y);
    vis.position.set(-(cos*cx+sin*cz),-fitBox.min.y*vis.scale.y,sin*cx-cos*cz);
  }else if(def.fitLen){
    const k=def.fitLen/Math.max(fitSize.x,fitSize.z),center=fitBox.getCenter(new V3());
    vis.scale.setScalar(k);
    const cx=center.x*k,cz=center.z*k,cos=Math.cos(vis.rotation.y),sin=Math.sin(vis.rotation.y);
    vis.position.set(-(cos*cx+sin*cz),-fitBox.min.y*k,sin*cx-cos*cz);
  }
  vis.add(sc);
  const spin=[],axs=[],steer=[];
  for(const q of['LF','RF','LR','RR']){
    const node=sc.getObjectByName((def.wheelNames&&def.wheelNames[q])||'WHEEL_'+q);if(!node)continue;
    const A=axes[q],inverse=sc.matrixWorld.clone().invert(),c=A?new V3().fromArray(A.c):new THREE.Box3().setFromObject(node).getCenter(new V3()).applyMatrix4(inverse);
    const axis=A?new V3().fromArray(A.a).normalize():new V3(1,0,0).transformDirection(node.matrixWorld).transformDirection(inverse);
    const st=new THREE.Group();st.name='STEER_'+q;st.position.copy(c);sc.add(st);st.updateMatrixWorld(true);
    const sp=new THREE.Group();sp.name='SPIN_'+q;st.add(sp);sp.updateMatrixWorld(true);sp.attach(node);spin.push(sp);axs.push(axis);if(q[1]==='F')steer.push(st);
    if(def.calip){const cn=sc.getObjectByName('CALIP_'+q);if(cn){    const s2=new THREE.Group();s2.name='CALIP_'+q;s2.position.copy(c);sc.add(s2);s2.updateMatrixWorld(true);s2.attach(cn);if(q[1]==='F')steer.push(s2)}}
  }
  const paintMats=[];
  sc.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;
    const ms=Array.isArray(o.material)?o.material:[o.material];
    ms.forEach(m=>{
      if(m.transmission>0){m.transmission=0;m.transparent=true;m.opacity=Math.min(m.opacity,.35);m.depthWrite=false}
      if(m.transparent)m.depthWrite=false;
      if(def.glass&&def.glass.test(m.name)){m.transparent=true;m.depthWrite=false;m.opacity=.3;m.metalness=.3;m.roughness=.08}
      Object.values(m).forEach(t=>{if(t&&t.isTexture)t.anisotropy=MAXANISO});
      m.envMapIntensity=.9;
      if(def.paint&&def.paint.test(m.name))paintMats.push(m)})});
  const cockpit=new THREE.Object3D();cockpit.name='COCKPIT';cockpit.position.set(-def.cockpit[0],def.cockpit[1],-def.cockpit[2]);group.add(cockpit);
  const mkS=(p,col,sz,prefix)=>[-1,1].map((sx,i)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true,color:col,fog:false}));s.name=prefix+'_'+i;s.position.set(sx*p[0],p[1],p[2]);s.scale.set(sz,sz,1);tilt.add(s);return s});
  const heads=mkS(def.head,0xe8f2ff,.9,'HEAD'),tails=mkS(def.tail,0xff2a1a,.5,'TAIL');
  const v={def,group,tilt,spin,axs,steer,paintMats,cockpit,heads,tails,name:def.name};
  scene.add(group);return v;
}
function cloneVehicle(source,paint){
  const group=new THREE.Group(),tilt=source.tilt.clone(true);
  group.name='STOLEN_VEHICLE';group.rotation.order='YXZ';tilt.name='VEHICLE_TILT';group.add(tilt);group.updateMatrixWorld(true);
  const visual=tilt.getObjectByName('VEHICLE_VISUAL');
  if(!visual)throw new Error('Vehicle model is missing its visual root');
  const size=new THREE.Box3().setFromObject(visual).getSize(new THREE.Vector3());
  if(size.x>size.z){
    visual.rotation.y-=PI/2;
    for(const node of [...source.heads,...source.tails]){
      const light=tilt.getObjectByName(node.name);if(!light)continue;
      const{x,y,z}=light.position;light.position.set(-z,y,x);
    }
  }
  const paintMats=[];
  visual.traverse(o=>{
    if(!o.isMesh)return;
    const replace=m=>{
      if(!source.def.paint||!source.def.paint.test(m.name))return m;
      const copy=m.clone();if(copy.color)copy.color.copy(paint);paintMats.push(copy);return copy;
    };
    o.material=Array.isArray(o.material)?o.material.map(replace):replace(o.material);
  });
  tilt.traverse(o=>{if(o.isSprite)o.material=o.material.clone()});
  const cockpit=source.cockpit.clone();cockpit.name='COCKPIT';group.add(cockpit);
  scene.add(group);
  const wheels=source.spin.map((wheel,k)=>({node:tilt.getObjectByName(wheel.name),axis:source.axs[k]})).filter(w=>w.node);
  const steer=source.steer.map(node=>tilt.getObjectByName(node.name)).filter(Boolean);
  const heads=source.heads.map(node=>tilt.getObjectByName(node.name));
  const tails=source.tails.map(node=>tilt.getObjectByName(node.name));
  return{def:source.def,group,tilt,spin:wheels.map(w=>w.node),axs:wheels.map(w=>w.axis.clone()),steer,paintMats,cockpit,heads,tails,name:source.name};
}
const Garage={list:[],
  nearest(x,z){let best=null,bd=1e9;for(const v of this.list){const p=v===Car.v?Car.pos:v.group.position,d=Math.hypot(p.x-x,p.z-z);if(d<bd){bd=d;best=v}}return best?{v:best,d:bd}:null},
  adopt(v){
    if(this.list.length>=VEH.length+8){const old=this.list.find((item,i)=>i>=VEH.length&&item!==Car.v);if(old){this.list.splice(this.list.indexOf(old),1);scene.remove(old.group);old.paintMats.forEach(m=>m.dispose());old.heads.concat(old.tails).forEach(s=>s.material.dispose())}}
    this.list.push(v);
  },
  place(x,z,yaw){
    const r=[Math.cos(yaw),-Math.sin(yaw)];
    const others=this.list.filter(v=>v!==Car.v);
    others.forEach((v,i)=>{const o=(i+1)*6.2;v.group.position.set(x+r[0]*o,groundY(x+r[0]*o,z+r[1]*o),z+r[1]*o);v.group.rotation.set(0,yaw,0)});
  }};

const Car={
  group:new THREE.Group(),v:null,dyn:makeDyn(),pos:new THREE.Vector3(55,0,30),y:0,slopeP:0,yaw:0,vel:new THREE.Vector3(),yawRate:0,steer:0,
  vf:0,vl:0,rpm:900,gear:0,shiftT:0,reverse:false,pitch:0,roll:0,accLong:0,accLat:0,wheelSpin:0,
  speedKmh:0,steerIn:0,hornOn:false,throttleOn:false,headlights:false,horn:false,brakeLit:false,paint:0,slip:0,skidding:false,burnout:false,impact:0,lastImpact:0,
  cockpit:new THREE.Object3D(),driven:true,spots:[],RW:.35,
  async build(){
    for(const def of VEH){try{Garage.list.push(await buildVehicle(def));delete CARDATA[def.data]}catch(e){console.warn('car failed',def.id,e)}}
    this.spots=[-1,1].map(s=>{const sp=new THREE.SpotLight(0xfff0d8,0,70,.5,.65,1.4),tg=new THREE.Object3D();sp.target=tg;sp.userData.s=s;sp.userData.tg=tg;return sp});
    this.attach(Garage.list[0]);
  },
  attach(v){
    if(this.v===v)return;
    const old=this.v;if(old){old.group.rotation.set(0,this.yaw,0);old.group.position.set(this.pos.x,this.y,this.pos.z);for(const s of this.spots)old.group.remove(s,s.userData.tg);old.heads.forEach(h=>h.material.opacity=0);old.tails.forEach(t=>t.material.opacity=.15)}
    this.v=v;this.group=v.group;this.cockpit=v.cockpit;
    this.pos.set(v.group.position.x,0,v.group.position.z);this.yaw=v.group.rotation.y;this.y=v.group.position.y;
    this.vel.set(0,0,0);this.yawRate=0;this.steerIn=0;this.steer=0;this.pitch=this.roll=0;this.slopeP=0;
    this.dyn.setProfile(v.def.P);this.dyn.reset();this.RW=v.def.P.RW;
    const h=v.def.head;for(const s of this.spots){s.position.set(s.userData.s*h[0]*.9,h[1],h[2]);s.userData.tg.position.set(s.userData.s*h[0]*.9,.1,-34);v.group.add(s,s.userData.tg)}
    v.group.rotation.order='YXZ';this.applyPaint(v);
    Player.seat.x=v.cockpit.position.x;Player.seat.z=v.cockpit.position.z+.08;
  },
  applyPaint(v){for(const m of v.paintMats)if(m.color)m.color.copy(L(PAINTS[this.paint][1]))},
  setPaint(i){this.paint=i%PAINTS.length;for(const v of Garage.list)this.applyPaint(v);if(!this.v.paintMats.length)toast('FACTORY FINISH','This car cannot be repainted')},
  update(dt){
    const v=this.v;if(!v)return;
    const I=this.driven?Input:IDLE_IN,D=this.dyn,s=D.s;
    const f=[-Math.sin(this.yaw),-Math.cos(this.yaw)],r=[Math.cos(this.yaw),-Math.sin(this.yaw)];
    s.x=this.pos.x;s.z=this.pos.z;s.psi=this.yaw+PI;
    s.u=this.vel.x*f[0]+this.vel.z*f[1];s.w=-(this.vel.x*r[0]+this.vel.z*r[1]);s.r=this.yawRate;
    const th=this.driven?clamp(I.throttle,0,1):0,bk=this.driven?clamp(I.brake,0,1):0;
    D.step(dt,{up:th>.04,down:bk>.04,thr:th,brk:bk,steer:clamp(I.steerRaw,-1,1),hb:!!I.hand});
    this.pos.x=s.x;this.pos.z=s.z;this.yaw=s.psi-PI;this.yawRate=s.r;
    const f2=[-Math.sin(this.yaw),-Math.cos(this.yaw)],r2=[Math.cos(this.yaw),-Math.sin(this.yaw)];
    this.vel.set(f2[0]*s.u-r2[0]*s.w,0,f2[1]*s.u-r2[1]*s.w);
    this.collide(dt);
    const nf=this.vel.x*f2[0]+this.vel.z*f2[1],nl=this.vel.x*r2[0]+this.vel.z*r2[1];
    this.vf=nf;this.vl=nl;this.gear=s.gear-1;this.reverse=s.gear<0;this.rpm=s.rpm;this.shiftT=s.shift;
    this.steer=s.delta;this.steerIn=s.steer;this.accLong=s.ax;this.accLat=s.u*s.r;this.slip=s.slip;
    const av=Math.abs(nf),hand=!!I.hand&&av>4;
    this.burnout=th>.85&&av<12&&s.gear>0&&s.gear<=2&&s.rpm>3500;
    this.skidding=(s.slip>2.8&&av>5)||(bk>.7&&nf>12&&s.bp>.6)||(hand&&av>6)||this.burnout;
    this.throttleOn=th>.04;this.speedKmh=av*3.6;
    const rs=clamp(this.accLong*.0042,-.06,.06),rl=clamp(-this.accLat*.0105,-.075,.075);
    this.pitch=damp(this.pitch,rs,7,dt);this.roll=damp(this.roll,rl,7,dt);
    this.y=groundY(this.pos.x,this.pos.z);
    {const yf=groundY(this.pos.x+f2[0]*2.2,this.pos.z+f2[1]*2.2),yb=groundY(this.pos.x-f2[0]*2.2,this.pos.z-f2[1]*2.2);this.slopeP=damp(this.slopeP,Math.atan2(yf-yb,4.4),12,dt)}
    const g=v.group;g.rotation.order='YXZ';g.position.set(this.pos.x,this.y,this.pos.z);g.rotation.set(this.pitch+this.slopeP,this.yaw,this.roll);
    const dA=s.u/this.RW*dt;this.wheelSpin+=.22*Math.tanh(dA/.22);
    v.spin.forEach((w,i)=>w.quaternion.setFromAxisAngle(v.axs[i],this.wheelSpin));v.steer.forEach(w=>w.rotation.y=s.delta);
    this.brakeLit=(bk>.04&&nf>.5)||(th>.04&&nf<-.5)||!!I.hand;
    v.tails.forEach(t=>{t.material.opacity=this.brakeLit?.9:.2;t.scale.setScalar(this.brakeLit?.7:.4)});
    v.heads.forEach(h=>h.material.opacity=this.headlights?.9:0);
    for(const sp of this.spots)sp.intensity=this.headlights?4.2:0;
    this.impact=Math.max(0,this.impact-dt*6);
  },
  collide(dt){
    const f=[-Math.sin(this.yaw),-Math.cos(this.yaw)];
    const co=this.v.def.col,offs=[-co.off,0,co.off],R=co.R;
    const hit=(nx,nz,pen,ox,oz)=>{ // push car out along (nx,nz); ox,oz contact offset from car centre
      this.pos.x+=nx*pen;this.pos.z+=nz*pen;
      const vn=this.vel.x*nx+this.vel.z*nz;
      if(vn<0){const j=-vn;this.vel.x+=nx*j;this.vel.z+=nz*j;this.vel.x*=.985;this.vel.z*=.985;
        this.yawRate+=clamp((oz*nx*j-ox*nz*j)*.28,-2,2);
        if(-vn>2.5){if(this.lastCol&&this.lastCol.npc)this.lastCol.npc.hit=3;this.impact=Math.min(1,-vn/18);this.lastImpact=Math.max(this.lastImpact,-vn);this.hitPoint={x:this.pos.x+ox,z:this.pos.z+oz}}}
    };
    for(let it=0;it<2;it++)for(const off of offs){
      const cx=this.pos.x+f[0]*off,cz=this.pos.z+f[1]*off;
      World.near(cx,cz,(bx,c)=>{
        if(bx){this.lastCol=null;
          if(cx<bx.x0-R||cx>bx.x1+R||cz<bx.z0-R||cz>bx.z1+R)return;
          const px=clamp(cx,bx.x0,bx.x1),pz=clamp(cz,bx.z0,bx.z1);let dx=cx-px,dz=cz-pz,d=Math.hypot(dx,dz);
          if(d<1e-4){ // centre inside box: push along nearest face
            const l=cx-bx.x0,rr=bx.x1-cx,t=cz-bx.z0,b=bx.z1-cz,m=Math.min(l,rr,t,b);
            if(m===l){dx=-1;dz=0}else if(m===rr){dx=1;dz=0}else if(m===t){dx=0;dz=-1}else{dx=0;dz=1}d=0;hit(dx,dz,m+R,f[0]*off,f[1]*off);return}
          if(d<R){hit(dx/d,dz/d,R-d,f[0]*off,f[1]*off)}
        }else{
          const dx=cx-c.x,dz=cz-c.z,d=Math.hypot(dx,dz),rr=R+c.r;if(d<rr&&d>1e-4){this.lastCol=c;hit(dx/d,dz/d,rr-d,f[0]*off,f[1]*off);}
        }
      });
    }
  },
  teleport(x,z,yaw){this.pos.set(x,0,z);this.yaw=yaw;this.vel.set(0,0,0);this.yawRate=0;this.steerIn=0;if(this.v){this.dyn.reset();this.v.group.position.set(x,groundY(x,z),z);this.v.group.rotation.set(0,yaw,0)}}
};
