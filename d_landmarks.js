// ===================== landmarks: Home, Training Ground, Stadium, Club HQ =====================
const LM={group:new THREE.Group(),lit:[],pos:{}};scene.add(LM.group);
function stdMat(c,r=.7,m=0,extra={}){return new THREE.MeshStandardMaterial(Object.assign({color:L(c),roughness:r,metalness:m},extra))}
const woodCanvas=(()=>{const[c,g]=mkCanvas(256,256);for(let i=0;i<16;i++){g.fillStyle=i%2?'#8a5a36':'#9a6840';g.fillRect(0,i*16,256,15);g.fillStyle='#4a2f1b';g.fillRect(0,i*16+15,256,1)}
  for(let i=0;i<700;i++){g.fillStyle=`rgba(60,35,15,${Math.random()*.12})`;g.fillRect(Math.random()*256,Math.random()*256,10+Math.random()*50,1)}return c})();
const woodTex=toTex(woodCanvas);woodTex.repeat.set(1,1);
const M={
  white:stdMat('#f1eee8',.62,0,{envMapIntensity:.6}),charcoal:stdMat('#2a2d33',.5,.3),wood:new THREE.MeshStandardMaterial({map:woodTex,roughness:.6}),
  glass:new THREE.MeshStandardMaterial({color:L('#1c3a52'),roughness:.06,metalness:.85,envMapIntensity:1.6,emissive:0xffb060,emissiveIntensity:0}),
  concrete:stdMat('#a9a7a0',.85),deck:stdMat('#c8bfae',.8),lawn:stdMat('#5a9a45',.95),
  water:new THREE.MeshStandardMaterial({color:L('#2aa7c9'),roughness:.04,metalness:.1,envMapIntensity:1.6,emissive:L('#19c3e0'),emissiveIntensity:0}),
  asphalt:stdMat('#2b2d31',.9),line:stdMat('#e8e8e8',.8),gold:stdMat('#f5c431',.35,.8),blue:stdMat('#1c4fd8',.5,.2),
  glowW:new THREE.MeshBasicMaterial({color:new THREE.Color(3.2,3.1,2.8)}),glowY:new THREE.MeshBasicMaterial({color:new THREE.Color(3.5,2.5,1.4)}),
  glowB:new THREE.MeshBasicMaterial({color:new THREE.Color(.6,1.2,3.5)}),orange:stdMat('#ff6a1a',.6),
  seatsM:new THREE.MeshStandardMaterial({vertexColors:true,roughness:.75,metalness:.05,side:THREE.DoubleSide,emissive:new THREE.Color(0,0,0)}),
};
LM.lit.push(()=>{const n=Env.night;M.glass.emissiveIntensity=n*.55;M.water.emissiveIntensity=n*.9;M.glowW.color.setScalar(lerp(.35,1,n)*1);M.glowY.color.setScalar(lerp(.2,1,n));M.glowB.color.setScalar(lerp(.3,1,n));
  M.seatsM.emissive.setRGB(.22,.25,.34).multiplyScalar(n*.7);stadiumPitchMat.emissiveIntensity=n*.75});
function box(x,y,z,w,h,d,mat,{cast=true,col=true,parent=LM.group}={}){ // x,z centre, y = base
  const m=new THREE.Mesh(G_BOX,mat);m.scale.set(w,h,d);m.position.set(x,y+h/2,z);m.castShadow=cast;m.receiveShadow=true;parent.add(m);
  if(col&&h>1)World.sBoxes.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2});return m}
function cyl(x,y,z,r,h,mat,seg=16,cast=true){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,seg),mat);m.position.set(x,y+h/2,z);m.castShadow=cast;m.receiveShadow=true;LM.group.add(m);return m}
function slab(x,z,w,d,y,mat,t=.06){return box(x,y,z,w,t,d,mat,{cast:false,col:false})}
function palm(x,z,h=7){const R=rng((x*7+z*13)|0),g=new THREE.Group();
  const tr=new THREE.Mesh(G_CYL,stdMat('#6b5a45',.9));tr.scale.set(.22,h,.22);tr.position.set(x,h/2,z);tr.castShadow=true;g.add(tr);
  for(let k=0;k<10;k++){const a=k/10*TAU,p=.5+R()*.3,len=3.2;_e.set(p,a,0,'YXZ');_q.setFromEuler(_e);
    const f=new THREE.Mesh(G_BOX,stdMat(GREENS[k%GREENS.length],.7));f.scale.set(.75,.05,len);f.quaternion.copy(_q);
    f.position.set(x+Math.sin(a)*Math.cos(p)*len*.5,h-Math.sin(p)*len*.5,z+Math.cos(a)*Math.cos(p)*len*.5);f.castShadow=true;g.add(f)}
  LM.group.add(g);World.sCircles.push({x,z,r:.5})}
