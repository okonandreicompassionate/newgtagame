// ===================== humans: instanced figures posed from the baked Mixamo joint data =====================
const WJ={};WALK.names.forEach((n,i)=>WJ[n]=i);
const NJ=WALK.names.length;
const Humans={
  cap:96,nL:0,nB:0,nS:0,
  init(){
    const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.72,metalness:0});
    const mk=(g,n)=>{const im=new THREE.InstancedMesh(g,m,this.cap*n);im.frustumCulled=false;im.count=0;im.castShadow=true;im.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(this.cap*n*3),3);scene.add(im);return im};
    this.limbs=mk(new THREE.CylinderGeometry(.74,1,1,9),9);this.boxes=mk(new THREE.BoxGeometry(1,1,1),4);this.spheres=mk(new THREE.SphereGeometry(1,12,9),4);
    this.J=new Float32Array(NJ*3);
    this.SKINS=['#f1c9a5','#d9a27a','#b5774e','#8a5434','#5e3a24','#3e2616'].map(L);
    this.SHIRTS=['#e8e8e8','#c0392b','#2c4a7c','#2f6b4f','#e0b43a','#1a1a1c','#7a4a8a','#d9722b','#8aa0b4','#cfc3a5'].map(L);
    this.PANTS=['#1f2937','#2b2f36','#4a5568','#6b5a45','#1c2a44','#3a3f46','#7a7f86'].map(L);
    this.HAIRS=['#14100d','#2a1a10','#4a3220','#c9a45a','#0b0b0b','#6a6a6a'].map(L);
    this.SHOES=['#f2f2f2','#15161a','#8a2b2b','#3b3f46'].map(L);
  },
  randomFig(){const R=Math.random,pick=a=>a[(R()*a.length)|0];
    return{skin:pick(this.SKINS),shirt:pick(this.SHIRTS),pants:pick(this.PANTS),hair:pick(this.HAIRS),shoes:pick(this.SHOES),long:R()<.4,shorts:R()<.18,sc:.93+R()*.13}},
  begin(){this.nL=this.nB=this.nS=0},
  end(){for(const[im,n]of[[this.limbs,this.nL],[this.boxes,this.nB],[this.spheres,this.nS]]){im.count=n;im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true}},
  // ---- pose builders: fill J (world joint positions) ----
  poseWalk(frame,x,y,z,yaw,lean,sc,idle){
    const J=this.J,d=WALK.d,F=WALK.F;
    let f0,f1,u;if(idle){f0=f1=WALK.idle;u=0}else{frame=((frame%F)+F)%F;f0=Math.floor(frame);f1=(f0+1)%F;u=frame-f0}
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cl=Math.cos(-lean),sl=Math.sin(-lean);
    for(let j=0;j<NJ;j++){
      const a=(f0*NJ+j)*3,b=(f1*NJ+j)*3;
      let px=(d[a]+(d[b]-d[a])*u)*sc,py=(d[a+1]+(d[b+1]-d[a+1])*u)*sc,pz=(d[a+2]+(d[b+2]-d[a+2])*u)*sc;
      const y2=py*cl-pz*sl,z2=py*sl+pz*cl;py=y2;pz=z2;
      J[j*3]=x+px*cy+pz*sy;J[j*3+1]=y+py;J[j*3+2]=z-px*sy+pz*cy}
  },
  // clip joints are in the raw clip frame; map(px,py,pz,out) gives world coords
  poseClip(clip,frame,sc,map){
    const J=this.J,d=clip.d,F=clip.F;frame=clamp(frame,0,F-1.001);const f0=Math.floor(frame),f1=Math.min(F-1,f0+1),u=frame-f0,o=[0,0,0];
    for(let j=0;j<NJ;j++){const a=(f0*NJ+j)*3,b=(f1*NJ+j)*3;
      map((d[a]+(d[b]-d[a])*u)*sc,(d[a+1]+(d[b+1]-d[a+1])*u)*sc,(d[a+2]+(d[b+2]-d[a+2])*u)*sc,o);J[j*3]=o[0];J[j*3+1]=o[1];J[j*3+2]=o[2]}
  },
  // ---- draw the figure currently in J ----
  draw(fig,yaw,hideHead){
    const J=this.J,sc=fig.sc,M=this.limbs.instanceMatrix.array,B=this.boxes.instanceMatrix.array,S=this.spheres.instanceMatrix.array;
    const p=(n)=>n*3;
    const cyl=(a,b,r,col)=>{
      let dx=J[b*3]-J[a*3],dy=J[b*3+1]-J[a*3+1],dz=J[b*3+2]-J[a*3+2];const len=Math.hypot(dx,dy,dz);if(len<1e-4)return;
      dx/=len;dy/=len;dz/=len;
      let rx,ry,rz;if(Math.abs(dz)<.9){rx=dy*1-dz*0;ry=dz*0-dx*1;rz=0}else{rx=0;ry=dz*1;rz=-dy*1}  // cross(dir, ref)
      let l=Math.hypot(rx,ry,rz)||1;rx/=l;ry/=l;rz/=l;
      const zx=ry*dz-rz*dy,zy=rz*dx-rx*dz,zz=rx*dy-ry*dx,o=this.nL*16,rr=r*sc;
      M[o]=rx*rr;M[o+1]=ry*rr;M[o+2]=rz*rr;M[o+3]=0;M[o+4]=dx*len;M[o+5]=dy*len;M[o+6]=dz*len;M[o+7]=0;M[o+8]=zx*rr;M[o+9]=zy*rr;M[o+10]=zz*rr;M[o+11]=0;
      M[o+12]=(J[a*3]+J[b*3])/2;M[o+13]=(J[a*3+1]+J[b*3+1])/2;M[o+14]=(J[a*3+2]+J[b*3+2])/2;M[o+15]=1;
      this.limbs.setColorAt(this.nL++,col)};
    const box=(cx,cy2,cz,ax,ay,az,sx,sy,sz,col)=>{const o=this.nB*16;
      B[o]=ax[0]*sx;B[o+1]=ax[1]*sx;B[o+2]=ax[2]*sx;B[o+3]=0;B[o+4]=ay[0]*sy;B[o+5]=ay[1]*sy;B[o+6]=ay[2]*sy;B[o+7]=0;B[o+8]=az[0]*sz;B[o+9]=az[1]*sz;B[o+10]=az[2]*sz;B[o+11]=0;B[o+12]=cx;B[o+13]=cy2;B[o+14]=cz;B[o+15]=1;
      this.boxes.setColorAt(this.nB++,col)};
    const sph=(cx,cy2,cz,rx,ry,rz,col)=>{const o=this.nS*16,c=Math.cos(yaw),s=Math.sin(yaw);
      S[o]=c*rx;S[o+1]=0;S[o+2]=-s*rx;S[o+3]=0;S[o+4]=0;S[o+5]=ry;S[o+6]=0;S[o+7]=0;S[o+8]=s*rz;S[o+9]=0;S[o+10]=c*rz;S[o+11]=0;S[o+12]=cx;S[o+13]=cy2;S[o+14]=cz;S[o+15]=1;
      this.spheres.setColorAt(this.nS++,col)};
    const V=(n)=>[J[n*3],J[n*3+1],J[n*3+2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],nrm=(a)=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]},cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const jn=WJ;
    // legs
    const legCol=fig.shorts?fig.skin:fig.pants;
    for(const s of['Left','Right']){
      cyl(jn[s+'UpLeg'],jn[s+'Leg'],.088,fig.shorts?fig.skin:fig.pants);cyl(jn[s+'Leg'],jn[s+'Foot'],.064,fig.shorts?fig.skin:fig.pants);
      cyl(jn[s+'Arm'],jn[s+'ForeArm'],.052,fig.shirt);cyl(jn[s+'ForeArm'],jn[s+'Hand'],.043,fig.long?fig.shirt:fig.skin);
    }
    cyl(jn.Neck,jn.Head,.05,fig.skin);
    // torso (box between hips and neck), pelvis, feet
    const hips=V(jn.Hips),neck=V(jn.Neck),ls=V(jn.LeftShoulder),rs=V(jn.RightShoulder);
    const up=nrm(sub(neck,hips));let side=sub(ls,rs);const k=side[0]*up[0]+side[1]*up[1]+side[2]*up[2];side=nrm([side[0]-up[0]*k,side[1]-up[1]*k,side[2]-up[2]*k]);const fw=cr(side,up);
    const shw=Math.hypot(...sub(ls,rs));
    const tc=[(hips[0]*.62+neck[0]*.38),(hips[1]*.62+neck[1]*.38),(hips[2]*.62+neck[2]*.38)];
    const tl=Math.hypot(...sub(neck,hips));
    box(tc[0],tc[1],tc[2],side,up,fw,shw*1.5,tl*1.02,.24*sc,fig.shirt);
    const lu=V(jn.LeftUpLeg),ru=V(jn.RightUpLeg),hw=Math.hypot(...sub(lu,ru));
    box(hips[0]-up[0]*.04,hips[1]-up[1]*.04,hips[2]-up[2]*.04,side,up,fw,hw+.16*sc,.2*sc,.23*sc,fig.shorts||!fig.pants?fig.pants:fig.pants);
    for(const s of['Left','Right']){
      const a=V(jn[s+'Foot']),b=V(jn[s+'Toe_End']),dir=nrm(sub(b,a)),yv=[0,1,0],xv=nrm(cr(yv,dir)),yy=cr(dir,xv),fl=Math.hypot(...sub(b,a));
      box((a[0]+b[0])/2,(a[1]+b[1])/2-.015,(a[2]+b[2])/2,xv,yy,dir,.105*sc,.09*sc,fl+.07*sc,fig.shoes)}
    // head, hair, hands
    if(!hideHead){
      const h=V(jn.Head),t=V(jn.HeadTop_End),hc=[(h[0]+t[0])/2,(h[1]+t[1])/2+.01,(h[2]+t[2])/2];
      sph(hc[0],hc[1],hc[2],.098*sc,.118*sc,.108*sc,fig.skin);
      sph(hc[0]-up[0]*0+fw[0]*.012,hc[1]+.022*sc,hc[2]+fw[2]*.012,.104*sc,.108*sc,.113*sc,fig.hair);
    }else{this.nS+=2}
    for(const s of['Left','Right']){const hd=V(jn[s+'Hand']),m=V(jn[s+'HandMiddle1']);sph(hd[0]*.45+m[0]*.55,hd[1]*.45+m[1]*.55,hd[2]*.45+m[2]*.55,.046*sc,.046*sc,.046*sc,fig.skin)}
    // keep sphere/limb colour buffers aligned if head hidden
  }
};

