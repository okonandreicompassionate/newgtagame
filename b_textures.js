// ===================== procedural textures =====================
const MAXANISO=Math.min(8,renderer.capabilities.getMaxAnisotropy());
function mkCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]}
function toTex(c,{srgb=true,repeat=true}={}){
  const t=new THREE.CanvasTexture(c);t.anisotropy=MAXANISO;
  if(srgb)t.encoding=THREE.sRGBEncoding;
  if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping}
  return t;
}
const TX={};

// ---- facade tile: 8 bays x 4 floors (16m x 14.4m => 2m bays, 3.6m floors), 512px. top-left 4px are plain wall (roof/underside UVs sample there)
(function(){
  const [c,g]=mkCanvas(512,512),[e,ge]=mkCanvas(512,512);
  const R=rng(11);
  // concrete wall base with mottling
  g.fillStyle='#cfd1d3';g.fillRect(0,0,512,512);
  for(let i=0;i<3500;i++){g.fillStyle=`rgba(${R()<.5?'0,0,0':'255,255,255'},${R()*.035})`;g.fillRect(R()*512,R()*512,R()*30,R()*10)}
  ge.fillStyle='#000';ge.fillRect(0,0,512,512);
  const cw=64,fh=128;
  for(let y=0;y<4;y++)for(let x=0;x<8;x++){
    const X=x*cw,Y=y*fh,wx=X+7,wy=Y+20,ww=cw-14,wh=fh-46;
    // recess shadow + frame
    g.fillStyle='rgba(0,0,0,.28)';g.fillRect(wx-3,wy-3,ww+6,wh+6);
    g.fillStyle='#5d6168';g.fillRect(wx-1.5,wy-1.5,ww+3,wh+3);
    const gr=g.createLinearGradient(wx,wy,wx+ww*.6,wy+wh);
    const tint=R();
    gr.addColorStop(0,tint<.5?'#7f9bb3':'#5d7690');gr.addColorStop(.45,tint<.5?'#34495d':'#27394b');gr.addColorStop(1,'#101a24');
    g.fillStyle=gr;g.fillRect(wx,wy,ww,wh);
    // sky/cloud reflection
    g.fillStyle='rgba(255,255,255,.16)';g.beginPath();g.moveTo(wx,wy+wh*.7);g.lineTo(wx+ww*.7,wy);g.lineTo(wx+ww,wy);g.lineTo(wx,wy+wh);g.fill();
    // mullion (thin) + transom
    g.fillStyle='#6c7078';g.fillRect(wx+ww/2-.8,wy,1.6,wh);g.fillRect(wx,wy+wh*.28,ww,1.6);
    // blinds / curtains
    const br=R();
    if(br<.28){g.fillStyle='rgba(222,214,196,.88)';g.fillRect(wx,wy,ww,wh*(.2+R()*.6));}
    else if(br<.4){g.fillStyle='rgba(120,128,140,.7)';g.fillRect(wx,wy,ww/2,wh)}
    // sill + drip stain
    g.fillStyle='rgba(235,235,235,.8)';g.fillRect(wx-3,wy+wh+1,ww+6,3);
    g.fillStyle='rgba(0,0,0,.07)';g.fillRect(wx+2,wy+wh+4,ww-4,14+R()*16);
    // AC unit / balcony rail on some
    if(R()<.1){g.fillStyle='#aeb2b8';g.fillRect(wx+ww*.15,wy+wh+4,ww*.7,11);g.fillStyle='#7a7f86';g.fillRect(wx+ww*.15,wy+wh+13,ww*.7,2)}
    else if(R()<.08){g.fillStyle='rgba(30,34,40,.85)';g.fillRect(wx-5,wy+wh*.55,ww+10,2);for(let k=0;k<8;k++)g.fillRect(wx-5+k*(ww+8)/7,wy+wh*.55,1.2,wh*.45)}
    // emissive (lit rooms)
    const r=R();
    if(r<.36){
      const warm=R()<.72;ge.fillStyle=warm?`rgb(255,${175+R()*55|0},${85+R()*60|0})`:`rgb(${185+R()*40|0},${222},255)`;
      ge.fillRect(wx,wy,ww,wh);
      ge.fillStyle='rgba(0,0,0,.5)';ge.fillRect(wx+ww/2-.8,wy,1.6,wh);ge.fillRect(wx,wy+wh*.28,ww,1.6);
      if(br<.28){ge.fillStyle='rgba(0,0,0,.45)';ge.fillRect(wx,wy,ww,wh*.4)}
    }
  }
  // floor slab lines + vertical piers
  for(let y=0;y<4;y++){g.fillStyle='rgba(0,0,0,.2)';g.fillRect(0,y*fh+fh-6,512,2);g.fillStyle='rgba(255,255,255,.3)';g.fillRect(0,y*fh+fh-4,512,2)}
  g.fillStyle='rgba(0,0,0,.08)';for(let x=0;x<=8;x+=4)g.fillRect(x*cw-1,0,3,512);
  // grime streaks
  for(let i=0;i<250;i++){g.fillStyle=`rgba(40,36,30,${R()*.05})`;g.fillRect(R()*512,R()*512,R()*5+1,R()*60)}
  g.fillStyle='#cfd1d3';g.fillRect(0,0,4,4);ge.fillStyle='#000';ge.fillRect(0,0,4,4);
  TX.facade=toTex(c);TX.facadeEm=toTex(e);
})();