function lightPost(x,z,h=3.4,mat=M.glowY){box(x,0,z,.14,h,.14,M.charcoal,{col:false});const m=new THREE.Mesh(G_BOX,mat);m.scale.set(.4,.12,.4);m.position.set(x,h+.05,z);LM.group.add(m);World.sCircles.push({x,z,r:.25})}
function textPlane(text,w,h,{bg='#0b1630',fg='#f5c431',font='900 120px sans-serif',crest=false,emissive=1}={}){
  const[c,g]=mkCanvas(1024,Math.round(1024*h/w));g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);
  g.fillStyle=fg;g.font=font;g.textAlign='center';g.textBaseline='middle';g.fillText(text,crest?c.width*.58:c.width/2,c.height/2);
  if(crest)drawCrest(g,c.width*.14,c.height/2,c.height/190);
  const t=toTex(c,{repeat:false});const m=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.25,roughness:.5});
  LM.lit.push(()=>{m.emissiveIntensity=.15+Env.night*1.1*emissive});
  return new THREE.Mesh(new THREE.PlaneGeometry(w,h),m)}

// ===================== HOME (block 0,0): modern villa =====================
function buildHome(){
  const X0=10,Z0=10,X1=100,Z1=100;
  slab(55,55,90,90,.02,M.concrete,.04);
  // lawns + driveway
  box(25,0,55,26,.12,88,M.lawn,{col:false,cast:false});box(86,0,38,26,.12,56,M.lawn,{col:false,cast:false});
  slab(55,32,30,46,.06,M.deck,.04);for(let i=0;i<6;i++)slab(55,14+i*8,30,.18,.1,M.charcoal,.02);
  // perimeter wall with gate opening
  const wallH=2.5;
  box(X0+.3,0,55,.5,wallH,90,M.white);box(X1-.3,0,55,.5,wallH,90,M.white);box(55,0,Z1-.3,90,wallH,.5,M.white);
  box(26,0,Z0+.3,32,wallH,.5,M.white);box(84,0,Z0+.3,32,wallH,.5,M.white);
  for(const gx of[41,69]){box(gx,0,Z0+.3,1.1,3.4,1.1,M.charcoal);const g=new THREE.Mesh(G_BOX,M.glowY);g.scale.set(.5,.15,.5);g.position.set(gx,3.5,Z0+.3);LM.group.add(g)}
  // main house: ground floor + glass + garage
  box(55,.06,75,50,3.6,34,M.white);
  box(56,.2,57.8,34,3.2,.25,M.glass,{col:false});                // big glass front
  box(39.5,.1,57.6,14,2.8,.3,M.wood,{col:false});                // garage door
  box(70,3.66,68,42,3.4,28,M.wood);                               // upper volume, wood slat
  box(64,3.9,54.2,30,2.9,.3,M.glass,{col:false});box(86,4.5,68,.3,2.4,20,M.glass,{col:false});
  box(55,7.06,69,56,.35,40,M.charcoal,{col:false});               // roof slab overhang
  box(48,0,52,2,3.6,.5,M.charcoal,{col:false});box(48,.1,52.3,.4,3.5,.4,M.charcoal,{col:false});
  // columns holding the cantilever over the driveway
  for(const cx of[38,45]){cyl(cx,.06,52.4,.22,7,M.charcoal,12)}
  World.sCircles.push({x:38,z:52.4,r:.3},{x:45,z:52.4,r:.3});
  // pool + deck
  slab(86,84,26,26,.04,M.deck,.1);box(86,.12,84,19,.05,10,M.water,{col:false,cast:false});
  const pw=M.water;pw.userData.pool=1;
  World.sBoxes.push({x0:77,x1:95,z0:79,z1:89});
  for(const[x,z]of[[16,20],[16,60],[16,90],[40,94],[70,94],[94,22],[94,44],[60,96]])palm(x,z,6+Math.random()*3);
  for(const z of[22,38,54])lightPost(14,z);
  // garden bollards + gate sign
  const sign=textPlane('No.10',5,1.6,{bg:'#14171d',fg:'#ffd25a',font:'900 150px sans-serif'});sign.position.set(55,2.3,Z0+.62);LM.group.add(sign);
  LM.pos.home={x:55,z:28,yaw:0};
}

