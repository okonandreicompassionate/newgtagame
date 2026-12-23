// ===================== world: chunk generator + streaming =====================
const SPECIAL={home:{i:0,j:0},train:{i:-2,j:1},hq:{i:2,j:-2}};
const isStadiumBlock=(i,j)=>(i===1||i===2)&&(j===0||j===1);
const isSpecialBlock=(i,j)=>Object.values(SPECIAL).some(s=>s.i===i&&s.j===j)||isStadiumBlock(i,j);
const nodeExists=(i,j)=>!(i===STAD.i&&j===STAD.j)&&j>-9&&!(j===-5&&(i&1));
const edgeExistsX=(i,j)=>!((i===STAD.i&&j===STAD.j)||(i+1===STAD.i&&j===STAD.j))&&j!==-5&&j>-9;
const edgeExistsZ=(i,j)=>!((i===STAD.i&&j===STAD.j)||(i===STAD.i&&j+1===STAD.j))&&j>-9&&!(waterRow(j)&&(i&1));
function zoneOf(i,j){const d=Math.hypot(i-DOWNTOWN.i,j-DOWNTOWN.j);return d<1.9?'core':d<3.7?'mid':'sub'}

// signals: 0=green 1=amber 2=red. group 0/1 alternate; neighbouring nodes are phase-flipped
function sigPhase(g,t){const c=t%24;return g===0?(c<9?0:c<11?1:2):((c>=12&&c<21)?0:(c>=21&&c<23)?1:2)}
function signalFor(axisIsZ,i,j,t){return sigPhase((axisIsZ?1:0)^((i+j)&1),t)}

const GREENS=['#3a5a2c','#446334','#2f4a26','#52703a','#2b4a2e','#5d7640'];
const GLASS=['#8aa4b8','#7a94a9','#9fb2bd','#6b8296','#aebdc4','#566c80','#8fa9b0','#b8aea0','#44505e'];
const BRICK=['#b5846c','#cdbfa4','#a8685a','#d6cdbd','#929ea8','#b89a6e','#9aa88a','#d9cfc0'];
const HWALL=['#e4dccb','#d8c7ab','#c9d3d8','#e0c8bf','#d5d5d3','#c2d0bc','#e6dfd0'];
const HROOF=['#7a3b2e','#4a4f5a','#8b5a3c','#3d4b3a','#5b3a35'];
const PASTEL=['#e9aebd','#a9d6cd','#ecc99a','#b9c9e2','#e8dd9f','#e3b896','#cbbbe3','#f0f0ec','#92cdbf'];
const NEONS=[new THREE.Color(3,.35,1.6),new THREE.Color(.3,2.4,2.9),new THREE.Color(2.9,1.6,.2),new THREE.Color(.4,3,1.2)];
const BOATC=['#f4f6f8','#ffffff','#e9eef2','#1d2c4a','#f4f6f8'];
const GREY=L('#8a8f98'),DARK=L('#2b2f36'),CONC=L('#b9b6ae');

function addTree(ch,x,z,R,palm){
  const mb=ch.mb;
  if(palm){
    const ht=6+R()*3.5;mb.geo(G_CYL,mat4(x,ht/2,z,.2,ht,.2),L('#6b5a45'));
    const top=ht;
    for(let k=0;k<9;k++){
      const a=k/9*TAU+R()*.3,pitch=.45+R()*.25,len=3.1,cx=x+Math.sin(a)*Math.cos(pitch)*len*.5,cz=z+Math.cos(a)*Math.cos(pitch)*len*.5,cy=top-Math.sin(pitch)*len*.5;
      _e.set(pitch,a,0,'YXZ');_q.setFromEuler(_e);
      mb.geo(G_BOX,_m4.compose(_p.set(cx,cy,cz),_q,_s.set(.7,.05,len)).clone(),jitterCol(L(GREENS[(R()*GREENS.length)|0]),R,.1));
    }
    mb.geo(G_ICO,mat4(x,top,z,.35,.3,.35),L('#6b5a45'));
  }else{
    const s=.85+R()*.55,base=jitterCol(L(GREENS[(R()*GREENS.length)|0]),R,.1);
    mb.geo(G_CYL,mat4(x,1.5*s,z,.22*s,3*s,.22*s),L('#4a3a2c'));
    mb.geo(G_CYL,mat4(x+.3*s,3.4*s,z,.09*s,1.8*s,.09*s,0,0,-.6),L('#4a3a2c'));mb.geo(G_CYL,mat4(x-.3*s,3.5*s,z+.1*s,.09*s,1.6*s,.09*s,0,0,.6),L('#4a3a2c'));
    for(let k=0;k<7;k++){const a2=R()*TAU,rr=(k?1.3:0)*s*R(),h=(3.9+R()*2.6)*s,sz=(1.35+R()*.8)*s;
      const f=.62+.5*(h/(6.5*s)),cc=new THREE.Color(base.r*f,base.g*f,base.b*f);
      mb.geo(G_ICO,mat4(x+Math.cos(a2)*rr,h,z+Math.sin(a2)*rr,sz,sz*.82,sz),cc)}
  }
  ch.circles.push({x,z,r:.45});
}