// ---- shopfronts 1024x512: 4 stores of 256px
(function(){
  const [c,g]=mkCanvas(1024,512),[e,ge]=mkCanvas(1024,512);
  const R=rng(5);
  g.fillStyle='#2a2d34';g.fillRect(0,0,1024,512);ge.fillStyle='#000';ge.fillRect(0,0,1024,512);
  const cols=['#ff4d4d','#33c6ff','#ffd23f','#7cff6b','#ff7bd5','#ffa53a','#8e7bff','#2ee6c5'];
  const names=['CAFE','PHONES','FASHION','PHARMA','BANK','TURBO','KICKS','NOODLE','PIZZA','MARKET','GOALS','SPORT'];
  for(let k=0;k<4;k++){
    const X=k*256,col=cols[(R()*cols.length)|0],nm=names[(R()*names.length)|0];
    g.fillStyle='#3a3f49';g.fillRect(X,0,256,512);
    // signboard
    g.fillStyle='#101319';g.fillRect(X+10,40,236,86);
    g.fillStyle=col;g.font='bold 54px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(nm,X+128,84);
    ge.fillStyle=col;ge.font='bold 54px sans-serif';ge.textAlign='center';ge.textBaseline='middle';ge.fillText(nm,X+128,84);
    // awning
    g.fillStyle=col;g.fillRect(X+6,138,244,36);ge.fillStyle='rgba(0,0,0,0)';
    for(let s=0;s<8;s++){g.fillStyle=s%2?'rgba(255,255,255,.85)':col;g.fillRect(X+6+s*30.5,138,30.5,36)}
    // glass
    const gr=g.createLinearGradient(0,190,0,480);gr.addColorStop(0,'#27425a');gr.addColorStop(1,'#10202e');
    g.fillStyle=gr;g.fillRect(X+14,190,150,290);
    g.fillStyle='rgba(255,255,255,.12)';g.beginPath();g.moveTo(X+14,420);g.lineTo(X+100,190);g.lineTo(X+130,190);g.lineTo(X+14,470);g.fill();
    ge.fillStyle=`rgba(${255},${220+R()*30|0},${170+R()*60|0},1)`;ge.fillRect(X+14,190,150,290);
    // shelves/shapes inside
    for(let i=0;i<7;i++){ge.fillStyle=`rgba(0,0,0,.35)`;ge.fillRect(X+22+R()*110,200+R()*250,10+R()*24,10+R()*40)}
    // door
    g.fillStyle='#0f151c';g.fillRect(X+176,190,66,290);g.fillStyle='#2a465f';g.fillRect(X+182,196,54,278);
    ge.fillStyle='rgba(255,230,190,.85)';ge.fillRect(X+182,196,54,278);
    // frames
    g.fillStyle='#8a919c';g.fillRect(X+12,188,154,4);g.fillRect(X+12,478,154,4);g.fillRect(X+88,190,4,290);
    // pavement strip
    g.fillStyle='#1b1d22';g.fillRect(X,484,256,28);
  }
  TX.shop=toTex(c);TX.shopEm=toTex(e);
})();