// ===================== the footballer on foot + entering / leaving the car =====================
const Player={
  state:'car',               // 'car' | 'foot' | 'approach' | 'enter' | 'exit'
  pos:new THREE.Vector3(),yaw:0,speed:0,camYaw:0,camPitch:.12,phase:0,t:0,view:0,   // view 0 chase 1 far 2 eyes
  fig:null,lean:0,sprint:false,
  get active(){return this.state!=='car'},
  initFig(){this.fig={skin:L('#b5774e'),shirt:L('#1f4fc4'),pants:L('#1b2230'),hair:L('#0b0b0b'),shoes:L('#f2f2f2'),long:true,shorts:false,sc:1.0}},
  // car-local -> world
  carToWorld(lx,ly,lz,out){const c=Math.cos(Car.yaw),s=Math.sin(Car.yaw);out[0]=Car.pos.x+lx*c+lz*s;out[1]=Car.y+ly;out[2]=Car.pos.z-lx*s+lz*c},
  seat:{x:-.42,z:.06},
  // clip->car mapping. ENTER: clip +z (car's right) -> local +X, clip +x (car forward) -> local -Z.  EXIT: rotated by PI.
  mapper(kind,dur,tn){
    const seat=this.seat,end=ENTER_END,self=this;
    const ox=kind==='enter'?seat.x-end.z:seat.x,oz=kind==='enter'?seat.z+end.x:seat.z;
    const sit=kind==='enter'?sstep(.42,.78,tn):1-sstep(.2,.55,tn),dy=Car.v.def.sit*sit;
    return(px,py,pz,o)=>{let lx,lz;if(kind==='enter'){lx=pz+ox;lz=-px+oz}else{lx=-px+ox;lz=-pz+oz}self.carToWorld(lx,py+dy,lz,o)}
  },
  startPos(){const o=[0,0,0];const seat=this.seat,ox=seat.x-ENTER_END.z,oz=seat.z+ENTER_END.x;this.carToWorld(ox,0,oz,o);return o},
  interact(){
    if(this.state==='car'){
      if(Car.speedKmh>14){toast('TOO FAST','Slow down to get out');return}
      this.state='exit';this.t=0;Car.driven=false;Car.hornOn=false;this.fig||this.initFig();this.exitFrom=G.camMode;
      const o=[0,0,0];this.carToWorld(this.seat.x,0,this.seat.z,o);this.pos.set(o[0],0,o[2]);this.yaw=Car.yaw;this.camYaw=Car.yaw;this.speed=0;
    }else if(this.state==='foot'){
      const trafficCar=Traffic.nearest(this.pos.x,this.pos.z);
      const n=Garage.nearest(this.pos.x,this.pos.z);
      if(trafficCar&&(!n||Math.hypot(trafficCar.x-this.pos.x,trafficCar.z-this.pos.z)<=n.d)){
        const source=Garage.list[trafficCar.modelIndex]||Garage.list[0];
        if(!source){toast('NO CAR AVAILABLE','');return}
        const v=cloneVehicle(source,trafficCar.col);
        v.group.position.set(trafficCar.x,groundY(trafficCar.x,trafficCar.z),trafficCar.z);
        v.group.rotation.set(0,trafficCar.yaw,0);
        Garage.adopt(v);Traffic.take(trafficCar);Car.attach(v);
        this.state='approach';this.t=0;toast('VEHICLE TAKEN',v.name);return;
      }
      if(!n||n.d>7){toast('NO CAR NEARBY','Walk up to a car and press F');return}
      if(n.v===Car.v&&Car.speedKmh>10){toast('CAR IS MOVING','Wait for it to stop');return}
      if(n.v!==Car.v)Car.attach(n.v);
      this.state='approach';this.t=0;this.camYaw=this.camYaw;
    }
  },
  prompt(){
    if(this.state==='car')return Car.speedKmh<14?'F  Get out':'';
    if(this.state==='foot'){const c=Traffic.nearest(this.pos.x,this.pos.z),n=Garage.nearest(this.pos.x,this.pos.z);if(c&&(!n||Math.hypot(c.x-this.pos.x,c.z-this.pos.z)<=n.d))return'F  Steal this car';if(!n)return'';return n.d<4.5?'F  Get in the '+n.v.name:(n.d<7?'Move closer to the '+n.v.name:'')}
    return'';
  },
  collide(R=.36){
    for(let it=0;it<2;it++){
      const x=this.pos.x,z=this.pos.z;
      World.near(x,z,(bx,c)=>{
        if(bx){if(x<bx.x0-R||x>bx.x1+R||z<bx.z0-R||z>bx.z1+R)return;
          const px=clamp(this.pos.x,bx.x0,bx.x1),pz=clamp(this.pos.z,bx.z0,bx.z1);let dx=this.pos.x-px,dz=this.pos.z-pz,d=Math.hypot(dx,dz);
          if(d<1e-4){const l=this.pos.x-bx.x0,r=bx.x1-this.pos.x,t=this.pos.z-bx.z0,b=bx.z1-this.pos.z,m=Math.min(l,r,t,b);
            if(m===l)this.pos.x=bx.x0-R;else if(m===r)this.pos.x=bx.x1+R;else if(m===t)this.pos.z=bx.z0-R;else this.pos.z=bx.z1+R;return}
          if(d<R){this.pos.x+=dx/d*(R-d);this.pos.z+=dz/d*(R-d)}
        }else{const dx=this.pos.x-c.x,dz=this.pos.z-c.z,d=Math.hypot(dx,dz),rr=R+c.r;if(d<rr&&d>1e-4){this.pos.x+=dx/d*(rr-d);this.pos.z+=dz/d*(rr-d)}}
      });
      // parked cars (including the one we last drove)
      for(const v of Garage.list){if(v===Car.v&&Car.driven)continue;const gp=v===Car.v?Car.pos:v.group.position,yw=v===Car.v?Car.yaw:v.group.rotation.y,f=[-Math.sin(yw),-Math.cos(yw)],co=v.def.col;
        for(const off of[-co.off,0,co.off]){const cx=gp.x+f[0]*off,cz=gp.z+f[1]*off,dx=this.pos.x-cx,dz=this.pos.z-cz,d=Math.hypot(dx,dz),rr=R+co.R;if(d<rr&&d>1e-4){this.pos.x+=dx/d*(rr-d);this.pos.z+=dz/d*(rr-d)}}}
    }
  },
  update(dt){
    const st=this.state;if(st==='car')return;
    // camera look (drag)
    if(Input.drag){this.camYaw-=Input.mouseDX*.006;this.camPitch=clamp(this.camPitch+Input.mouseDY*.004,-.55,.9)}
    if(st==='foot'){
      const mx=-Input.steerRaw,mf=Input.throttle-Input.brake,mag=Math.min(1,Math.hypot(mx,mf));
      this.sprint=Input.down('ShiftLeft')||Input.down('ShiftRight');
      const cy=this.camYaw,fx=-Math.sin(cy),fz=-Math.cos(cy),rx=Math.cos(cy),rz=-Math.sin(cy);
      let vx=fx*mf+rx*mx,vz=fz*mf+rz*mx;const vl=Math.hypot(vx,vz);if(vl>1e-3){vx/=vl;vz/=vl}
      const target=mag>.08?mag*(this.sprint?5.6:2.3):0;
      this.speed+=(target-this.speed)*clamp(9*dt,0,1);if(this.speed<.03&&target===0)this.speed=0;
      if(mag>.08){this.dirx=vx;this.dirz=vz;
        const ty=this.view===2?cy:Math.atan2(-vx,-vz);this.yaw=lerpAng(this.yaw,ty,clamp(14*dt,0,1))}
      else if(this.view===2)this.yaw=lerpAng(this.yaw,cy,clamp(10*dt,0,1));
      if(this.dirx!==undefined){this.pos.x+=this.dirx*this.speed*dt;this.pos.z+=this.dirz*this.speed*dt}
      this.collide();this.pos.y=groundY(this.pos.x,this.pos.z);
      const rate=this.speed/WALK.spd;this.phase+=Math.min(rate,2.4)*WALK.fps*dt;
      this.lean=damp(this.lean,this.sprint&&this.speed>3?.2:this.speed>.5?.05:0,8,dt);
    }else if(st==='approach'){
      const s0=this.startPos(),dx=s0[0]-this.pos.x,dz=s0[2]-this.pos.z,d=Math.hypot(dx,dz);this.t+=dt;
      const sp=3.2;if(d>.12&&this.t<1.8){const st2=Math.min(d,sp*dt);this.pos.x+=dx/d*st2;this.pos.z+=dz/d*st2;this.yaw=lerpAng(this.yaw,Math.atan2(-dx,-dz),clamp(14*dt,0,1));this.phase+=sp/WALK.spd*WALK.fps*dt;this.speed=sp}
      else{this.state='enter';this.t=0;this.speed=0}
      this.pos.y=groundY(this.pos.x,this.pos.z);
    }else if(st==='enter'||st==='exit'){
      const C=st==='enter'?ENTER:EXIT,rate=2.1;this.t+=dt*rate*C.fps;
      const o=[0,0,0],tn=this.t/(C.F-1),mp=this.mapper(st,0,tn);
      // root follows the hips (for camera / focus)
      const f=clamp(this.t,0,C.F-1.001),f0=Math.floor(f),u=f-f0,f1=Math.min(C.F-1,f0+1);
      const hx=C.d[f0*NJ*3]*(1-u)+C.d[f1*NJ*3]*u,hz=C.d[f0*NJ*3+2]*(1-u)+C.d[f1*NJ*3+2]*u;mp(hx*1,0,hz*1,o);this.pos.set(o[0],0,o[2]);
      if(this.t>=C.F-1){
        if(st==='enter'){this.state='car';Car.driven=true;cam.init=false;toast('LET\'S GO','F to get out');Car.speedKmh=0}
        else{this.state='foot';const e=[0,0,0];const ex=this.mapper('exit',0,1);ex(C.d[(C.F-1)*NJ*3],0,C.d[(C.F-1)*NJ*3+2],e);this.pos.set(e[0],0,e[2]);this.yaw=Car.yaw;this.camYaw=Car.yaw;this.speed=0;this.dirx=undefined;this.collide()}
      }
    }
  },
  addFigure(){this.fig||this.initFig();Skin.drawPlayer(this)},
  // camera for on-foot play
  updateCamera(dt){
    const p=this.pos,seated=this.state==='enter'||this.state==='exit';
    camera.near=this.view===2?.06:.15;
    if(this.view===2&&this.state==='foot'){
      const bob=Math.sin(this.phase*.19)*.025*clamp(this.speed/2.5,0,1);
      camera.position.set(p.x-Math.sin(this.yaw)*.12,p.y+1.66+bob,p.z-Math.cos(this.yaw)*.12);
      camera.quaternion.setFromEuler(new THREE.Euler(-(this.camPitch-.12)*.9,this.camYaw,0,'YXZ'));
      camera.fov=damp(camera.fov,74+clamp(this.speed/6,0,1)*8,6,dt);camera.updateProjectionMatrix();return}
    const far=this.view===1,dist=far?6.5:3.5,h0=1.5;
    const pit=this.camPitch,cy=this.camYaw;
    const want=new THREE.Vector3(p.x+Math.sin(cy)*dist*Math.cos(pit*.7),p.y+h0+Math.sin(pit)*dist*.9+(far?1.2:.3),p.z+Math.cos(cy)*dist*Math.cos(pit*.7));
    const look0=new THREE.Vector3(p.x,p.y+1.45,p.z);
    const test=(q)=>{let inside=false;World.near(q.x,q.z,(bx)=>{if(bx&&q.x>bx.x0-.3&&q.x<bx.x1+.3&&q.z>bx.z0-.3&&q.z<bx.z1+.3)inside=true});return inside};
    let tt=1;const probe=new THREE.Vector3();for(;tt>.2;tt-=.12){probe.lerpVectors(look0,want,tt);if(!test(probe))break}
    want.lerpVectors(look0,want,Math.max(tt,.2));want.y=Math.max(want.y,p.y+.5);
    if(!cam.init){cam.pos.copy(want);cam.init=true}
    cam.pos.lerp(want,1-Math.exp(-12*dt));camera.position.copy(cam.pos);
    camera.lookAt(p.x-Math.sin(cy)*1.0,p.y+1.35,p.z-Math.cos(cy)*1.0);
    camera.fov=damp(camera.fov,sprintFov(this),5,dt);camera.updateProjectionMatrix();
  }
};
const sprintFov=(P)=>58+clamp(P.speed/6,0,1)*8;
const ENTER_END={x:ENTER.d[(ENTER.F-1)*NJ*3],z:ENTER.d[(ENTER.F-1)*NJ*3+2]};
// the point the camera / minimap / mission checks treat as "me"
const Foc={get pos(){return Player.active?Player.pos:Car.pos},get yaw(){return Player.active?Player.camYaw:Car.yaw}};
