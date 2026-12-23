// ===================== particles, skid marks =====================
const FX={
  N:800,k:0,
  init(){
    const N=this.N;this.pos=new Float32Array(N*3);this.col=new Float32Array(N*4);this.size=new Float32Array(N);
    this.vel=new Float32Array(N*3);this.life=new Float32Array(N);this.max=new Float32Array(N).fill(1);this.s0=new Float32Array(N);this.s1=new Float32Array(N);this.a0=new Float32Array(N);this.grav=new Float32Array(N);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.pos,3));g.setAttribute('color',new THREE.BufferAttribute(this.col,4));g.setAttribute('size',new THREE.BufferAttribute(this.size,1));
    this.mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uScale:{value:600}},
      vertexShader:`attribute float size;attribute vec4 color;varying vec4 vC;uniform float uScale;void main(){vC=color;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=size*uScale/-mv.z;gl_Position=projectionMatrix*mv;}`,
      fragmentShader:`varying vec4 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=(1.-smoothstep(.2,1.,r))*vC.a;if(a<.01)discard;gl_FragColor=vec4(vC.rgb,a);}`});
    this.pts=new THREE.Points(g,this.mat);this.pts.frustumCulled=false;scene.add(this.pts);this.geo=g;
    // skid marks
    const M=3000;this.skN=M;this.skI=0;this.skPos=new Float32Array(M*12);const idx=new Uint32Array(M*6);
    for(let q=0;q<M;q++){const b=q*4;idx.set([b,b+1,b+2,b,b+2,b+3],q*6)}
    const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(this.skPos,3));sg.setIndex(new THREE.BufferAttribute(idx,1));
    const sm=new THREE.Mesh(sg,new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.5,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));
    sm.frustumCulled=false;scene.add(sm);this.skGeo=sg;this.prev=[null,null,null,null];
  },
  emit(x,y,z,vx,vy,vz,life,s0,s1,r,g,b,a,grav=0){
    const i=this.k=(this.k+1)%this.N;this.pos.set([x,y,z],i*3);this.vel.set([vx,vy,vz],i*3);this.life[i]=this.max[i]=life;this.s0[i]=s0;this.s1[i]=s1;this.col.set([r,g,b,a],i*4);this.a0[i]=a;this.grav[i]=grav},
  update(dt){
    this.mat.uniforms.uScale.value=innerHeight*Math.min(devicePixelRatio||1,quality.pr)*.5/Math.tan(camera.fov*PI/360);
    for(let i=0;i<this.N;i++){
      if(this.life[i]<=0){this.size[i]=0;continue}
      this.life[i]-=dt;const t=1-this.life[i]/this.max[i];
      this.pos[i*3]+=this.vel[i*3]*dt;this.pos[i*3+1]+=this.vel[i*3+1]*dt;this.pos[i*3+2]+=this.vel[i*3+2]*dt;
      this.vel[i*3+1]-=this.grav[i]*dt;this.vel[i*3]*=1-1.2*dt;this.vel[i*3+2]*=1-1.2*dt;
      if(this.pos[i*3+1]<.05){this.pos[i*3+1]=.05;this.vel[i*3+1]*=-.3}
      this.size[i]=lerp(this.s0[i],this.s1[i],t);this.col[i*4+3]=this.a0[i]*(1-t)*(t<.1?t*10:1);
    }
    this.geo.attributes.position.needsUpdate=this.geo.attributes.size.needsUpdate=this.geo.attributes.color.needsUpdate=true;
  },
  skid(car,dt){
    const fx=-Math.sin(car.yaw),fz=-Math.cos(car.yaw),rx=Math.cos(car.yaw),rz=-Math.sin(car.yaw);
    const W=[[-.88,-1.42],[.88,-1.42],[-.88,1.38],[.88,1.38]];
    const rear=car.burnout||Input.hand?[2,3]:car.slip>2.4?[0,1,2,3]:[0,1];
    const inten=clamp(car.slip/6+.3,0,1);
    for(let w=0;w<4;w++){
      if(!car.skidding||!rear.includes(w)||car.speedKmh<5){this.prev[w]=null;continue}
      const x=car.pos.x+rx*W[w][0]+fx*-W[w][1],z=car.pos.z+rz*W[w][0]+fz*-W[w][1];
      const pv=this.prev[w];
      if(pv){
        const dx=x-pv.x,dz=z-pv.z,l=Math.hypot(dx,dz);
        if(l>.25&&l<4){const nx=-dz/l*.11,nz=dx/l*.11,q=(this.skI=(this.skI+1)%this.skN)*12,P=this.skPos;
          P.set([pv.x-nx,.03+car.y,pv.z-nz, pv.x+nx,.03+car.y,pv.z+nz, x+nx,.03+car.y,z+nz, x-nx,.03+car.y,z-nz],q);this.skGeo.attributes.position.needsUpdate=true;this.prev[w]={x,z}}
      }else this.prev[w]={x,z};
      // smoke
      if(Math.random()<inten*.9)this.emit(x,.2,z,(Math.random()-.5)*1.5-car.vel.x*.1,.8+Math.random(),(Math.random()-.5)*1.5-car.vel.z*.1,1.4+Math.random(),.5,2.6,.82,.82,.84,.28*inten+.08);
    }
  },
  sparks(x,z,n=14){for(let k=0;k<n;k++)this.emit(x,.5+Math.random()*.5,z,(Math.random()-.5)*10,Math.random()*4+1,(Math.random()-.5)*10,.35+Math.random()*.4,.12,.05,5,3,1.2,1,20)},
  exhaust(car,dt){if(car.throttleOn&&Math.random()<.08*(car.rpm/7500)){const fx=-Math.sin(car.yaw),fz=-Math.cos(car.yaw);this.emit(car.pos.x-fx*2.3,.35,car.pos.z-fz*2.3,-fx*1,.3,-fz*1,.7,.15,.7,.6,.6,.65,.12)}}
};