function addLamp(ch,x,z,axisX,side){ // axisX: road runs along x; side +-1 lateral
  const mb=ch.mb,gl=ch.glow;
  mb.box(x,0,z,.2,8.5,.2,DARK,{flat:true});
  const LAMP=new THREE.Color(3.8,2.8,1.7);
  if(axisX){ // pole offset in z
    mb.box(x,8.25,z-side*1.65,.12,.12,3.3,DARK,{flat:true});
    gl.box(x,8.1,z-side*3.1,.45,.12,1.1,LAMP,{flat:true,top:false});
    mb.box(x,8.22,z-side*3.1,.55,.1,1.25,DARK,{flat:true});
  }else{
    mb.box(x-side*1.65,8.25,z,3.3,.12,.12,DARK,{flat:true});
    gl.box(x-side*3.1,8.1,z,1.1,.12,.45,LAMP,{flat:true,top:false});
    mb.box(x-side*3.1,8.22,z,1.25,.1,.55,DARK,{flat:true});
  }
  ch.circles.push({x,z,r:.3});
}

function addSignals(ch,i,j){
  const cx=i*CELL,cz=j*CELL,par=(i+j)&1,mb=ch.mb,ln=ch.lens;
  for(const [hx,hz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const rx=-hz,rz=hx;                       // right of travel direction
    const px=cx-hx*9.2+rx*8.7,pz=cz-hz*9.2+rz*8.7;
    mb.box(px,0,pz,.22,6,.22,DARK,{flat:true});
    // mast arm reaching over the lane, head faces the oncoming car (-h)
    const hxp=px-rx*3.6,hzp=pz-rz*3.6;
    mb.box((px+hxp)/2,5.7,(pz+hzp)/2,Math.abs(rx)*3.6+.12,.12,Math.abs(rz)*3.6+.12,DARK,{flat:true});
    const bw=.45,bd=.38;
    mb.box(hxp,4.6,hzp,Math.abs(hx)?bd:bw,1.5,Math.abs(hz)?bd:bw,DARK,{flat:true});
    const g=((hz!==0)?1:0)^par;
    const cols=[new THREE.Color(1,.05,.04),new THREE.Color(1,.6,.05),new THREE.Color(.1,1,.3)];
    for(let k=0;k<3;k++){
      const ly=5.05-k*.45;
      const fx=hxp-hx*(bd/2+.02),fz=hzp-hz*(bd/2+.02);
      ln.box(fx,ly-.14,fz,Math.abs(hx)?.05:.28,.28,Math.abs(hz)?.05:.28,cols[k],{flat:true,lens:g*3+k});
    }
    ch.circles.push({x:px,z:pz,r:.3});
  }
}

function genTower(ch,cx,cz,w,d,h,R,zone,podium){
  const mb=ch.mb,shop=ch.shop;
  const col=pickCol(zone==='core'?GLASS:zone==='beach'?PASTEL:BRICK,R),uo=R();
  const sh=4.5;
  shop.box(cx,0,cz,w+.5,sh,d+.5,L('#ffffff'),{shop:true,topCol:DARK});
  ch.boxes.push({x0:cx-w/2-.3,x1:cx+w/2+.3,z0:cz-d/2-.3,z1:cz+d/2+.3});
  if(podium){
    const ph=10+R()*8;mb.box(cx,sh,cz,w,ph-sh,d,jitterCol(L(BRICK[(R()*BRICK.length)|0]),R,.05),{uo});
    const tw=w*(.55+R()*.3),td=d*(.55+R()*.3),ox=(R()-.5)*(w-tw)*.7,oz=(R()-.5)*(d-td)*.7;
    mb.box(cx+ox,ph,cz+oz,tw,h-ph,td,col,{uo:R()});
    let top=h,tx=cx+ox,tz=cz+oz,tw2=tw,td2=td;
    if(h>90&&R()<.7){const ch2=10+R()*14;tw2=tw*.7;td2=td*.7;mb.box(tx,top,tz,tw2,ch2,td2,jitterCol(col,R,.1),{uo:R()});top+=ch2}
    mb.box(tx,top,tz,tw2*.4,4,td2*.4,GREY,{flat:true});
    if(h>110){const sp=14+R()*18;mb.box(tx,top+4,tz,.6,sp,.6,GREY,{flat:true});ch.glow.box(tx,top+4+sp,tz,1.1,1.1,1.1,new THREE.Color(5,.2,.1),{flat:true})}
  }else{
    mb.box(cx,sh,cz,w,h-sh,d,col,{uo});
    const n=1+(R()*3|0);for(let k=0;k<n;k++)mb.box(cx+(R()-.5)*w*.6,h,cz+(R()-.5)*d*.6,2.5+R()*4,1.5+R()*2,2.5+R()*4,GREY,{flat:true});
    if(R()<.18)addBillboard(ch,cx,h,cz,w,d,R);
  }
}

const adMats=[];
function addBillboard(ch,cx,y,cz,w,d,R){
  const k=(R()*TX.ads.length)|0;
  if(!adMats[k]){adMats[k]=new THREE.MeshStandardMaterial({map:TX.ads[k].map,emissiveMap:TX.ads[k].em,emissive:0xffffff,emissiveIntensity:.15,side:THREE.DoubleSide,roughness:.6});}
  const bw=Math.min(14,w*.9),bh=bw*.375;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(bw,bh),adMats[k]);
  const face=R()<.5?0:PI/2;
  m.position.set(cx,y+bh/2+2.2,cz);m.rotation.y=face;m.castShadow=true;ch.group.add(m);ch.meshes.push(m);
  ch.mb.box(cx,y,cz,.3,2.2,.3,DARK,{flat:true});ch.mb.box(cx,y+bh+2.1,cz,bw+.3,.25,.3,DARK,{flat:true});
}

