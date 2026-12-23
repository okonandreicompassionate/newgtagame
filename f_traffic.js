// ===================== NPC traffic (instanced, grid-lane AI with signals) =====================
const edgeOpen=(i,j,dx,dz)=>nodeExists(i,j)&&nodeExists(i+dx,j+dz)&&(dx!==0?edgeExistsX(Math.min(i,i+dx),j):edgeExistsZ(i,Math.min(j,j+dz)));
const NPC_MAX=84,LANE=3.5,STOP_D=14.3;
const NPC_MODEL_MAX=10,NPC_MODEL_COPIES=2,NPC_MODEL_RANGE=260;
const NPC_PAINTS=['#f0eee8','#17212d','#9c2635','#176044','#d49b20','#283e65','#b65d2c','#d5d9de','#3d6b4f','#8c1d2c'];
const NPC_MODEL_WEIGHTS=[.16,.22,.2,.36,.06];
const Traffic={
  cars:[],active:0,modelPool:[],
  init(){
    for(let k=0;k<NPC_MAX;k++)this.cars.push({alive:false,dyn:[{x:0,z:0,r:1,npc:null},{x:0,z:0,r:1,npc:null}]});
    World.dyn=[];
  },
  nearest(x,z,maxDistance=5.5){
    let best=null,bd=maxDistance;
    for(const c of this.cars){if(!c.alive)continue;const d=Math.hypot(c.x-x,c.z-z);if(d<bd){bd=d;best=c}}
    return best;
  },
  take(c){
    if(!c||!c.alive)return false;
    c.alive=false;
    for(const d of c.dyn){const i=World.dyn.indexOf(d);if(i>=0)World.dyn.splice(i,1)}
    return true;
  },
  initModels(){
    const sources=Garage.list.slice(0,VEH.length).filter(v=>v&&v.group&&v.group.children[0]&&v.group.children[0].children[0]);
    if(!sources.length)return;
    for(const source of sources){
      const sourceIndex=VEH.indexOf(source.def);if(sourceIndex<0)continue;
      const sourceVisual=source.group.children[0].children[0];
      for(let variant=0;variant<NPC_MODEL_COPIES;variant++){
        const root=new THREE.Group(),visual=sourceVisual.clone(true),paintMats=[],paintClones=new Map();
        root.rotation.order='YXZ';root.add(visual);root.visible=false;scene.add(root);
        visual.traverse(o=>{
          if(!o.isMesh)return;
          o.castShadow=false;o.receiveShadow=true;
          if(!source.def.paint)return;
          const replace=m=>{
            if(!source.def.paint.test(m.name))return m;
            let copy=paintClones.get(m);
            if(!copy){copy=m.clone();paintClones.set(m,copy);paintMats.push(copy)}
            return copy;
          };
          o.material=Array.isArray(o.material)?o.material.map(replace):replace(o.material);
        });
        const wheels=source.spin.map((wheel,k)=>({node:visual.getObjectByName(wheel.name),axis:source.axs[k]})).filter(w=>w.node);
        const steering=['STEER_LF','STEER_RF'].map(name=>visual.getObjectByName(name)).filter(Boolean);
        this.modelPool.push({root,sourceIndex,variant,wheels,steering,paintMats,paintIndex:-1,car:null});
      }
    }
  },
  spawn(c,px,pz,fresh){
    const sources=Garage.list.slice(0,VEH.length).filter(v=>v&&v.def.trafficSize);
    if(!sources.length){c.alive=false;return false}
    const totalWeight=sources.reduce((sum,v)=>sum+(NPC_MODEL_WEIGHTS[VEH.indexOf(v.def)]||0),0);
    if(totalWeight<=0){c.alive=false;return false}
    for(let tries=0;tries<30;tries++){
      const ang=Math.random()*TAU,dist=fresh?rand(60,320):rand(220,340);
      const i=Math.round((px+Math.cos(ang)*dist)/CELL),j=Math.round((pz+Math.sin(ang)*dist)/CELL);
      const dirs=[[1,0],[-1,0],[0,1],[0,-1]],[hx,hz]=dirs[(Math.random()*4)|0];
      if(!edgeOpen(i,j,-hx,-hz))continue;
      const d=rand(28,CELL-14),rx=-hz,rz=hx,x=i*CELL-hx*d+rx*LANE,z=j*CELL-hz*d+rz*LANE;
      if(Math.hypot(x-px,z-pz)<(fresh?45:150))continue;
      let ok=true;for(const o of this.cars)if(o.alive&&o!==c&&Math.hypot(o.x-x,o.z-z)<10){ok=false;break}
      if(!ok)continue;
      let roll=Math.random()*totalWeight,source=sources[0];
      for(const candidate of sources){roll-=NPC_MODEL_WEIGHTS[VEH.indexOf(candidate.def)]||0;if(roll<0){source=candidate;break}}
      const modelIndex=VEH.indexOf(source.def);
      const dimensions=source.def.trafficSize,isBus=source.def.id==='bus';
      Object.assign(c,{alive:true,x,z,hx,hz,i,j,state:'road',speed:rand(6,12),cruise:isBus?rand(9,13):rand(11,17),t:0,hit:0,stuck:0,ghost:0,wheelAngle:Math.random()*TAU,
        modelIndex,paintIndex:(Math.random()*NPC_PAINTS.length)|0,
        len:dimensions[2]/2,wid:dimensions[0]/2,bus:isBus,brake:false,
        yaw:Math.atan2(-hx,-hz),honkT:0});
      return true}
    c.alive=false;return false},
  chooseTurn(c){
    const{hx,hz,i,j}=c,opts=[];
    const add=(dx,dz,w)=>{if(edgeOpen(i,j,dx,dz))opts.push([dx,dz,w])};
    add(hx,hz,.6);add(hz,-hx,.2);add(-hz,hx,.2);
    if(!opts.length)add(-hx,-hz,1);
    let s=0;for(const o of opts)s+=o[2];let r=Math.random()*s;for(const o of opts){r-=o[2];if(r<=0)return o}return opts[0]},
  update(dt,px,pz){
    const target=Math.min(quality.traffic,NPC_MAX);
    // populate
    let alive=0;for(const c of this.cars)if(c.alive)alive++;
    for(const c of this.cars){if(alive>=target)break;if(!c.alive){if(this.spawn(c,px,pz,!this.started))alive++}}
    this.started=this.started||alive>=target*.9;
    const clock=World.clock;
    World.dyn.length=0;
    for(const c of this.cars){
      if(!c.alive)continue;
      const dp=Math.hypot(c.x-px,c.z-pz);
      if(dp>400||alive>target+2){c.alive=false;alive--;continue}
      const N=[c.i*CELL,c.j*CELL];
      let fx=c.hx,fz=c.hz;
      if(c.state==='turn'){const t=c.t,dx=2*(1-t)*(c.C[0]-c.E[0])+2*t*(c.X[0]-c.C[0]),dz=2*(1-t)*(c.C[1]-c.E[1])+2*t*(c.X[1]-c.C[1]),l=Math.hypot(dx,dz)||1;fx=dx/l;fz=dz/l}
      // desired speed
      let vmax=c.cruise;
      let dist=(N[0]-c.x)*c.hx+(N[1]-c.z)*c.hz;
      if(c.state==='road'){
        const st=c.j===-5?0:signalFor(c.hz!==0,c.i,c.j,clock);
        if(st!==0&&dist>10.5){const need=dist-STOP_D;
          if(st===2||need>c.speed*c.speed/(2*6)){vmax=Math.min(vmax,Math.sqrt(Math.max(0,2*4.5*need)))}}
        else if(dist<22)vmax=Math.min(vmax,9);   // slow through junction
      }else vmax=Math.min(vmax,7);
      // car following + player/other avoidance
      if(c.ghost<=0){
        const check=(ox,oz,halfLength)=>{const rx=ox-c.x,rz=oz-c.z,ah=rx*fx+rz*fz;if(ah<0||ah>24)return;const lat=Math.abs(rx*-fz+rz*fx);if(lat>2.3)return;
          const gap=ah-c.len-halfLength;vmax=Math.min(vmax,Math.max(0,gap-1.2)*.85)};
        for(const o of this.cars){if(o===c||!o.alive)continue;if(Math.abs(o.x-c.x)>26||Math.abs(o.z-c.z)>26)continue;check(o.x,o.z,o.len)}
        check(Car.pos.x,Car.pos.z,Car.v?Car.v.def.trafficSize[2]/2:2.2);if(Player.active)check(Player.pos.x,Player.pos.z,.4);
      }
      if(c.hit>0){c.hit-=dt;vmax=0;c.honkT-=dt;if(c.honkT<=0){c.honkT=rand(.8,2);if(dp<120&&Audio.ready)Audio.honk(dp,c)}}
      // speed control
      const acc=vmax>c.speed?3.2:9;
      c.brake=vmax<c.speed-.3;
      c.speed=c.speed+clamp(vmax-c.speed,-acc*dt,acc*dt);if(c.speed<0)c.speed=0;
      if(c.speed<.25&&c.hit<=0&&c.ghost<=0){c.stuck+=dt;if(c.stuck>7){c.ghost=4;c.stuck=0}}else if(c.speed>1)c.stuck=0;
      if(c.ghost>0)c.ghost-=dt;
      // move
      if(c.state==='road'){
        c.x+=c.hx*c.speed*dt;c.z+=c.hz*c.speed*dt;
        const rx=-c.hz,rz=c.hx;if(c.hx!==0)c.z=N[1]+rz*LANE;else c.x=N[0]+rx*LANE;
        dist=(N[0]-c.x)*c.hx+(N[1]-c.z)*c.hz;
        if(dist<=7.0){
          const[nx,nz]=this.chooseTurn(c),r=[-c.hz,c.hx],r2=[-nz,nx];
          c.E=[N[0]-c.hx*7+r[0]*LANE,N[1]-c.hz*7+r[1]*LANE];c.X=[N[0]+nx*7+r2[0]*LANE,N[1]+nz*7+r2[1]*LANE];
          c.C=(nx===c.hx&&nz===c.hz)?[(c.E[0]+c.X[0])/2,(c.E[1]+c.X[1])/2]:[N[0]+r[0]*LANE+r2[0]*LANE,N[1]+r[1]*LANE+r2[1]*LANE];
          c.nh=[nx,nz];c.state='turn';c.t=0;
        }
      }else{
        const t=c.t,dx=2*(1-t)*(c.C[0]-c.E[0])+2*t*(c.X[0]-c.C[0]),dz=2*(1-t)*(c.C[1]-c.E[1])+2*t*(c.X[1]-c.C[1]),l=Math.hypot(dx,dz)||1;
        c.t+=c.speed*dt/l;
        const tt=Math.min(c.t,1);
        c.x=(1-tt)*(1-tt)*c.E[0]+2*(1-tt)*tt*c.C[0]+tt*tt*c.X[0];c.z=(1-tt)*(1-tt)*c.E[1]+2*(1-tt)*tt*c.C[1]+tt*tt*c.X[1];
        if(c.t>=1){c.hx=c.nh[0];c.hz=c.nh[1];c.i+=c.hx;c.j+=c.hz;c.state='road'}
      }
      const ty=Math.atan2(-fx,-fz);let dy=ty-c.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));c.yaw+=dy*clamp(14*dt,0,1);
      c.yawRate=dt>0?dy*clamp(14*dt,0,1)/dt:0;c.wheelAngle=(c.wheelAngle+c.speed*dt/.34)%TAU;
      // collider circles for the player
      const sx=Math.sin(c.yaw),cz2=Math.cos(c.yaw),L2=Math.max(.25,c.len-c.wid*.5);
      c.dyn[0].x=c.x-sx*L2;c.dyn[0].z=c.z-cz2*L2;c.dyn[1].x=c.x+sx*L2;c.dyn[1].z=c.z+cz2*L2;
      c.dyn[0].r=c.dyn[1].r=.95*c.wid;c.dyn[0].npc=c.dyn[1].npc=c;World.dyn.push(c.dyn[0],c.dyn[1]);
    }
    this.render();
  },
  render(){
    const nearbyByModel=new Map();
    if(!this.modelPool.length)this.initModels();
    for(const c of this.cars){
      if(!c.alive)continue;
      const d=Math.hypot(c.x-Foc.pos.x,c.z-Foc.pos.z);if(d>=NPC_MODEL_RANGE)continue;
      let candidates=nearbyByModel.get(c.modelIndex);if(!candidates){candidates=[];nearbyByModel.set(c.modelIndex,candidates)}
      candidates.push({car:c,d});
    }
    const selected=[];
    for(const candidates of nearbyByModel.values()){
      candidates.sort((a,b)=>a.d-b.d);
      selected.push(...candidates.slice(0,NPC_MODEL_COPIES));
    }
    selected.sort((a,b)=>a.d-b.d);selected.length=Math.min(selected.length,NPC_MODEL_MAX);
    const selectedByModel=new Map();
    for(const item of selected){
      let candidates=selectedByModel.get(item.car.modelIndex);if(!candidates){candidates=[];selectedByModel.set(item.car.modelIndex,candidates)}
      candidates.push(item.car);
    }
    for(const slot of this.modelPool){
      const chosen=(selectedByModel.get(slot.sourceIndex)||[])[slot.variant]||null;
      slot.car=chosen;slot.root.visible=!!chosen;
      if(chosen){
        if(slot.paintIndex!==chosen.paintIndex){
          const paint=L(NPC_PAINTS[chosen.paintIndex]);
          for(const material of slot.paintMats)if(material.color)material.color.copy(paint);
          slot.paintIndex=chosen.paintIndex;
        }
        const sx=Math.sin(chosen.yaw),sz=Math.cos(chosen.yaw);
        const length=VEH[chosen.modelIndex].trafficSize[2],axle=length*.45;
        const yf=groundY(chosen.x-sx*axle,chosen.z-sz*axle),yb=groundY(chosen.x+sx*axle,chosen.z+sz*axle);
        const pitch=Math.atan2(yf-yb,length*.9),roll=clamp(-chosen.speed*chosen.yawRate/9.81*.08,-.035,.035);
        slot.root.position.set(chosen.x,groundY(chosen.x,chosen.z),chosen.z);
        slot.root.rotation.set(pitch,chosen.yaw,roll,'YXZ');
        const steer=clamp(Math.atan2(2.7*chosen.yawRate,Math.max(chosen.speed,2)),-.5,.5);
        for(const wheel of slot.wheels)wheel.node.quaternion.setFromAxisAngle(wheel.axis,chosen.wheelAngle);
        for(const node of slot.steering)node.rotation.y=steer;
      }
    }
  }
};