// ===================== audio =====================
const Audio={ready:false,radio:true,
  init(){
    if(this.ready)return;const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    const c=this.ctx=new AC();this.master=c.createGain();this.master.gain.value=.85;
    const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=5;this.master.connect(comp);comp.connect(c.destination);
    const nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.noiseBuf=nb;
    const noise=(type,freq,q)=>{const s=c.createBufferSource();s.buffer=nb;s.loop=true;const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q||1;const g=c.createGain();g.gain.value=0;s.connect(f);f.connect(g);g.connect(this.master);s.start();return{s,f,g}};
    // engine
    this.eg=c.createGain();this.eg.gain.value=0;this.ef=c.createBiquadFilter();this.ef.type='lowpass';this.ef.frequency.value=900;this.ef.Q.value=2.5;
    this.osc=[['sawtooth',1,.5],['sawtooth',2.003,.28],['square',.5,.35],['triangle',3,.12]].map(([t,m,v])=>{const o=c.createOscillator();o.type=t;const g=c.createGain();g.gain.value=v;o.connect(g);g.connect(this.ef);o.start();return{o,m}});
    this.ef.connect(this.eg);this.eg.connect(this.master);
    this.lfo=c.createOscillator();this.lfo.frequency.value=23;const lg=c.createGain();lg.gain.value=6;this.lfo.connect(lg);this.osc.forEach(o=>lg.connect(o.o.detune));this.lfo.start();
    this.intake=noise('bandpass',1200,.7);this.tire=noise('bandpass',1700,3);this.wind=noise('lowpass',600,.5);this.rumble=noise('lowpass',110,.7);this.city=noise('lowpass',350,.4);
    this.ready=true;this.startMusic();
  },
  update(car,dt,cockpit){
    if(!this.ready)return;const c=this.ctx,t=c.currentTime,rpm=car.rpm,th=car.driven?Input.throttle:0;
    const f=rpm/60*2;this.osc.forEach(o=>o.o.frequency.setTargetAtTime(f*o.m,t,.03));
    this.ef.frequency.setTargetAtTime(380+rpm*.55+th*1700,t,.05);
    const load=.1+.22*th+.07*clamp(rpm/7500,0,1);
    this.eg.gain.setTargetAtTime(load*(cockpit?.9:1.15),t,.05);
    this.intake.g.gain.setTargetAtTime(th*.05*clamp(rpm/5000,0,1),t,.08);this.intake.f.frequency.setTargetAtTime(700+rpm*.35,t,.1);
    const sk=car.skidding?clamp(car.slip/5+.25,0,1):0;this.tire.g.gain.setTargetAtTime(sk*.16,t,.04);this.tire.f.frequency.setTargetAtTime(1400+car.slip*120,t,.06);
    const sp=car.speedKmh;this.wind.g.gain.setTargetAtTime(clamp(sp/200,0,1)*.2*(cockpit?.7:1),t,.1);this.wind.f.frequency.setTargetAtTime(400+sp*6,t,.2);
    this.rumble.g.gain.setTargetAtTime(clamp(sp/120,0,1)*.15,t,.1);
    this.city.g.gain.setTargetAtTime(.035*(1-clamp(sp/150,0,1)*.5),t,.5);
    if(car.lastImpact>0){this.impact(car.lastImpact);car.lastImpact=0}
    if(car.hornOn&&!this.hornNode)this.hornNode=this.tone(true);if(!car.hornOn&&this.hornNode){this.hornNode.stop();this.hornNode=null}
    this.musicGain&&this.musicGain.gain.setTargetAtTime(this.radio?(cockpit?.34:.2):0,t,.2);
    this.musicFilter&&this.musicFilter.frequency.setTargetAtTime(cockpit?6000:1800,t,.2);
  },
  tone(loop){const c=this.ctx,g=c.createGain();g.gain.value=.12;const a=c.createOscillator(),b=c.createOscillator();a.type=b.type='square';a.frequency.value=392;b.frequency.value=494;
    const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=2400;a.connect(f);b.connect(f);f.connect(g);g.connect(this.master);a.start();b.start();return{stop:()=>{g.gain.setTargetAtTime(0,c.currentTime,.02);a.stop(c.currentTime+.1);b.stop(c.currentTime+.1)}}},
  honk(dist,npc){if(!this.ready)return;const n=this.tone();const g=clamp(1-dist/120,.05,.5);setTimeout(()=>n.stop(),250+Math.random()*200)},
  impact(s){const c=this.ctx,t=c.currentTime,g=c.createGain(),f=c.createBiquadFilter(),src=c.createBufferSource();src.buffer=this.noiseBuf;f.type='lowpass';f.frequency.value=700+s*80;
    g.gain.setValueAtTime(clamp(s/20,.1,.9),t);g.gain.exponentialRampToValueAtTime(.001,t+.5);src.connect(f);f.connect(g);g.connect(this.master);src.start(t,Math.random(),.5);
    const o=c.createOscillator(),og=c.createGain();o.frequency.setValueAtTime(110,t);o.frequency.exponentialRampToValueAtTime(40,t+.3);og.gain.setValueAtTime(clamp(s/14,.1,1),t);og.gain.exponentialRampToValueAtTime(.001,t+.35);o.connect(og);og.connect(this.master);o.start(t);o.stop(t+.4)},
  // ---- generative afrobeats radio ("Harbor FM")
  startMusic(){
    const c=this.ctx;this.musicGain=c.createGain();this.musicGain.gain.value=.2;this.musicFilter=c.createBiquadFilter();this.musicFilter.type='lowpass';this.musicFilter.frequency.value=1800;
    this.musicFilter.connect(this.musicGain);this.musicGain.connect(this.master);
    const bpm=102,step=60/bpm/4;let next=c.currentTime+.2,n=0;
    const hz=m=>440*Math.pow(2,(m-69)/12);
    const prog=[[57,60,64],[53,57,60],[48,52,55],[55,59,62]],bass=[45,41,36,43];
    const env=(g,t,a,d,v)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0008,t+a+d)};
    const kick=t=>{const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(42,t+.12);env(g,t,.003,.28,.9);o.connect(g);g.connect(this.musicFilter);o.start(t);o.stop(t+.35)};
    const nz=(t,hp,d,v,type='highpass')=>{const s=c.createBufferSource();s.buffer=this.noiseBuf;const f=c.createBiquadFilter();f.type=type;f.frequency.value=hp;const g=c.createGain();env(g,t,.002,d,v);s.connect(f);f.connect(g);g.connect(this.musicFilter);s.start(t,Math.random(),d+.05)};
    const note=(t,m,d,v,type,cut)=>{const o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type=type;o.frequency.value=hz(m);f.type='lowpass';f.frequency.value=cut;env(g,t,.008,d,v);o.connect(f);f.connect(g);g.connect(this.musicFilter);o.start(t);o.stop(t+d+.1)};
    const tick=()=>{
      while(next<c.currentTime+.3){
        const s=n%16,bar=(n/16|0)%4;
        if([0,6,10].includes(s))kick(next);
        if(s===4||s===12)nz(next,1800,.13,.5,'bandpass');
        if(s===7||s===15)nz(next,2500,.08,.18,'bandpass');
        if(s%2===0)nz(next,7000,.04,s%4===2?.2:.1);else if(Math.random()<.4)nz(next,8000,.03,.06);
        const bl=[0,3,6,10,12,14];if(bl.includes(s))note(next,bass[bar]+(s===14?7:0),.22,.5,'sine',400);
        if([2,5,8,11,14].includes(s)&&(bar!==3||s!==14))prog[bar].forEach(m=>note(next,m+12,.18,.075,'sawtooth',1500+Math.sin(n*.05)*600));
        if(s===0&&bar%2===0)note(next,prog[bar][2]+24,.9,.05,'triangle',3000);
        next+=step;n++;}
    };
    this._mt=setInterval(tick,60);
  },
  toggleRadio(){this.radio=!this.radio;return this.radio}
};