function genHouse(ch,lx,lz,lw,ld,R){
  const mb=ch.mb;
  mb.box(lx,0,lz,lw,.12,ld,L('#4a4a47'),{flat:true,top:false});ch.lawn.lawn(lx-lw/2,lz-ld/2,lx+lw/2,lz+ld/2,.12,jitterCol(new THREE.Color(1,1,1),R,.12));
  const w=10+R()*5,d=8+R()*4,fl=1+(R()<.45?1:0),h=fl*3.2;
  const ox=(R()-.5)*(lw-w-2),oz=(R()-.5)*(ld-d-2),cx=lx+ox,cz=lz+oz;
  const wall=pickCol(HWALL,R),roof=pickCol(HROOF,R),rx=R()<.5;
  mb.box(cx,.12,cz,w,h,d,wall,{ws:1,uo:R()});
  mb.roof(cx,h+.12,cz,w+.9,d+.9,2.3,roof,rx);
  if(R()<.6)mb.box(cx+w*.25,h+.12+1.2,cz,.8,2.6,.8,L('#8a6a5a'),{flat:true});
  if(R()<.6){const gw=4.5,gd=5.5,gx=cx+(R()<.5?-1:1)*(w/2+gw/2-.4);mb.box(gx,.12,cz+(R()-.5)*1.5,gw,2.6,gd,wall,{ws:1,flat:true});}
  ch.boxes.push({x0:cx-w/2-1,x1:cx+w/2+1,z0:cz-d/2-1,z1:cz+d/2+1});
  const nt=1+(R()*2|0);for(let k=0;k<nt;k++){const tx=lx+(R()-.5)*(lw-3),tz=lz+(R()-.5)*(ld-3);if(Math.abs(tx-cx)>w/2+2.2||Math.abs(tz-cz)>d/2+2.2)addTree(ch,tx,tz,R,R()<.35)}
}

function genPark(ch,x0,z0,S,R){
  const mb=ch.mb,cx=x0+S/2,cz=z0+S/2;
  mb.box(cx,0,cz,S,.15,S,L('#4a4a47'),{flat:true,top:false});ch.lawn.lawn(x0,z0,x0+S,z0+S,.15,jitterCol(new THREE.Color(1,1,1),R,.06));
  mb.box(cx,.15,cz,S,.03,4,L('#d6cdb8'),{flat:true});mb.box(cx,.15,cz,4,.03,S,L('#d6cdb8'),{flat:true});
  mb.geo(G_CYLHI,mat4(cx,.35,cz,6,.5,6),L('#c9c6bd'));mb.geo(G_CYLHI,mat4(cx,.45,cz,5.4,.4,5.4),L('#3d8fd0'));
  mb.geo(G_CYL,mat4(cx,1.6,cz,.4,2.6,.4),L('#c9c6bd'));
  ch.circles.push({x:cx,z:cz,r:6});
  for(let k=0;k<22;k++){const a=R()*TAU,r=10+R()*(S/2-12),tx=cx+Math.cos(a)*r,tz=cz+Math.sin(a)*r;if(Math.abs(tx-cx)<3.5||Math.abs(tz-cz)<3.5)continue;addTree(ch,tx,tz,R,R()<.3)}
  for(let k=0;k<6;k++){const a=k/6*TAU+.3;mb.box(cx+Math.cos(a)*9,.15,cz+Math.sin(a)*9,1.6,.5,.5,L('#7a5a3a'),{flat:true})}
}


