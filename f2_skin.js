// ===================== skinned player: real mesh driven by the user's Mixamo clips (+ run) =====================
const Skin={
  ready:false,K:1.011,
  init(){
    this.names=SKIN_DATA.names;this.NB=this.names.length;this.clips={};
    for(const k in SKIN_DATA.clips){const c=SKIN_DATA.clips[k],b=atob(c.q),raw=new Uint8Array(b.length);for(let i=0;i<b.length;i++)raw[i]=b.charCodeAt(i);
      const i16=new Int16Array(raw.buffer),f=new Float32Array(i16.length);for(let i=0;i<i16.length;i++)f[i]=i16[i]/32767;this.clips[k]={F:c.F,q:f,hp:c.hp}}
    this.A=new Float32Array(this.NB*4);this.B=new Float32Array(this.NB*4);
    this.q0=new THREE.Quaternion();this.q1=new THREE.Quaternion();this.hA=new THREE.Vector3();this.hB=new THREE.Vector3();this.runPh=0;this.last=performance.now();
    const bin=atob(SKIN_DATA.glb),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    new THREE.GLTFLoader().parse(u.buffer,'',g=>this.setModel(g.scene),e=>console.warn('skin load failed',e));
  },
  // swap in any Mixamo-rigged character (.glb/.gltf/.fbx) picked by the player
  loadFile(file){
    const ext=file.name.split('.').pop().toLowerCase(),rd=new FileReader();
    rd.onload=()=>{try{
      if(ext==='fbx')this.setModel(new THREE.FBXLoader().parse(rd.result,''));
      else new THREE.GLTFLoader().parse(rd.result,'',g=>this.setModel(g.scene),e=>toast('CHARACTER','Could not read that file'));
    }catch(e){console.warn(e);toast('CHARACTER','Could not read that file')}};
    rd.readAsArrayBuffer(file);
  },
  setModel(obj){
    if(this.root){scene.remove(this.root)}
    const root=new THREE.Group();root.add(obj);
    obj.updateMatrixWorld(true);let h=new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()).y;
    if(!(h>0)){toast('CHARACTER','No mesh found');return}
    obj.scale.multiplyScalar(1.8/h);this.K=1.8/1.78;
    const map={};obj.traverse(o=>{if(o.isBone)map[o.name]=o;if(o.isMesh){o.frustumCulled=false;o.castShadow=true;o.receiveShadow=false;
      const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms){if(!m)continue;if(m.roughness!==undefined){m.roughness=Math.max(m.roughness,.7);m.metalness=Math.min(m.metalness,.25)}if(m.shininess!==undefined)m.shininess=8;if(m.map)m.map.encoding=THREE.sRGBEncoding}}});
    const bones=this.names.map(n=>map[n]),hips=map['mixamorigHips'];
    if(!hips){toast('CHARACTER','Needs a Mixamo rig (mixamorig bones)');return}
    obj.updateMatrixWorld(true);hips.parent.updateMatrixWorld(true);
    this.Pinv=hips.parent.matrixWorld.clone().invert();
    const pq=new THREE.Quaternion();hips.parent.matrixWorld.decompose(new THREE.Vector3(),pq,new THREE.Vector3());this.hipFix=pq.invert();
    this.hipIdx=this.names.indexOf('mixamorigHips');this.bones=bones;this.hips=hips;
    scene.add(root);root.visible=false;this.root=root;this.ready=true;
  },
  sample(name,frame,loop,dst){const c=this.clips[name],F=c.F,NB=this.NB;
    if(loop)frame=((frame%F)+F)%F;else frame=clamp(frame,0,F-1.001);
    const f0=Math.floor(frame),f1=loop?(f0+1)%F:Math.min(F-1,f0+1),u=frame-f0,q0=this.q0,q1=this.q1;
    for(let b=0;b<NB;b++){q0.fromArray(c.q,(f0*NB+b)*4);q1.fromArray(c.q,(f1*NB+b)*4);q0.slerp(q1,u).normalize();q0.toArray(dst,b*4)}
    return frame;
  },
  // hips position in the model's root space (metres) for each clip kind
  hipsFor(name,frame,out){
    const c=this.clips[name],F=c.F;
    if(name==='run'||name==='idle'){frame=((frame%F)+F)%F;const f0=Math.floor(frame),f1=(f0+1)%F,u=frame-f0,h=c.hp;
      const K=this.K/1.0278;out.set((h[f0*3]+(h[f1*3]-h[f0*3])*u)*K,(h[f0*3+1]+(h[f1*3+1]-h[f0*3+1])*u)*K,(h[f0*3+2]+(h[f1*3+2]-h[f0*3+2])*u)*K);return out}
    const D=name==='walk'?WALK:name==='enter'?ENTER:EXIT,d=D.d,sg=name==='walk'?-1:1;
    frame=name==='walk'?((frame%F)+F)%F:clamp(frame,0,F-1.001);const f0=Math.floor(frame),f1=name==='walk'?(f0+1)%F:Math.min(F-1,f0+1),u=frame-f0,a=f0*NJ*3,b=f1*NJ*3,K=this.K;
    out.set(sg*(d[a]+(d[b]-d[a])*u)*K,(d[a+1]+(d[b+1]-d[a+1])*u)*K,sg*(d[a+2]+(d[b+2]-d[a+2])*u)*K);return out;
  },
  blend(A,B,w){const q0=this.q0,q1=this.q1;for(let b=0;b<this.NB;b++){q0.fromArray(A,b*4);q1.fromArray(B,b*4);q0.slerp(q1,w).normalize();q0.toArray(A,b*4)}},
  apply(Q,hp){for(let b=0;b<this.NB;b++){const bn=this.bones[b];if(!bn)continue;bn.quaternion.fromArray(Q,b*4);if(b===this.hipIdx)bn.quaternion.premultiply(this.hipFix)}this.hips.position.copy(hp).applyMatrix4(this.Pinv)},
  // place + pose for the player's current state
  drawPlayer(P){
    if(!this.ready){return}
    const st=P.state,now=performance.now(),dt=Math.min(.1,(now-this.last)/1000);this.last=now;
    if(st==='car'){this.root.visible=false;return}
    const fpv=P.view===2&&st==='foot';this.root.visible=!fpv;if(fpv)return;
    const r=this.root,hp=this.hA;
    if(st==='enter'||st==='exit'){
      const name=st,C=st==='enter'?ENTER:EXIT,tn=P.t/(C.F-1),seat=P.seat,end=ENTER_END;
      const ox=st==='enter'?seat.x-end.z:seat.x,oz=st==='enter'?seat.z+end.x:seat.z;
      const sit=st==='enter'?sstep(.42,.78,tn):1-sstep(.2,.55,tn),dy=Car.v.def.sit*sit;
      this.sample(name,P.t,false,this.A);this.hipsFor(name,P.t,hp);this.apply(this.A,hp);
      const o=[0,0,0];P.carToWorld(ox,dy,oz,o);r.position.set(o[0],o[1],o[2]);r.rotation.set(0,Car.yaw+(st==='enter'?Math.PI/2:Math.PI),0);
      return;
    }
    const sp=P.speed;
    this.sample('walk',P.phase,true,this.A);this.hipsFor('walk',P.phase,hp);
    const wi=clamp(1-sp/.7,0,1);
    if(wi>0){this.sample('idle',now*.03,true,this.B);this.hipsFor('idle',now*.03,this.hB);this.blend(this.A,this.B,wi);hp.lerp(this.hB,wi)}
    const wr=clamp((sp-2.8)/1.2,0,1);
    if(wr>0){this.runPh+=sp/4.5*30*dt;this.sample('run',this.runPh,true,this.B);this.hipsFor('run',this.runPh,this.hB);this.blend(this.A,this.B,wr);hp.lerp(this.hB,wr)}
    this.apply(this.A,hp);
    r.position.set(P.pos.x,P.pos.y,P.pos.z);r.rotation.set(0,P.yaw+Math.PI+(this.faceOff||0),0);
  }
};