// ---- club crest (also used on HUD)
function drawCrest(g,cx,cy,s){
  g.save();g.translate(cx,cy);g.scale(s,s);
  g.beginPath();g.moveTo(-50,-58);g.lineTo(50,-58);g.lineTo(50,10);g.quadraticCurveTo(50,46,0,66);g.quadraticCurveTo(-50,46,-50,10);g.closePath();
  g.fillStyle='#f5c431';g.fill();
  g.beginPath();g.moveTo(-43,-51);g.lineTo(43,-51);g.lineTo(43,9);g.quadraticCurveTo(43,40,0,58);g.quadraticCurveTo(-43,40,-43,9);g.closePath();
  g.fillStyle='#1c4fd8';g.fill();
  g.save();g.clip();g.fillStyle='#173fae';for(let i=-3;i<4;i+=2)g.fillRect(i*14-7,-60,14,130);g.restore();
  g.fillStyle='#f5c431';g.fillRect(-43,-14,86,16);
  g.fillStyle='#0c1b4a';g.font='bold 15px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('HARBOR',0,-6);
  // ball
  g.beginPath();g.arc(0,28,15,0,TAU);g.fillStyle='#fff';g.fill();
  g.fillStyle='#0c1b4a';g.beginPath();for(let i=0;i<5;i++){const a=i/5*TAU-PI/2;g.lineTo(Math.cos(a)*7,28+Math.sin(a)*7)}g.fill();
  g.font='bold 22px sans-serif';g.fillStyle='#f5c431';g.fillText('10',0,-36);
  g.restore();
}
(function(){
  const [c,g]=mkCanvas(256,256);g.clearRect(0,0,256,256);drawCrest(g,128,122,1.8);
  TX.crest=toTex(c,{repeat:false});TX.crestCanvas=c;
})();

// ---- billboards / ads
TX.ads=[];
(function(){
  const defs=[['KICKOFF','SPORTS DRINK','#ff3b30','#ffd60a'],['FIZZ','COLA. TASTE THE WIN.','#0a84ff','#ffffff'],['NOVA','PHONE X · 5G','#111827','#7cf5ff'],['TURBO','FUEL · ENERGY','#ffd60a','#111111'],['HARBOR CITY FC','SEASON TICKETS ON SALE','#1c4fd8','#f5c431'],['SKYBANK','MONEY MOVES FAST','#10b981','#022c22']];
  defs.forEach(([a,b,bg,fg],i)=>{
    const [c,g]=mkCanvas(1024,384),[e,ge]=mkCanvas(1024,384);
    const gr=g.createLinearGradient(0,0,1024,384);gr.addColorStop(0,bg);gr.addColorStop(1,'#000');g.fillStyle=gr;g.fillRect(0,0,1024,384);
    g.fillStyle=fg;g.font='900 120px sans-serif';g.textAlign='left';g.textBaseline='middle';g.fillText(a,50,150);
    g.font='bold 44px sans-serif';g.globalAlpha=.85;g.fillText(b,54,265);g.globalAlpha=1;
    g.fillStyle='rgba(255,255,255,.08)';for(let k=0;k<6;k++){g.beginPath();g.arc(850+k*8,200,150-k*22,0,TAU);g.fill()}
    if(i===4)drawCrest(g,880,190,2.4);
    ge.drawImage(c,0,0);ge.fillStyle='rgba(0,0,0,.25)';ge.fillRect(0,0,1024,384);
    TX.ads.push({map:toTex(c,{repeat:false}),em:toTex(e,{repeat:false})});
  });
})();