// ================= Miami layer =================
const CONCRETE=L('#a9a79f'),ASPH=L('#2a2d33'),YEL=L('#e8b81a'),WHT=L('#e6e6e6');
function bridgeSeg(ch,cx,za,zb,k){
  const mb=ch.mb,ya=bridgeY(za),yb=bridgeY(zb),hw=BAY.half,th=1.3,dz=zb-za,dy=yb-ya,l=Math.hypot(dz,dy),ny=dz/l,nz=-dy/l,x0=cx-hw,x1=cx+hw,F=[WALLUV,WALLUV,WALLUV,WALLUV];
  mb.quad([x0,yb,zb],[x1,yb,zb],[x1,ya,za],[x0,ya,za],[0,ny,nz],F,ASPH);
  mb.quad([x0,ya-th,za],[x1,ya-th,za],[x1,yb-th,zb],[x0,yb-th,zb],[0,-ny,-nz],F,CONCRETE);
  mb.quad([x0,ya-th,za],[x0,yb-th,zb],[x0,yb,zb],[x0,ya,za],[-1,0,0],F,CONCRETE);
  mb.quad([x1,yb-th,zb],[x1,ya-th,za],[x1,ya,za],[x1,yb,zb],[1,0,0],F,CONCRETE);
  const strip=(xa,xb,col,lift)=>mb.quad([xa,yb+lift,zb],[xb,yb+lift,zb],[xb,ya+lift,za],[xa,ya+lift,za],[0,ny,nz],F,col);
  strip(cx-.32,cx-.16,YEL,.03);strip(cx+.16,cx+.32,YEL,.03);strip(cx-hw+.9,cx-hw+1.05,WHT,.03);strip(cx+hw-1.05,cx+hw-.9,WHT,.03);
  if(k%2===0){strip(cx-3.55,cx-3.4,WHT,.03);strip(cx+3.4,cx+3.55,WHT,.03)}
  // barriers + glow strips following the slope
  _q.setFromUnitVectors(_p.set(0,0,1),_s.set(0,dy,dz).normalize());
  const mz=(za+zb)/2,my=(ya+yb)/2;
  for(const sx of[-1,1]){
    mb.geo(G_BOX,_m4.compose(_p.set(cx+sx*(hw-.3),my+.55,mz),_q,_s.set(.55,1.1,l+.05)).clone(),CONCRETE);
    ch.glow.geo(G_BOX,_m4.compose(_p.set(cx+sx*(hw-.62),my+.95,mz),_q,_s.set(.1,.16,l)).clone(),ch.bridgeGlow);
  }
}
function genBridge(ch,i,j,R){
  const cx=i*CELL,z0=Math.max(j*CELL,BAY.z0),z1=Math.min(j*CELL+CELL,BAY.z1),mb=ch.mb;
  ch.bridgeGlow=i%4===0?new THREE.Color(.3,1.1,2.6):new THREE.Color(2.4,.5,1.5);
  let k=0;for(let z=z0;z<z1-.01;z+=5,k++)bridgeSeg(ch,cx,z,Math.min(z+5,z1),k);
  // piers + lamps
  for(let z=Math.ceil(z0/40)*40;z<=z1;z+=40){const y=bridgeY(z);if(y<.4)continue;mb.box(cx,BAY.sea-.2,z,3.6,y-1.3-BAY.sea+.2,2.4,CONCRETE,{flat:true})}
  const LAMP=new THREE.Color(3.8,2.8,1.7);let n=0;
  for(let z=Math.ceil(z0/25)*25;z<z1;z+=25,n++){const y=bridgeY(z),sx=n%2?1:-1;
    mb.box(cx+sx*(BAY.half-.5),y,z,.2,8,.2,DARK,{flat:true});mb.box(cx+sx*(BAY.half-2.1),y+7.9,z,3.3,.12,.12,DARK,{flat:true});ch.glow.box(cx+sx*(BAY.half-3.6),y+7.75,z,1.1,.12,.45,LAMP,{flat:true,top:false})}
  // cable-stayed pylon every 4th column (built once, in the j=-6 chunk, centred on the mid-span node)
  if(i%4===0&&j===-6){
    const zc=-550,H=BAY.H,top=H+58,lx=10.8;
    for(const sx of[-1,1]){mb.box(cx+sx*lx,BAY.sea-.2,zc,1.9,top-BAY.sea+.2,2.4,CONCRETE,{flat:true})}
    for(const yy of[H+22,H+44,top-1])mb.box(cx,yy,zc,lx*2+1.9,1.8,2.2,CONCRETE,{flat:true});
    ch.glow.box(cx,top+1,zc,1.2,1.2,1.2,new THREE.Color(5,.2,.1),{flat:true});
    const WH=L('#eef2f7');
    for(const sx of[-1,1])for(const d of[-84,-70,-56,-42,-28,-14,14,28,42,56,70,84]){
      const dz=zc+d,ay=bridgeY(dz)+.9,ax=cx+sx*(BAY.half-.9),px=cx+sx*lx,py=top-3-Math.abs(d)*.04,pz=zc;
      const vx=ax-px,vy=ay-py,vz=dz-pz,len=Math.hypot(vx,vy,vz);
      _q.setFromUnitVectors(_p.set(0,0,1),_s.set(vx,vy,vz).normalize());
      mb.geo(G_BOX,_m4.compose(_p.set((ax+px)/2,(ay+py)/2,(dz+pz)/2),_q,_s.set(.14,.14,len)).clone(),WH);
      ch.glow.geo(G_BOX,_m4.compose(_p.set((ax+px)/2,(ay+py)/2,(dz+pz)/2),_q,_s.set(.05,.05,len)).clone(),new THREE.Color(.9,1.4,2.4));
    }
  }
}
function addBoat(ch,x,z,R,alongX){
  const mb=ch.mb,sail=R()<.4,len=sail?9+R()*6:14+R()*12,wid=sail?3:4.4+R()*1.4,hc=L(BOATC[(R()*BOATC.length)|0]);
  const bx=alongX?len:wid,bz=alongX?wid:len,y0=BAY.sea-.35;
  mb.box(x,y0,z,bx,1.3,bz,hc,{flat:true});
  if(sail){const mh=11+R()*5;mb.box(x,y0+1.3,z,alongX?len*.35:wid*.7,.8,alongX?wid*.7:len*.35,L('#e8dcc4'),{flat:true});
    mb.box(x,y0+1.3,z,.22,mh,.22,L('#cfd3d8'),{flat:true});
    const a=alongX?[x+len*.42,y0+1.5,z]:[x,y0+1.5,z+len*.42],b=alongX?[x-len*.32,y0+1.5,z]:[x,y0+1.5,z-len*.32],c=alongX?[x+len*.02,y0+mh,z]:[x,y0+mh,z+len*.02];
    const sc=L('#fbfbf6');mb.tri(a,b,c,sc);mb.tri(a,c,b,sc)}
  else{mb.box(x-(alongX?len*.08:0),y0+1.3,z-(alongX?0:len*.08),alongX?len*.55:wid*.8,1.5,alongX?wid*.8:len*.55,L('#f2f4f6'),{flat:true});
    mb.box(x-(alongX?len*.1:0),y0+2.8,z-(alongX?0:len*.1),alongX?len*.3:wid*.6,.9,alongX?wid*.6:len*.3,L('#2b3440'),{flat:true});
    ch.glow.box(x,y0+1.32,z,alongX?len*.7:.1,.05,alongX?.1:len*.7,new THREE.Color(1.2,2.4,3),{flat:true})}
}
function genWater(ch,i,j,R){
  const mb=ch.mb,x0=i*CELL,even=!(i&1),zlo=Math.max(j*CELL,BAY.z0),zhi=Math.min(j*CELL+CELL,BAY.z1);
  // collision: the water is solid for cars, except the bridge lanes
  const bx0=even?x0+BAY.half:x0-1,bx1=even?x0+CELL+1:x0+CELL-BAY.half;
  ch.boxes.push({x0:bx0,x1:bx1,z0:zlo,z1:zhi});
  // sea walls
  if(j===-5)mb.box(x0+CELL/2,BAY.sea-.1,BAY.z1+.4,CELL,-BAY.sea+.05,.8,CONCRETE,{flat:true});
  if(j===-6)mb.box(x0+CELL/2,BAY.sea-.1,BAY.z0-.4,CELL,-BAY.sea+.05,.8,CONCRETE,{flat:true});
  // boats
  const nb=R()<.75?1+(R()*3|0):0;
  for(let b=0;b<nb;b++){const x=x0+16+R()*(CELL-32),z=zlo+14+R()*(zhi-zlo-28);addBoat(ch,x,z,R,R()<.5)}
  // a little dock on the shore side
  if(R()<.5){const sz=j===-5?BAY.z1:BAY.z0,dir=j===-5?-1:1,dx=x0+25+R()*60;mb.box(dx,-.15,sz+dir*8,2.4,.25,16,L('#8b6a49'),{flat:true});for(let k=0;k<4;k++){mb.box(dx-1,BAY.sea,sz+dir*(2+k*4.5),.3,1.4,.3,L('#5b4330'),{flat:true});mb.box(dx+1,BAY.sea,sz+dir*(2+k*4.5),.3,1.4,.3,L('#5b4330'),{flat:true})}}
}
function genBeachBlock(ch,i,j,R){
  const x0=i*CELL+HALF,z0=j*CELL+HALF,S=CELL-2*HALF,n=2,ls=S/n;
  for(let a=0;a<n;a++)for(let b=0;b<n;b++){
    const lx=x0+ls*(a+.5),lz=z0+ls*(b+.5);
    if(R()<.22){genTower(ch,lx,lz,ls-8,ls-8,70+R()*70,R,'core',true);continue}
    const h=12+R()*18,w=ls-5-R()*8,d=ls-5-R()*8,nc=NEONS[(R()*NEONS.length)|0];
    genTower(ch,lx,lz,w,d,h,R,'beach',false);
    // neon: roof outline, corner blade sign, awning band
    const g=ch.glow;
    g.box(lx,h-.35,lz-d/2-.1,w+.2,.3,.16,nc,{flat:true});g.box(lx,h-.35,lz+d/2+.1,w+.2,.3,.16,nc,{flat:true});
    g.box(lx-w/2-.1,h-.35,lz,.16,.3,d+.2,nc,{flat:true});g.box(lx+w/2+.1,h-.35,lz,.16,.3,d+.2,nc,{flat:true});
    g.box(lx-w/2+1.2,5.5,lz,.5,Math.min(h*.5,9),.5,nc,{flat:true});
    g.box(lx,4.7,lz-d/2-.3,w*.8,.2,.16,NEONS[(R()*NEONS.length)|0],{flat:true});
    const ax=R()<.5;for(const sx of[-1,1])addTree(ch,lx+sx*(w/2+2.5),lz+(R()-.5)*d*.8,R,true);
  }
}
function genSand(ch,i,j,R){
  const mb=ch.mb,x0=i*CELL;
  // palm row along Ocean Drive
  for(let k=0;k<5;k++)addTree(ch,x0+10+k*22+R()*5,-893,R,true);
  // lifeguard tower
  const tx=x0+40+R()*30,tz=-928+R()*8,tc=L(['#ff5a5f','#ffb020','#2bb3ff','#ff7ac8'][(R()*4)|0]);
  for(const sx of[-1,1])for(const sz of[-1,1])mb.box(tx+sx*1.1,0,tz+sz*1.1,.18,2.4,.18,L('#e8e4dc'),{flat:true});
  mb.box(tx,2.4,tz,3,.2,3,L('#e8e4dc'),{flat:true});mb.box(tx,2.6,tz,2,1.7,2,tc,{flat:true});mb.box(tx,4.3,tz,2.8,.18,2.8,L('#f4f4f4'),{flat:true});
  mb.box(tx+1.5,2.6,tz+1.5,.07,2.6,.07,L('#dcdcdc'),{flat:true});ch.glow.box(tx+1.9,4.6,tz+1.5,.8,.5,.05,new THREE.Color(2.6,.4,.3),{flat:true});
  ch.circles.push({x:tx,z:tz,r:2.1});
  // umbrellas, loungers, towels
  const UC=['#ff5a5f','#ffd23f','#3bc9db','#ff8fc8','#ffffff','#7be08a'];
  for(let k=0;k<14;k++){const ux=x0+R()*CELL,uz=-902-R()*42,c=L(UC[(R()*UC.length)|0]);
    mb.geo(G_CYL,mat4(ux,1.1,uz,.04,2.2,.04),L('#cfcfcf'));mb.geo(G_ICO,mat4(ux,2.2,uz,1.3,.38,1.3),c);
    mb.box(ux+1.8,.2,uz,.8,.28,1.7,L('#f4f4f0'),{flat:true});mb.box(ux-1.8,.2,uz,.8,.28,1.7,L('#f4f4f0'),{flat:true});
    ch.circles.push({x:ux,z:uz,r:.35})}
  // beach ramp down to the water
  const F=[WALLUV,WALLUV,WALLUV,WALLUV],xa=x0-1,xb=x0+CELL+1,sc=L('#8a7a5c'),zs=BAY.shoreZ,ze=zs-10;
  mb.quad([xa,0,zs],[xb,0,zs],[xb,BAY.sea-.2,ze],[xa,BAY.sea-.2,ze],[0,.986,-.168],F,sc);
  ch.boxes.push({x0:xa,x1:xb,z0:zs-40,z1:zs+.8});
}