// ===================== TRAINING GROUND (block -2,1) =====================
function buildTraining(){
  const cx=-165,cz=165;
  slab(cx,cz,90,90,.02,M.concrete,.04);
  // pitch 70 x 45
  const pt=makePitchTexture(1400,900),pm=new THREE.MeshStandardMaterial({map:pt,roughness:.95,emissive:0xffffff,emissiveMap:pt,emissiveIntensity:0});
  LM.lit.push(()=>pm.emissiveIntensity=Env.night*.55);
  const pitch=new THREE.Mesh(new THREE.PlaneGeometry(70,45.3),pm);pitch.rotation.x=-PI/2;pitch.position.set(cx,.09,cz+4);pitch.receiveShadow=true;LM.group.add(pitch);
  box(cx,0,cz+4,76,.08,52,M.lawn,{col:false,cast:false});
  // fence around pitch
  for(let s=-1;s<=1;s+=2){box(cx,0,cz+4+s*27,76,1.3,.12,M.charcoal,{col:true,cast:false});box(cx+s*38.5,0,cz+4,.12,1.3,54,M.charcoal,{col:true,cast:false})}
  // goals
  for(const s of[-1,1]){const gx=cx+s*35.2;
    box(gx,0,cz+4-3.66,.12,2.44,.12,M.white,{col:false});box(gx,0,cz+4+3.66,.12,2.44,.12,M.white,{col:false});box(gx,2.44,cz+4,.12,.12,7.4,M.white,{col:false});
    const net=new THREE.Mesh(new THREE.BoxGeometry(2,2.3,7.2),new THREE.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,opacity:.35}));net.position.set(gx+s*1,1.2,cz+4);LM.group.add(net)}
  // training kit: cones, balls, dummies, ladders
  const cones=new THREE.InstancedMesh(new THREE.ConeGeometry(.18,.5,10),M.orange,40);const d=new THREE.Object3D();
  for(let k=0;k<40;k++){const row=(k/20)|0,i=k%20;d.position.set(cx-28+i*2.6,.25,cz-6+row*5);d.updateMatrix();cones.setMatrixAt(k,d.matrix)}LM.group.add(cones);
  for(let k=0;k<5;k++){const b=new THREE.Mesh(new THREE.SphereGeometry(.22,14,10),stdMat('#ffffff',.4));b.position.set(cx-4+k*1.3,.31,cz+12+(k%2));b.castShadow=true;LM.group.add(b)}
  for(let k=0;k<4;k++){cyl(cx+8+k*3,.1,cz+18,.35,1.7,stdMat('#f5c431',.8),12)}
  for(let k=0;k<2;k++)for(let r=0;r<8;r++)slab(cx-20+k*0,cz+14+k*2.5-r*0+0,.1,.1,.1,M.line,.02);
  for(let r=0;r<8;r++)box(cx-24+r*1.0,.1,cz+16,.06,.03,2.6,M.line,{col:false,cast:false});
  // academy building (south edge)
  box(cx,0,cz+36,70,9,12,M.white);box(cx,.5,cz+29.8,64,6.5,.3,M.glass,{col:false});box(cx,9,cz+36,74,.6,16,M.charcoal,{col:false});
  box(cx-20,0,cz+29.4,20,9,.8,M.wood,{col:false});
  const sg=textPlane('HARBOR CITY FC · TRAINING GROUND',24,2.6,{font:'900 64px sans-serif',crest:true});sg.position.set(cx+14,7.2,cz+29.7);LM.group.add(sg);
  // dugouts + stand
  box(cx,0,cz+4+29.5,16,2.2,2,M.glass,{cast:false});box(cx,2.2,cz+4+29.5,17,.2,3,M.charcoal,{col:false});
  // floodlight masts
  for(const[sx,sz]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const x=cx+sx*41,z=cz+4+sz*27;
    cyl(x,0,z,.35,20,M.charcoal,10);World.sCircles.push({x,z,r:.45});
    for(let r=0;r<2;r++)for(let c=0;c<3;c++){const h=new THREE.Mesh(G_BOX,M.glowW);h.scale.set(1.2,.9,.2);h.position.set(x+(c-1)*1.3,20.4+r*1,z);h.lookAt(cx,10,cz+4);LM.group.add(h)}}
  // car park (north strip) with bays
  slab(cx,cz-36,84,14,.05,M.asphalt,.04);for(let k=-6;k<=6;k++)slab(cx+k*6,cz-37,.15,6,.1,M.line,.02);
  // entrance gantry
  box(cx-8,0,cz-43,.6,6,.6,M.charcoal);box(cx+8,0,cz-43,.6,6,.6,M.charcoal);const bar=textPlane('TRAINING GROUND',17,2.2,{font:'900 100px sans-serif'});bar.position.set(cx,5.6,cz-43);LM.group.add(bar);
  for(const[x,z]of[[-203,118],[-128,118],[-203,205],[-128,205]])palm(x,z,7);
  LM.pos.train={x:cx,z:cz-31};
}

