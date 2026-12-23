// ===================================================================
//  NUMBER 10 — open-world footballer prototype
//  ARCHITECTURE (all in one scope, concatenated by build.js):
//   a_core      renderer, HDR post-fx, sky + day/night, env lighting, input
//   b_textures  procedural canvas textures (windows, shops, pitch, crest, ads)
//   c_world     procedural city: ground shader, streamed chunks, colliders
//   d_landmarks Home villa, Training Ground, Stadium, Club HQ
//   e_car       player car model + driving physics
//   f_traffic   signals + NPC traffic (instanced)
//   g_fx_audio  particles, skidmarks, engine/radio audio
//   h_game      cameras, HUD, minimap, objectives, main loop
// ===================================================================
'use strict';
const TAU=Math.PI*2, PI=Math.PI;
const clamp=(x,a,b)=>x<a?a:x>b?b:x;
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
const rand=(a,b)=>a+Math.random()*(b-a);
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash2(i,j,s=0){let h=(Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(s,982451653))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296}
const L=(hex)=>new THREE.Color(hex).convertSRGBToLinear();   // sRGB hex -> linear colour
const GAME={name:'NUMBER 10',city:'Harbor City',club:'Harbor City FC'};

// ---------- world constants ----------
const CELL=110, RW=14, SW=3, HALF=RW/2+SW;      // road pitch, road width, sidewalk, block inset
const STAD={i:2,j:1};                            // stadium node (removes 4 blocks + inner roads)
const STAD_CX=STAD.i*CELL, STAD_CZ=STAD.j*CELL;
const HOLE={x0:STAD_CX-CELL+HALF,x1:STAD_CX+CELL-HALF,z0:STAD_CZ-CELL+HALF,z1:STAD_CZ+CELL-HALF};
const DOWNTOWN={i:4,j:-3};
// ---- Miami layer: bay + causeway bridges (north of downtown) + beach island + ocean
const BAY={z0:-650,z1:-450,H:8,ramp:.3,half:7.6,sea:-1.6,sandZ:-887,shoreZ:-962};
const waterRow=j=>j===-5||j===-6;
const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function bridgeY(z){const t=(BAY.z1-z)/(BAY.z1-BAY.z0);if(t<=0||t>=1)return 0;return BAY.H*sstep(0,BAY.ramp,t)*sstep(0,BAY.ramp,1-t)}
function onBridge(x,z){if(z>BAY.z1||z<BAY.z0)return false;const i=Math.round(x/CELL);return !(i&1)&&Math.abs(x-i*CELL)<BAY.half+1.5}
function groundY(x,z){return onBridge(x,z)?bridgeY(z):0}

// ---------- renderer ----------
const canvas=document.getElementById('gl');
const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});
renderer.outputEncoding=THREE.LinearEncoding;
renderer.toneMapping=THREE.NoToneMapping;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(62,1,0.25,1300);
scene.add(camera);

// ---------- quality presets ----------
const QUALITY={
  low:   {pr:0.75,shadow:1024,msaa:0,bloom:false,traffic:22,radius:3,name:'LOW'},
  medium:{pr:1.0, shadow:2048,msaa:0,bloom:true, traffic:40,radius:4,name:'MEDIUM'},
  high:  {pr:1.25,shadow:2048,msaa:4,bloom:true, traffic:58,radius:5,name:'HIGH'},
  ultra: {pr:1.5, shadow:4096,msaa:4,bloom:true, traffic:72,radius:5,name:'ULTRA'}
};
let quality=QUALITY.high, qualityKey='high';