const PARKC=['#eceff4','#d9dde3','#9aa3ad','#15181f','#2b3a55','#7a1f2b','#1c3f8a','#c9c2b0','#3d4a3f','#5a5f66','#e8e0cf'];
function addParkedCar(ch,x,z,alongX,R){
  const mb=ch.mb,col=L(PARKC[(R()*PARKC.length)|0]),len=4.3+R()*.6,wid=1.85,tall=R()<.22;
  const bx=alongX?len:wid,bz=alongX?wid:len;
  mb.box(x,.3,z,bx,.62,bz,col,{flat:true});
  const cl=len*(tall?.62:.5),cw=wid-.18,off=len*.05;
  mb.box(x-(alongX?off:0),.92,z-(alongX?0:off),alongX?cl:cw,tall?.82:.58,alongX?cw:cl,L('#161d25'),{flat:true,topCol:col});
  const dk=L('#0c0d0f');
  for(const sa of[-1,1])for(const sb of[-1,1]){const px=alongX?x+sa*len*.33:x+sb*(wid/2-.05),pz=alongX?z+sb*(wid/2-.05):z+sa*len*.33;
    mb.geo(G_CYL,mat4(px,.33,pz,.33,.22,.33,alongX?PI/2:0,0,alongX?0:PI/2),dk)}
  ch.glow.box(alongX?x-len/2-.02:x,.6,alongX?z:z-len/2-.02,alongX?.04:1.5,.12,alongX?1.5:.04,new THREE.Color(1.1,1.05,.9),{flat:true});
  ch.boxes.push({x0:x-bx/2,x1:x+bx/2,z0:z-bz/2,z1:z+bz/2});
}
function genBlock(ch,i,j,R){
  if(j<=-10)return;if(waterRow(j)){genWater(ch,i,j,R);return}if(j===-9){genSand(ch,i,j,R);return}if(j===-7||j===-8){genBeachBlock(ch,i,j,R);return}
  const zone=zoneOf(i,j),x0=i*CELL+HALF,z0=j*CELL+HALF,S=CELL-2*HALF;
  if(zone!=='core'&&R()<.12){genPark(ch,x0,z0,S,R);return}
  if(zone==='sub'){
    const n=3,ls=S/n;
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){
      const lx=x0+ls*(a+.5),lz=z0+ls*(b+.5);
      if(R()<.1){genTower(ch,lx,lz,ls-4,ls-4,7+R()*4,R,'mid',false)}
      else genHouse(ch,lx,lz,ls-1.5,ls-1.5,R);
    }
  }else{
    const n=2,ls=S/n;
    const dist=Math.hypot(i-DOWNTOWN.i,j-DOWNTOWN.j);
    for(let a=0;a<n;a++)for(let b=0;b<n;b++){
      const lx=x0+ls*(a+.5),lz=z0+ls*(b+.5);
      if(zone==='core'){
        const hb=lerp(200,70,clamp(dist/1.9,0,1))*(.55+R()*.6);
        genTower(ch,lx,lz,ls-3,ls-3,Math.max(40,hb),R,'core',true);
      }else{
        const fl=4+(R()*10|0),w=ls-2-R()*8,d=ls-2-R()*8;
        genTower(ch,lx+(R()-.5)*2,lz+(R()-.5)*2,w,d,fl*3.6+4.5,R,'mid',false);
      }
    }
  }
}