// ===================== STADIUM (node 2,1) =====================
const stadiumPitchMat=new THREE.MeshStandardMaterial({map:makePitchTexture(2100,1360),roughness:.95});
stadiumPitchMat.emissiveMap=stadiumPitchMat.map;stadiumPitchMat.emissive=new THREE.Color(1,1,1);stadiumPitchMat.emissiveIntensity=0;
function buildStadium(){
  const cx=STAD_CX,cz=STAD_CZ,A0=58,B0=40,N=3.2,SEG=96;
  const P=(t,d,y)=>{const c=Math.cos(t),s=Math.sin(t);return[cx+(A0+d)*Math.sign(c)*Math.pow(Math.abs(c),2/N),y,cz+(B0+d)*Math.sign(s)*Math.pow(Math.abs(s),2/N)]};
  const mb=new MB(),gl=new MB();LM.stand={P,rows:[]};
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const sq=(m,a,b,c,d,n,col)=>{const u=sub(b,a),v=sub(c,a),cr=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    if(cr[0]*n[0]+cr[1]*n[1]+cr[2]*n[2]<0)m.quad(a,d,c,b,n,[WALLUV,WALLUV,WALLUV,WALLUV],col);else m.quad(a,b,c,d,n,[WALLUV,WALLUV,WALLUV,WALLUV],col)};
  const ring=(m,d0,y0,d1,y1,colF,kind)=>{ // sweep a strip between (d0,y0) and (d1,y1) round the bowl
    for(let s=0;s<SEG;s++){const t0=s/SEG*TAU,t1=(s+1)/SEG*TAU,a=P(t0,d0,y0),b=P(t1,d0,y0),c=P(t1,d1,y1),e=P(t0,d1,y1);
      const tm=(t0+t1)/2,tx=-Math.sin(tm),tz=Math.cos(tm);let n=kind==='flat'?[0,1,0]:kind==='out'?[tz,0,-tx]:kind==='in'?[-tz,0,tx]:[0,-1,0];
      sq(m,a,b,c,e,n,colF(s,tm))}};
  const seatCol=(row,tier)=>(s,tm)=>{ // club-coloured seat bowl with fan mosaic
    const k=Math.floor(s/2),h=hash2(k,row,tier);let c=(Math.floor(s/12)+row)%2?L('#1c4fd8'):L('#f5c431');
    if(h<.12)c=L('#e8ecf5');if(h>.93)c=L('#17306f');return c.clone().multiplyScalar(.85+h*.2)};
  // lower tier (stairs)
  let d=1,y=1.4;const rise=.62,run=1.05;
  ring(mb,0,0,0,y,()=>L('#2c3a66'),'in');
  for(let r=0;r<17;r++){LM.stand.rows.push({d:d+run*.5,y,tier:0});ring(mb,d,y,d+run,y,seatCol(r,0),'flat');ring(mb,d+run,y,d+run,y+rise,()=>L('#262c3d'),'in');d+=run;y+=rise}
  // concourse + upper tier
  ring(mb,d,y,d+5,y,()=>L('#454a57'),'flat');ring(mb,d+5,y,d+5,y+2.2,()=>L('#20242f'),'in');d+=5;y+=2.2;
  for(let r=0;r<15;r++){LM.stand.rows.push({d:d+run*.5,y,tier:1});ring(mb,d,y,d+run,y,seatCol(r,1),'flat');ring(mb,d+run,y,d+run,y+rise*1.25,()=>L('#262c3d'),'in');d+=run;y+=rise*1.25}
  const dTop=d,yTop=y;
  // rear wall up to roof level + outer facade with fins
  const dOut=dTop+2,yRoof=yTop+9;
  ring(mb,dTop,yTop,dOut,yTop,()=>L('#454a57'),'flat');
  ring(mb,dOut,0,dOut,yRoof,(s)=>(s%4<2?L('#f4f5f8'):L('#dfe3ea')),'out');
  ring(mb,dOut,yRoof-4,dOut,yRoof-3,()=>new THREE.Color(.5,.5,.5),'out');
  ring(gl,dOut+.05,yRoof-3.6,dOut+.05,yRoof-2.6,(s,tm)=>new THREE.Color(.3,1,3.4),'out');   // LED ribbon
  ring(mb,dOut,0,dOut,5,()=>L('#1a2030'),'out');                    // dark podium band
  // roof canopy: inner lip -> out beyond facade
  const dIn=dTop-14,dEnd=dOut+3;
  ring(mb,dIn,yRoof+3,dEnd,yRoof,()=>L('#e9ecf2'),'flat');ring(mb,dIn,yRoof+2.4,dEnd,yRoof-.6,()=>L('#20242f'),'down');
  ring(mb,dIn,yRoof+2.4,dIn,yRoof+3,()=>L('#c8ccd6'),'in');
  ring(gl,dIn+.4,yRoof+2.3,dEnd-.5,yRoof-.7,()=>new THREE.Color(1.6,1.6,1.8),'down');
  const sm=mb.build(M.seatsM);sm.castShadow=true;sm.receiveShadow=true;LM.group.add(sm);const gm=gl.build(glowMat);LM.group.add(gm);
  // pitch + apron
  const apron=new THREE.Mesh(new THREE.PlaneGeometry(A0*2+4,B0*2+4),M.lawn);apron.rotation.x=-PI/2;apron.position.set(cx,.05,cz);apron.receiveShadow=true;LM.group.add(apron);
  const pitch=new THREE.Mesh(new THREE.PlaneGeometry(105,68),stadiumPitchMat);pitch.rotation.x=-PI/2;pitch.position.set(cx,.09,cz);pitch.receiveShadow=true;LM.group.add(pitch);
  // goals
  for(const s of[-1,1]){const gx=cx+s*52.5;box(gx,0,cz-3.66,.14,2.44,.14,M.white,{col:false});box(gx,0,cz+3.66,.14,2.44,.14,M.white,{col:false});box(gx,2.44,cz,.14,.14,7.4,M.white,{col:false})}
  // LED boards around the pitch
  const led=new THREE.MeshBasicMaterial({color:new THREE.Color(.7,1.1,3)});LM.lit.push(()=>led.color.setRGB(.5,.9,2.4).multiplyScalar(lerp(.35,1,Env.night)));
  for(const s of[-1,1]){const a=new THREE.Mesh(G_BOX,led);a.scale.set(90,.9,.12);a.position.set(cx,.6,cz+s*37.2);LM.group.add(a);const b=new THREE.Mesh(G_BOX,led);b.scale.set(.12,.9,56);b.position.set(cx+s*57,.6,cz);LM.group.add(b)}
  // collision ring round the outer facade
  const rc=[];for(let k=0;k<90;k++){const p=P(k/90*TAU,dOut+1.5,0);World.sCircles.push({x:p[0],z:p[2],r:5.6});}
  // floodlight masts at the four outer corners
  for(const[sx,sz]of[[-1,-1],[1,-1],[1,1],[-1,1]]){const x=cx+sx*86,z=cz+sz*76;
    cyl(x,0,z,.9,62,M.charcoal,12);World.sCircles.push({x,z,r:1.4});
    for(let r=0;r<3;r++)for(let c=0;c<5;c++){const h=new THREE.Mesh(G_BOX,M.glowW);h.scale.set(1.7,1.2,.3);h.position.set(x+(c-2)*1.9,62+r*1.4,z);h.lookAt(cx,10,cz);LM.group.add(h)}}
  // banners + flags in the plaza
  const crestMat=new THREE.MeshStandardMaterial({map:TX.crest,transparent:true,emissiveMap:TX.crest,emissive:0xffffff,emissiveIntensity:.2,side:THREE.DoubleSide,roughness:.6});
  LM.lit.push(()=>crestMat.emissiveIntensity=.15+Env.night*1.0);
  for(let k=0;k<10;k++){const a=k/10*TAU+.15,p=P(a,dOut+11,0),x=p[0],z=p[2];if(x<HOLE.x0+4||x>HOLE.x1-4||z<HOLE.z0+4||z>HOLE.z1-4)continue;
    cyl(x,0,z,.14,14,M.charcoal,8);const b=new THREE.Mesh(new THREE.PlaneGeometry(3.2,3.2),crestMat);b.position.set(x,10.5,z);b.rotation.y=Math.atan2(cx-x,cz-z);LM.group.add(b);World.sCircles.push({x,z,r:.3})}
  const big=new THREE.Mesh(new THREE.PlaneGeometry(26,26),crestMat);const bp=P(-PI/2,dOut+.3,0);big.position.set(bp[0],20,bp[2]);big.rotation.y=PI;LM.group.add(big);
  const bs=textPlane('HARBOR CITY FC',34,4,{font:'900 150px sans-serif'});bs.position.set(bp[0],8.5,bp[2]-.2);bs.rotation.y=PI;LM.group.add(bs);
  LM.pos.stadium={x:cx,z:HOLE.z0+9};
}