// ---------- post-processing ----------
const GradeShader={
  uniforms:{tDiffuse:{value:null},uTime:{value:0},uSpeed:{value:0},uExposure:{value:1},uNight:{value:0},uShake:{value:0}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`
  uniform sampler2D tDiffuse;uniform float uTime,uSpeed,uExposure,uNight,uShake;varying vec2 vUv;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0.,1.);}
  void main(){
    vec2 c=vUv-0.5;float r=length(c);
    vec2 uv=vUv;
    // radial speed blur + chromatic aberration
    vec3 col=vec3(0.);float wsum=0.;
    float bl=uSpeed*0.045*smoothstep(0.08,0.7,r);
    for(int i=0;i<7;i++){
      float f=float(i)/6.;
      vec2 o=c*(-bl*f);
      float ca=uSpeed*0.004*r+0.0006;
      vec3 s;
      s.r=texture2D(tDiffuse,uv+o*1.0+c*ca).r;
      s.g=texture2D(tDiffuse,uv+o).g;
      s.b=texture2D(tDiffuse,uv+o-c*ca).b;
      float w=1.-f*0.5;col+=s*w;wsum+=w;
    }
    col/=wsum;
    col*=uExposure;
    // subtle colour grade: teal shadows, warm highlights
    float lum=dot(col,vec3(.2126,.7152,.0722));
    col=mix(col,col*vec3(0.92,1.0,1.08),(1.-smoothstep(0.,.25,lum))*.6);
    col=mix(col,col*vec3(1.06,1.0,0.92),smoothstep(.4,1.5,lum)*.5);
    col=aces(col);
    float g=dot(col,vec3(.299,.587,.114));
    col=mix(vec3(g),col,.96);                       // saturation
    col=col*col*(3.-2.*col)*0.35+col*0.65;           // contrast curve
    col*=1.-smoothstep(.35,.95,r)*(.5+.25*uSpeed);   // vignette
    col=pow(col,vec3(1./2.2));                       // sRGB-ish
    gl_FragColor=vec4(col,1.);
  }`
};
let composer,bloomPass,gradePass,renderPass;
function buildComposer(){
  const w=innerWidth,h=innerHeight,pr=Math.min(devicePixelRatio||1,quality.pr);
  renderer.setPixelRatio(pr);renderer.setSize(w,h,false);
  const hf=!!(renderer.extensions.get('EXT_color_buffer_float')||renderer.extensions.get('EXT_color_buffer_half_float'));
  const opts={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat,type:hf?THREE.HalfFloatType:THREE.UnsignedByteType};
  let rt;
  if(hf&&quality.msaa&&renderer.capabilities.isWebGL2){rt=new THREE.WebGLMultisampleRenderTarget(w*pr,h*pr,opts);rt.samples=quality.msaa;}
  else rt=new THREE.WebGLRenderTarget(w*pr,h*pr,opts);
  if(composer){composer.renderTarget1.dispose();composer.renderTarget2.dispose();}
  composer=new THREE.EffectComposer(renderer,rt);
  composer.setPixelRatio(pr);composer.setSize(w,h);
  renderPass=new THREE.RenderPass(scene,camera);composer.addPass(renderPass);
  bloomPass=new THREE.UnrealBloomPass(new THREE.Vector2(w,h),0.3,0.5,1.0);
  bloomPass.enabled=quality.bloom;composer.addPass(bloomPass);
  gradePass=new THREE.ShaderPass(GradeShader);composer.addPass(gradePass);
  camera.aspect=w/h;camera.updateProjectionMatrix();
}
function setQuality(k){
  qualityKey=k;quality=QUALITY[k];buildComposer();
  sun.shadow.mapSize.set(quality.shadow,quality.shadow);
  if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
}
addEventListener('resize',()=>{if(composer)buildComposer()});

// ---------- lights ----------
const hemi=new THREE.HemisphereLight(0xbcd4ff,0x332a22,0.25);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,3);
sun.castShadow=true;
sun.shadow.mapSize.set(quality.shadow,quality.shadow);
const SH=95;Object.assign(sun.shadow.camera,{left:-SH,right:SH,top:SH,bottom:-SH,near:10,far:520});
sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.06;
scene.add(sun,sun.target);
const moon=new THREE.DirectionalLight(0x7f9cff,0.0);scene.add(moon,moon.target);