function buildChunk(i,j){
  const ch={i,j,key:i+','+j,group:new THREE.Group(),boxes:[],circles:[],meshes:[]};
  const R=rng((hash2(i,j,3)*4294967295)>>>0);
  ch.mb=new MB();ch.lawn=new MB();ch.shop=new MB();ch.glow=new MB();ch.lens=new MB(true);
  if(!isSpecialBlock(i,j))genBlock(ch,i,j,R);
  const zone=zoneOf(i,j),cx=i*CELL,cz=j*CELL,beach=j<=-7&&j>=-9,palmy=zone==='sub'||zone==='core'||beach;
  if(waterRow(j)&&!(i&1))genBridge(ch,i,j,R);
  if(nodeExists(i,j)&&j!==-5)addSignals(ch,i,j);
  if(edgeExistsX(i,j))for(const xs of[20,55,90])for(const s of[-1,1]){addLamp(ch,cx+xs,cz+s*8.8,true,s);}
  if(edgeExistsZ(i,j)&&!waterRow(j))for(const zs of[20,55,90])for(const s of[-1,1]){addLamp(ch,cx+s*8.8,cz+zs,false,s);}
  if(!waterRow(j)&&j>-9){
    if(edgeExistsX(i,j))for(const xs of[37,73])for(const s of[-1,1])addTree(ch,cx+xs,cz+s*9.3,R,palmy&&(beach||R()<.5));
    if(edgeExistsZ(i,j)&&!waterRow(j))for(const zs of[37,73])for(const s of[-1,1])addTree(ch,cx+s*9.3,cz+zs,R,palmy&&(beach||R()<.5));
  }
  if(!waterRow(j)&&j>-9&&!isStadiumBlock(i,j)){
    const pr=zone==='core'?.16:.24;
    if(edgeExistsX(i,j))for(let xs=22;xs<92;xs+=7.4)for(const s of[-1,1])if(R()<pr)addParkedCar(ch,cx+xs,cz+s*5.7,true,R);
    if(edgeExistsZ(i,j))for(let zs=22;zs<92;zs+=7.4)for(const s of[-1,1])if(R()<pr)addParkedCar(ch,cx+s*5.7,cz+zs,false,R);
  }
  const add=(m,cast,recv)=>{if(m){m.castShadow=cast;m.receiveShadow=recv;ch.group.add(m);ch.meshes.push(m)}};
  ch.main=ch.mb.build(mainMat);add(ch.main,true,true);
  add(ch.shop.build(shopMat),false,true);add(ch.lawn.build(lawnMat),false,true);add(ch.glow.build(glowMat),false,false);add(ch.lens.build(lensMat),false,false);
  ch.mb=ch.shop=ch.glow=ch.lens=ch.lawn=null;
  scene.add(ch.group);return ch;
}
function disposeChunk(ch){scene.remove(ch.group);for(const m of ch.meshes)if(m.geometry)m.geometry.dispose()}