// ===================== CLUB HQ (block 2,-2) =====================
function buildHQ(){
  const cx=275,cz=-165;
  slab(cx,cz,90,90,.02,M.concrete,.04);
  const mb=new MB(),col=L('#7fa6c9');
  mb.box(cx,0,cz-6,62,9,40,L('#2a3342'),{flat:true});
  const levels=[[0,0,32,28,34],[3,-2,28,26,34],[-4,3,24,22,34],[2,0,20,18,30]];let y=9;
  const sections=[];
  for(const[ox,oz,w,d,h]of levels){mb.box(cx+ox,y,cz-8+oz,w,h,d,jitterCol(col,Math.random,.08),{uo:Math.random()});sections.push({x:cx+ox,z:cz-8+oz,w,d,top:y+h});y+=h}
  const mesh=mb.build(mainMat);mesh.castShadow=true;mesh.receiveShadow=true;LM.group.add(mesh);
  World.sBoxes.push({x0:cx-31,x1:cx+31,z0:cz-26,z1:cz+14},{x0:cx-16,x1:cx+16,z0:cz-22,z1:cz+6});
  box(cx,.1,cz+13.5,56,.4,.4,M.glass,{col:false});
  box(cx,.1,cz+13.8,58,7,.3,M.glass,{col:false,cast:false});             // lobby glazing
  box(cx,7,cz+22,40,.5,14,M.charcoal,{col:false});cyl(cx-18,0,cz+27,.35,7,M.charcoal,10);cyl(cx+18,0,cz+27,.35,7,M.charcoal,10);
  World.sCircles.push({x:cx-18,z:cz+27,r:.5},{x:cx+18,z:cz+27,r:.5});
  const sg=textPlane('HARBOR CITY FC',34,5.2,{font:'900 150px sans-serif',crest:true});sg.position.set(cx,12.5,cz+14.1);LM.group.add(sg);
  const topS=sections[sections.length-1];
  const crest=new THREE.Mesh(new THREE.PlaneGeometry(22,22),new THREE.MeshStandardMaterial({map:TX.crest,transparent:true,emissiveMap:TX.crest,emissive:0xffffff,emissiveIntensity:.5,side:THREE.DoubleSide}));
  crest.position.set(cx+topS.x-cx,topS.top-14,topS.z+topS.d/2+.2);LM.group.add(crest);
  // aviation light on top
  const beacon=new THREE.Mesh(G_ICO,new THREE.MeshBasicMaterial({color:new THREE.Color(5,.1,.1)}));beacon.scale.set(.9,.9,.9);beacon.position.set(topS.x,topS.top+6.5,topS.z);LM.group.add(beacon);
  box(topS.x,topS.top,topS.z,.5,6,.5,M.charcoal,{col:false});LM.lit.push(()=>beacon.visible=((performance.now()/700)|0)%2===0);
  // plaza: reflecting pool, palms, flags
  box(cx,0,cz+40,36,.25,6,M.water,{col:true,cast:false});
  for(let k=-4;k<=4;k++){palm(cx+k*9.5,cz+43.5,6.5+Math.random()*2);}
  for(let k=0;k<3;k++){cyl(cx-30+k*3.4,0,cz+24,.1,11,M.charcoal,8);const f=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1.5),[M.blue,M.gold,M.white][k]);f.position.set(cx-30+k*3.4+1.3,10,cz+24);LM.group.add(f)}
  LM.pos.hq={x:cx,z:cz+33};
}
function buildLandmarks(){buildHome();buildTraining();buildStadium();buildHQ()}