// ---------- sky ----------
const skyUniforms={uSun:{value:new THREE.Vector3(0,1,0)},uTime:{value:0},uNight:{value:0},uTop:{value:new THREE.Color()},uHor:{value:new THREE.Color()},uSunCol:{value:new THREE.Color()},uCloud:{value:0.55}};
const skyMat=new THREE.ShaderMaterial({uniforms:skyUniforms,side:THREE.BackSide,depthWrite:false,fog:false,
vertexShader:`varying vec3 vDir;void main(){vDir=position;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_Position.z=gl_Position.w*0.9999;}`,
fragmentShader:`
varying vec3 vDir;uniform vec3 uSun,uTop,uHor,uSunCol;uniform float uTime,uNight,uCloud;
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453),b=fract(sin(dot(i+vec2(1,0),vec2(127.1,311.7)))*43758.5453),
 c=fract(sin(dot(i+vec2(0,1),vec2(127.1,311.7)))*43758.5453),d=fract(sin(dot(i+vec2(1,1),vec2(127.1,311.7)))*43758.5453);
 return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+17.1;a*=.5;}return s;}
void main(){
 vec3 d=normalize(vDir);float y=d.y;
 vec3 col=mix(uHor,uTop,pow(clamp(y,0.,1.),.45));
 col=mix(col,uHor*.55,(1.-smoothstep(-.25,0.,y)));
 float sd=max(dot(d,uSun),0.);
 // warm horizon glow towards the sun
 col+=uSunCol*pow(sd,6.)*.28*(1.-clamp(y,0.,1.)*.6);
 col+=uSunCol*(pow(sd,900.)*9.+pow(sd,60.)*.6+pow(sd,3.)*.10);
 // moon + stars
 float md=dot(d,-uSun);
 col+=vec3(.85,.92,1.)*smoothstep(.99955,.99975,md)*uNight*3.;
 col+=vec3(.5,.6,1.)*pow(max(md,0.),40.)*.06*uNight;
 float st=step(.9972,h31(floor(d*260.)))*(.4+.6*h31(floor(d*260.)+7.));
 col+=vec3(st)*uNight*smoothstep(.02,.25,y)*1.4;
 // clouds
 if(y>0.){
  vec2 p=d.xz/(y+.12)*1.3+vec2(uTime*.006,uTime*.002);
  float c=fbm(p*1.6);c=smoothstep(.5-uCloud*.18,.85,c);
  float lit=.55+.45*clamp(dot(normalize(vec3(d.x,.5,d.z)),uSun),0.,1.);
  vec3 cc=mix(uHor*.8+.1,vec3(1.)*(.55+.5*lit),clamp(1.-uNight,0.,1.))*(1.+uSunCol*.35*pow(sd,4.));
  cc=mix(cc,uHor*.6,uNight*.7);
  col=mix(col,cc,c*smoothstep(0.,.25,y)*.9);
 }
 gl_FragColor=linearToOutputTexel(vec4(col,1.));
}`});
const skyMesh=new THREE.Mesh(new THREE.SphereGeometry(900,32,20),skyMat);
skyMesh.frustumCulled=false;skyMesh.renderOrder=-10;scene.add(skyMesh);
const envScene=new THREE.Scene();envScene.add(new THREE.Mesh(skyMesh.geometry,skyMat));
const pmrem=new THREE.PMREMGenerator(renderer);let envRT=null;

// ---------- time of day ----------
const PAL=[ // sun-height keyed palettes (sRGB hex)
 {s:-0.30,top:0x03060f,hor:0x0a1226,sun:0x8899ff,fog:0x0a1226},
 {s:-0.08,top:0x0b1233,hor:0x1d2a58,sun:0xff9a60,fog:0x1b2650},
 {s:0.00, top:0x25346f,hor:0xff7a45,sun:0xff8a40,fog:0xd77b57},
 {s:0.12, top:0x3a64b8,hor:0xffb878,sun:0xffb070,fog:0xe0aa86},
 {s:0.35, top:0x2f74d6,hor:0xa9d0f2,sun:0xfff0d0,fog:0xaccbe8},
 {s:1.00, top:0x2468cc,hor:0xb4d6f4,sun:0xfff6e4,fog:0xb4d2ec}];
const Env={time:17.3,speed:1/90,s:0.2,night:0,lastEnv:-9,fogCol:new THREE.Color(),
  update(dt,force){
    if(!Env.paused)Env.time=(Env.time+dt*Env.speed*1)%24;
    const t=Env.time,ang=(t-6)/12*PI,sd=new THREE.Vector3(Math.cos(ang),Math.sin(ang),0.28).normalize();
    const s=sd.y;Env.s=s;
    let a=PAL[0],b=PAL[PAL.length-1];
    for(let i=0;i<PAL.length-1;i++)if(s>=PAL[i].s&&s<=PAL[i+1].s){a=PAL[i];b=PAL[i+1];break}
    const k=clamp((s-a.s)/(b.s-a.s),0,1);
    const mix=(x,y)=>L(x).lerp(L(y),k);
    skyUniforms.uTop.value.copy(mix(a.top,b.top));skyUniforms.uHor.value.copy(mix(a.hor,b.hor));
    skyUniforms.uSunCol.value.copy(mix(a.sun,b.sun));Env.fogCol.copy(mix(a.fog,b.fog));
    Env.night=smooth(0.10,-0.06,s);skyUniforms.uNight.value=Env.night;
    skyUniforms.uSun.value.copy(sd);skyUniforms.uTime.value+=dt;
    sun.color.copy(skyUniforms.uSunCol.value);
    sun.intensity=smooth(-0.04,0.14,s)*2.8;
    moon.intensity=smooth(0.05,-0.12,s)*0.55;moon.color.setRGB(.5,.62,1);
    this.sunDir=sd;
    hemi.intensity=lerp(0.06,0.4,1-Env.night);
    hemi.color.copy(skyUniforms.uTop.value).lerp(new THREE.Color(1,1,1),.45);hemi.groundColor.copy(L(0x2a241e));
    scene.fog.color.copy(Env.fogCol);
    gradePass&&(gradePass.uniforms.uExposure.value=lerp(.86,1.3,Env.night));
    if(force||Math.abs(t-Env.lastEnv)>0.04||Math.abs(t-Env.lastEnv)>23){
      Env.lastEnv=t;const old=envRT;envRT=pmrem.fromScene(envScene,0,1,1500);scene.environment=envRT.texture;
      if(old)old.dispose();
    }
  }};