const World={chunks:new Map(),clock:0,sBoxes:[],sCircles:[],dyn:[],
  want(px,pz){
    const ci=Math.floor(px/CELL),cj=Math.floor(pz/CELL),R=quality.radius,miss=[];
    for(let a=-R;a<=R;a++)for(let b=-R;b<=R;b++){const i=ci+a,j=cj+b;if(!this.chunks.has(i+','+j))miss.push([i,j,a*a+b*b])}
    miss.sort((p,q)=>p[2]-q[2]);return miss;
  },
  update(px,pz,budget=2){
    const ci=Math.floor(px/CELL),cj=Math.floor(pz/CELL),R=quality.radius;
    const miss=this.want(px,pz);for(let k=0;k<Math.min(budget,miss.length);k++){const[i,j]=miss[k];this.chunks.set(i+','+j,buildChunk(i,j))}
    for(const[k,ch]of this.chunks){const d=Math.max(Math.abs(ch.i-ci),Math.abs(ch.j-cj));
      if(d>R+1){disposeChunk(ch);this.chunks.delete(k)}else if(ch.main)ch.main.castShadow=d<=2;}
    ground.position.set(Math.round(camera.position.x/60)*60,0,Math.round(camera.position.z/60)*60);water.position.x=ground.position.x;water.position.z=ground.position.z;
  },
  updateMats(dt){
    this.clock+=dt;const n=Env.night;GU.uNight.value=n;GU.uTime.value=this.clock;
    mainMat.emissiveIntensity=n*.7;shopMat.emissiveIntensity=.12+n*.7;glowMat.color.setScalar(lerp(.1,1,n));
    adMats.forEach(m=>m&&(m.emissiveIntensity=.12+n*1.1));
    for(let g=0;g<2;g++){const s=sigPhase(g,this.clock);GU.uLens.value[g*3]=s===2?1:0;GU.uLens.value[g*3+1]=s===1?1:0;GU.uLens.value[g*3+2]=s===0?1:0}
  },
  // collect nearby colliders into callback
  near(x,z,fn){
    const ci=Math.floor(x/CELL),cj=Math.floor(z/CELL);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const ch=this.chunks.get((ci+a)+','+(cj+b));if(!ch)continue;
      for(const bx of ch.boxes)fn(bx,null);for(const c of ch.circles)fn(null,c)}
    for(const bx of this.sBoxes)fn(bx,null);for(const c of this.sCircles)fn(null,c);
    for(const c of this.dyn)if(Math.abs(c.x-x)<6&&Math.abs(c.z-z)<6)fn(null,c);
  }
};