// ===================== pedestrians (instanced, walk the sidewalks and cross at the crosswalks) =====================
const pedEdge=(i,j,dx,dz)=>edgeOpen(i,j,dx,dz)&&!(dz!==0&&(waterRow(Math.min(j,j+dz))));
const Peds={
  list:[],N:80,SW:8.5,
  init(){for(let k=0;k<this.N;k++)this.list.push({alive:false})},
  spawn(p,px,pz){
    for(let t=0;t<25;t++){
      const ang=Math.random()*TAU,dist=30+Math.random()*150,ni=Math.round((px+Math.cos(ang)*dist)/CELL),nj=Math.round((pz+Math.sin(ang)*dist)/CELL);
      const dirs=[[1,0],[-1,0],[0,1],[0,-1]],[hx,hz]=dirs[(Math.random()*4)|0];
      if(!pedEdge(ni,nj,-hx,-hz)||!pedEdge(ni-hx,nj-hz,hx,hz))continue;
      const side=Math.random()<.5?-1:1,back=12+Math.random()*(CELL-40);
      // position along the sidewalk line leading into node (ni,nj)
      let x=hx!==0?ni*CELL-hx*back:ni*CELL+side*this.SW,z=hx!==0?nj*CELL+side*this.SW:nj*CELL-hz*back;
      if(Math.hypot(x-px,z-pz)<20)continue;
      Object.assign(p,{alive:true,x,z,hx,hz,ni,nj,side,speed:1.1+Math.random()*.55,phase:Math.random()*35,fig:Humans.randomFig(),yaw:Math.atan2(-hx,-hz),hit:0});
      return true}
    p.alive=false;return false},
  update(dt,px,pz){
    let alive=0;for(const p of this.list)if(p.alive)alive++;
    const want=Math.min(this.N,Math.round(quality.traffic*1.05));
    for(const p of this.list){if(alive>=want)break;if(!p.alive&&this.spawn(p,px,pz))alive++}
    Humans.begin();
    for(const p of this.list){
      if(!p.alive)continue;
      if(Math.hypot(p.x-px,p.z-pz)>230){p.alive=false;continue}
      // car hit: stumble aside
      const dc=Math.hypot(p.x-Car.pos.x,p.z-Car.pos.z);
      let sp=p.speed;if(dc<3.2&&Car.speedKmh>6)sp=p.speed*2.6;
      p.x+=p.hx*sp*dt;p.z+=p.hz*sp*dt;p.phase+=Math.min(sp/WALK.spd,2.6)*WALK.fps*dt;
      // far corner of the node ahead
      const cc=p.hx!==0?p.ni*CELL+p.hx*this.SW:p.nj*CELL+p.hz*this.SW,pos=p.hx!==0?p.x:p.z,h=p.hx!==0?p.hx:p.hz;
      if((cc-pos)*h<=0){
        const opts=[];const add=(dx,dz,w)=>{if(pedEdge(p.ni,p.nj,dx,dz))opts.push([dx,dz,w])};
        add(p.hx,p.hz,.62);add(p.hz,-p.hx,.19);add(-p.hz,p.hx,.19);
        if(!opts.length)add(-p.hx,-p.hz,1);
        let s=0;for(const o of opts)s+=o[2];let r=Math.random()*s,ch=opts[0];for(const o of opts){r-=o[2];if(r<=0){ch=o;break}}
        if(!opts.length){p.alive=false;continue}
        if(ch[0]!==p.hx||ch[1]!==p.hz){ // turn: snap onto the new sidewalk line through this corner
          if(ch[0]!==0){p.z=p.nj*CELL+(p.hz!==0?p.hz:p.side)*this.SW;}else{p.x=p.ni*CELL+(p.hx!==0?p.hx:p.side)*this.SW}
        }
        p.hx=ch[0];p.hz=ch[1];p.ni+=ch[0];p.nj+=ch[1];
      }
      const ty=Math.atan2(-p.hx,-p.hz);let dy=ty-p.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));p.yaw+=dy*clamp(8*dt,0,1);
      Humans.poseWalk(p.phase,p.x,0,p.z,p.yaw,dc<3.2&&Car.speedKmh>6?.12:0,p.fig.sc,false);Humans.draw(p.fig,p.yaw,false);
    }
    Player.addFigure();Humans.end();
  }
};