scene.fog=new THREE.Fog(0xaaccee,40,560);
function updateLightRig(target){ // keep shadow frustum on the player, texel-snapped
  const sd=Env.sunDir,moonUp=Env.s<-0.02,dir=moonUp?sd.clone().negate():sd;
  const tx=Math.round(target.x/0.5)*0.5,tz=Math.round(target.z/0.5)*0.5;
  sun.target.position.set(tx,0,tz);sun.position.set(tx+dir.x*260,Math.max(dir.y,0.05)*260+(moonUp?200:0),tz+dir.z*260);
  if(moonUp){sun.color.copy(moon.color);sun.intensity=moon.intensity*1.6;moon.intensity=0}
  moon.position.set(tx-dir.x*200,150,tz-dir.z*200);moon.target.position.set(tx,0,tz);
  skyMesh.position.copy(camera.position);
}

// ---------- input ----------
const Input={keys:new Set(),pressed:new Set(),axisX:0,throttle:0,brake:0,hand:false,gp:null,mouseDX:0,mouseDY:0,drag:false,
  down(c){return this.keys.has(c)},
  poll(){
    const k=this.keys;let steer=(k.has('KeyA')||k.has('ArrowLeft')?1:0)-(k.has('KeyD')||k.has('ArrowRight')?1:0);
    let th=(k.has('KeyW')||k.has('ArrowUp')?1:0),br=(k.has('KeyS')||k.has('ArrowDown')?1:0),hand=k.has('Space');
    let gp=null;if(!this.gpBlocked){try{gp=(navigator.getGamepads&&navigator.getGamepads()||[])[0]||null}catch(e){this.gpBlocked=true}}this.gp=gp;
    if(gp){
      const ax=gp.axes[0]||0;if(Math.abs(ax)>0.1)steer=-ax;
      const rt=gp.buttons[7]?gp.buttons[7].value:0,lt=gp.buttons[6]?gp.buttons[6].value:0;
      if(rt>0.05)th=Math.max(th,rt);if(lt>0.05)br=Math.max(br,lt);
      if(gp.buttons[0]&&gp.buttons[0].pressed)hand=true;
      const bp=(i,code)=>{if(gp.buttons[i]&&gp.buttons[i].pressed){if(!this['_g'+i]){this.pressed.add(code);this['_g'+i]=1}}else this['_g'+i]=0};
      bp(3,'KeyV');bp(2,'KeyL');bp(1,'KeyH');bp(5,'KeyR');bp(4,'KeyC');
    }
    this.steerRaw=steer;this.throttle=th;this.brake=br;this.hand=hand;
  },
  endFrame(){this.pressed.clear();this.mouseDX=0;this.mouseDY=0}};
addEventListener('keydown',e=>{if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();if(!e.repeat)Input.pressed.add(e.code);Input.keys.add(e.code)});
addEventListener('keyup',e=>Input.keys.delete(e.code));
addEventListener('blur',()=>Input.keys.clear());
canvas.addEventListener('pointerdown',e=>{Input.drag=true;try{canvas.setPointerCapture(e.pointerId)}catch(_){}});
canvas.addEventListener('pointerup',()=>Input.drag=false);
canvas.addEventListener('pointermove',e=>{if(Input.drag){Input.mouseDX+=e.movementX;Input.mouseDY+=e.movementY}});