// ---- pitch texture (1050x680 px = 105x68m, 10px/m)
function makePitchTexture(w=2100,h=1360){
  const [c,g]=mkCanvas(w,h);const sx=w/105,sz=h/68;
  const n=15;for(let i=0;i<n;i++){g.fillStyle=i%2?'#3a8f3a':'#43a043';g.fillRect(i*w/n,0,w/n+1,h)}
  // mow noise
  for(let i=0;i<9000;i++){g.fillStyle=`rgba(${20+Math.random()*30|0},${70+Math.random()*60|0},20,${Math.random()*.07})`;g.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*10,1)}
  g.strokeStyle='#f4f8ef';g.lineWidth=0.14*sx;g.lineCap='butt';
  const rectM=(x0,z0,x1,z1)=>g.strokeRect(x0*sx,z0*sz,(x1-x0)*sx,(z1-z0)*sz);
  rectM(0.1,0.1,104.9,67.9);g.beginPath();g.moveTo(52.5*sx,0);g.lineTo(52.5*sx,h);g.stroke();
  g.beginPath();g.arc(52.5*sx,34*sz,9.15*sx,0,TAU);g.stroke();g.beginPath();g.arc(52.5*sx,34*sz,.35*sx,0,TAU);g.fillStyle='#f4f8ef';g.fill();
  for(const side of[0,1]){
    const d=side?-1:1,x0=side?105:0;
    rectM(Math.min(x0,x0+d*16.5),13.84,Math.max(x0,x0+d*16.5),54.16);
    rectM(Math.min(x0,x0+d*5.5),24.84,Math.max(x0,x0+d*5.5),43.16);
    g.beginPath();g.arc((x0+d*11)*sx,34*sz,.35*sx,0,TAU);g.fill();
    g.beginPath();g.arc((x0+d*11)*sx,34*sz,9.15*sx,side?-0.93+PI*0:-0.93,side?0.93:0.93);
    g.beginPath();g.arc((x0+d*11)*sx,34*sz,9.15*sx,side?PI-0.93:-0.93,side?PI+0.93:0.93);g.stroke();
  }
  const t=toTex(c,{repeat:false});return t;
}
// ---- plate
(function(){const[c,g]=mkCanvas(256,64);g.fillStyle='#f4f4ee';g.fillRect(0,0,256,64);g.fillStyle='#1c4fd8';g.fillRect(0,0,256,10);g.fillStyle='#111';g.font='bold 40px monospace';g.textAlign='center';g.textBaseline='middle';g.fillText('HCFC 10',128,36);TX.plate=toTex(c,{repeat:false})})();
// ---- noise for pavement/brick variation (reserved)
function buildGridTexture(){}

// ---- grass tile (6m)
(function(){
  const [c,g]=mkCanvas(256,256),R=rng(21);
  g.fillStyle='#5f7544';g.fillRect(0,0,256,256);
  for(let i=0;i<260;i++){g.fillStyle=`rgba(${R()<.5?'70,100,45':'110,120,60'},${.05+R()*.12})`;g.beginPath();g.ellipse(R()*256,R()*256,6+R()*26,4+R()*16,R()*3,0,TAU);g.fill()}
  for(let i=0;i<5200;i++){const x=R()*256,y=R()*256,l=3+R()*7,t=R();g.strokeStyle=t<.45?'rgba(40,64,28,.55)':t<.8?'rgba(110,140,70,.5)':'rgba(150,150,80,.35)';g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+(R()-.5)*3,y-l);g.stroke()}
  for(let i=0;i<14;i++){g.fillStyle=`rgba(140,120,80,${.06+R()*.08})`;g.beginPath();g.ellipse(R()*256,R()*256,8+R()*18,5+R()*10,R()*3,0,TAU);g.fill()}
  TX.grass=toTex(c);
})();
