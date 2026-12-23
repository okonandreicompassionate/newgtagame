// ===================== FOOTBALL PREVIEW: match logic =====================
const Pad={mx:0,my:0};
let human=null;const chaser=[null,null];
const dist2=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);
const fwd=p=>[-Math.sin(p.yaw),-Math.cos(p.yaw)];
function setYawToward(p,dx,dz,dt,rate=12){if(Math.hypot(dx,dz)<.05)return;const ty=Math.atan2(-dx,-dz);let d=ty-p.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));p.yaw+=d*clamp(rate*dt,0,1)}
function setHuman(p){if(human)human.human=false;human=p;p.human=true;p.charge=0}
function nearestOpp(p){let b=null,bd=1e9;for(const o of players[1-p.team]){const d=dist2(p.x,p.z,o.x,o.z);if(d<bd){bd=d;b=o}}return[b,bd]}

// ---------- kicks ----------
function kick(p,vx,vy,vz){
  const f=fwd(p);if(Math.hypot(vx,vz)>.5)p.yaw=Math.atan2(-vx,-vz);
  ball.x=p.x+f[0]*.4;ball.z=p.z+f[1]*.4;ball.y=.3;
  ball.vx=vx;ball.vy=vy;ball.vz=vz;ball.owner=null;ball.noPick=p;ball.noPickT=.3;ball.lastTouch=p;
  p.state='kick';p.stateT=.3;p.kickAnim=0;p.shotCD=.6;p.holdT=0;
  Sfx.kick(Math.hypot(vx,vz));FB.lastKick=FB.t;
}
function bestPass(p,aimx,aimz){
  const dir=TEAMS[p.team].dir;let best=null,bs=-1e9;
  for(const m of players[p.team]){
    if(m===p||m.state==='stun')continue;
    const dx=m.x-p.x,dz=m.z-p.z,D=Math.hypot(dx,dz);if(D<3||D>50)continue;
    if(m.idx===0&&p.idx!==0&&D>28)continue;
    let sc;
    if(aimx!==undefined){const cos=(dx*aimx+dz*aimz)/D;if(cos<.5)continue;sc=cos*3-D*.02}else sc=((m.x-p.x)*dir)*.07-D*.015;
    let open=9;for(const o of players[1-p.team]){const t=clamp(((o.x-p.x)*dx+(o.z-p.z)*dz)/(D*D),0,1);open=Math.min(open,dist2(o.x,o.z,p.x+dx*t,p.z+dz*t))}
    sc+=Math.min(open,6)*.35;if(open<1.4)sc-=3;
    if(sc>bs){bs=sc;best=m}
  }
  return best;
}
function passTo(p,m,lob){
  const err=p.human?.15:(1-p.skill)*14+.2;
  let dx=m.x-p.x,dz=m.z-p.z,D=Math.hypot(dx,dz);
  if(lob){const T=1.95,lx=m.x+m.vx*T*.7,lz=m.z+m.vz*T*.7;dx=lx-p.x;dz=lz-p.z;const DD=Math.hypot(dx,dz)||1,vh=DD/T*(1+(Math.random()-.5)*err*.12);kick(p,dx/DD*vh,9.6,dz/DD*vh);FB.lastPassTarget=m;return}
  const v=clamp(7+D*.95,9,25),t=D/v,lx=m.x+m.vx*t*.75,lz=m.z+m.vz*t*.75;dx=lx-p.x;dz=lz-p.z;const DD=Math.hypot(dx,dz)||1;
  const ang=(Math.random()-.5)*err*.1,c=Math.cos(ang),s=Math.sin(ang);
  kick(p,(dx/DD*c-dz/DD*s)*v,D>30?3.4:.5,(dx/DD*s+dz/DD*c)*v);FB.lastPassTarget=m;
}
function shoot(p,charge,ax,az,lat=0){
  const T=TEAMS[p.team],goalX=PX+T.dir*HW,gx=goalX-p.x,gz=PZ-p.z,gd=Math.hypot(gx,gz);
  let dx=ax,dz=az,aimed=false;
  if((dx*gx+dz*gz)/gd>.78&&gd<52){const side=Math.abs(lat)>.3?Math.sign(lat):(Math.random()<.5?-1:1);const tz=PZ+side*(GW-.9)*(.5+.5*Math.random());dx=goalX-p.x;dz=tz-p.z;aimed=true}
  const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;
  const v=15+charge*19,dd=aimed?l:22,t=dd/v;
  const h=.4+Math.random()*1.3+(charge>.93?Math.random()*2.5:0);
  const vy=clamp((h-.25+4.9*t*t)/t,.5,13);
  const miss=(.09*(1-charge*.4)+(charge>.93?.12:0))*(p.human?1:1.3+(1-p.skill)*6),ang=(Math.random()-.5)*miss,c=Math.cos(ang),s=Math.sin(ang);
  kick(p,(dx*c-dz*s)*v,vy,(dx*s+dz*c)*v);FB.lastShot=FB.t;FB.shotBy=p;
}
function aiShoot(p){const T=TEAMS[p.team],gx=PX+T.dir*HW-p.x,gz=PZ-p.z,gd=Math.hypot(gx,gz);shoot(p,.55+Math.random()*.4,gx/gd,gz/gd,0)}

// ---------- tackles / ball contact ----------
function startTackle(p,slide){
  if(p.state!=='idle'||p.tackleCD>0)return;
  p.state=slide?'slide':'tackle';p.stateT=slide?.6:.4;p.tackleCD=slide?1.5:.9;p.tackleDone=false;
  const f=fwd(p);p.lungeX=f[0];p.lungeZ=f[1];Sfx.burst(300,.12,.2);
}
function dispossess(o,p){
  ball.owner=null;ball.lastTouch=p;ball.noPick=o;ball.noPickT=.45;
  ball.vx=p.lungeX*6+(Math.random()-.5)*2;ball.vz=p.lungeZ*6+(Math.random()-.5)*2;ball.vy=1.8;
  o.state='stun';o.stateT=.6;
  if(Math.random()<.5){ball.owner=p;ball.noPick=null;ball.vx=ball.vz=ball.vy=0;p.holdT=0;if(p.team===0&&p.idx!==0)setHuman(p)}
}
function tackleContact(p,slide){
  const o=ball.owner;if(p.tackleDone||!o||o.team===p.team)return;
  if(dist2(p.x,p.z,o.x,o.z)>(slide?1.6:1.25))return;
  p.tackleDone=true;let pr=slide?.62:.5;
  const f=fwd(o);if((p.x-o.x)*f[0]+(p.z-o.z)*f[1]<0)pr+=.2;
  if(o.human)pr-=.1;if(!p.human)pr*=p.skill+.05;
  Sfx.tackle();
  if(Math.random()<pr)dispossess(o,p);else{p.state='stun';p.stateT=slide?.75:.4}
}
function take(p){ball.owner=p;ball.lastTouch=p;p.holdT=0;ball.vx=ball.vy=ball.vz=0;if(p.team===0&&p.idx!==0&&!p.human)setHuman(p)}
function pickupCheck(){
  if(ball.owner)return;
  const sp=Math.hypot(ball.vx,ball.vz);let best=null,bd=1e9;
  for(const p of ALL){
    if(p.state==='stun'||p.pickCD>0||(ball.noPick===p&&ball.noPickT>0))continue;
    const gk=p.idx===0,d=dist2(p.x,p.z,ball.x,ball.z),reach=gk?(p.state==='dive'?3.1:1.9):.82;
    if(d<reach&&ball.y<(gk?2.5:1.15)&&d<bd){bd=d;best=p}
  }
  if(!best)return;const p=best;
  if(p.idx===0){
    if(p.saveCD>0)return;p.saveCD=.5;
    if(sp<11){take(p);return}
    const pr=clamp(1.0-(sp-11)*.014,.45,.95)*(p.human?1:.9+Math.random()*.2);
    if(Math.random()<pr){
      Sfx.thump(140,.5);FB.excite=Math.max(FB.excite,.55);FB.msg2='SAVE!';FB.msg2T=1.2;
      if(sp<19)take(p);else{ball.vx=-ball.vx*.3+(Math.random()-.5)*5;ball.vz=(Math.random()-.5)*11;ball.vy=3+Math.random()*2;ball.noPick=p;ball.noPickT=.3;ball.lastTouch=p}
    }
    return;
  }
  if(sp>18){ball.vx*=-.35+(Math.random()-.5)*.6;ball.vz*=-.35+(Math.random()-.5)*.6;ball.vy=Math.abs(ball.vy)*.4+1.5;ball.noPick=p;ball.noPickT=.25;ball.lastTouch=p;Sfx.kick(10);return}
  take(p);
}

// ---------- AI ----------
function moveTo(p,tx,tz,spd){const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);if(d<.3)return;const s=Math.min(spd,d*3.5);p.wx=dx/d*s;p.wz=dz/d*s}
function computeChasers(){
  for(let t=0;t<2;t++){let best=null,bd=1e9;const bx=ball.x+ball.vx*.25,bz=ball.z+ball.vz*.25;
    for(const p of players[t]){if(p.idx===0||p.human||p.state==='stun')continue;const d=dist2(p.x,p.z,bx,bz);if(d<bd){bd=d;best=p}}chaser[t]=best}
}
function carry(p,dt,RUN,SPR){
  const T=TEAMS[p.team],dir=T.dir,goalX=PX+dir*HW;p.holdT+=dt;
  const gdx=goalX-p.x,gdz=PZ-p.z,dg=Math.hypot(gdx,gdz),[opp,od]=nearestOpp(p);
  if(p.holdT>.3&&p.shotCD<=0&&dg<24&&Math.abs(p.z-PZ)<dg*.9&&(od>1.6||dg<13)&&Math.random()<dt*(dg<14?5:2.4)){aiShoot(p);return}
  if(p.holdT>.45&&od<3.3&&Math.random()<dt*3.5){const m=bestPass(p);if(m){passTo(p,m,dist2(p.x,p.z,m.x,m.z)>28);return}}
  if(p.holdT>3.6){const m=bestPass(p);if(m)passTo(p,m,dist2(p.x,p.z,m.x,m.z)>28);else aiShoot(p);return}
  let dx=gdx/dg,dz=gdz/dg;
  if(opp&&od<5.5){const ox=opp.x-p.x,oz=opp.z-p.z,ol=Math.hypot(ox,oz)||1;if((ox*dx+oz*dz)/ol>.3){const cr=dx*oz-dz*ox,a=(cr>0?-1:1)*.9*(1.2-od/5.5),c=Math.cos(a),s=Math.sin(a);const nx=dx*c-dz*s,nz=dx*s+dz*c;dx=nx;dz=nz}}
  const sp=(od<4?SPR:RUN)*.93;p.wx=dx*sp;p.wz=dz*sp;p.sprinting=od<4;
}
function aiField(p,dt){
  const T=TEAMS[p.team],dir=T.dir,o=ball.owner,has=o&&o.team===p.team,RUN=5.2*p.skill,SPR=7.7*p.skill;
  if(o===p){carry(p,dt,RUN,SPR);return}
  const[,u,v]=SLOTS[p.idx],bu=((ball.x-PX)*dir)/HW;
  let tu=clamp(u+(has?.2:-.1)+bu*.38,-.9,.88);
  if(has&&p.role==='FW')tu=clamp(Math.max(tu,bu+.22+(p.idx===10?.08:0)),-.2,.88);
  let tx=PX+dir*tu*HW,tz=PZ+v*HH*(has?1.05:.8)+(ball.z-PZ)*.3+(p.role==='FW'&&has?Math.sin(FB.t*.8+p.idx*2)*7:0),spd=RUN;
  if(chaser[p.team]===p){
    if(!o){const t=clamp(dist2(p.x,p.z,ball.x,ball.z)/SPR,0,1.2);tx=ball.x+ball.vx*t*.8;tz=ball.z+ball.vz*t*.8;spd=SPR}
    else if(!has){tx=o.x+o.vx*.3;tz=o.z+o.vz*.3;spd=SPR*.98;if(dist2(p.x,p.z,o.x,o.z)<1.35&&p.tackleCD<=0&&Math.random()<dt*3)startTackle(p,false)}
  }
  moveTo(p,tx,tz,spd);p.sprinting=spd>RUN;
}
function gkThink(p,dt){
  const T=TEAMS[p.team],dir=T.dir,ownX=PX-dir*HW,o=ball.owner;
  if(o===p){p.holdT+=dt;
    if(p.holdT>1.1){let best=null,bs=-1e9;for(const m of players[p.team]){if(m===p)continue;let open=9;for(const q of players[1-p.team])open=Math.min(open,dist2(q.x,q.z,m.x,m.z));const sc=((m.x-p.x)*dir)*.05-Math.abs(m.z-PZ)*.01+Math.min(open,8)*.4;if(sc>bs){bs=sc;best=m}}
      if(best)passTo(p,best,true);else kick(p,dir*14,8,0)}
    return}
  const speed=Math.hypot(ball.vx,ball.vz);
  let tx=ownX+dir*2.2,tz=PZ+clamp((ball.z-PZ)*.3,-GW*.8,GW*.8),spd=4.6;
  if(!o&&speed>7&&ball.vx*(-dir)>0){
    const t=(ownX-ball.x)/ball.vx;
    if(t>0&&t<1.1){const zp=ball.z+ball.vz*t,yp=ball.y+ball.vy*t-4.9*t*t;
      if(Math.abs(zp-PZ)<GW+.8&&yp<GH+.6&&yp>-.5){tx=ownX+dir*.7;tz=zp;spd=8.5;
        if(t<.5&&p.state==='idle'&&Math.abs(zp-p.z)>1.2){p.state='dive';p.stateT=.7;p.diveDir=Math.sign(zp-p.z)}}}
  }else if(!o){
    const d=dist2(p.x,p.z,ball.x,ball.z),[,od]=(()=>{let b=1e9;for(const q of players[1-p.team])b=Math.min(b,dist2(q.x,q.z,ball.x,ball.z));return[0,b]})();
    if(Math.abs(ball.x-ownX)<15&&Math.abs(ball.z-PZ)<13&&speed<7&&d<10&&od>d*.8){tx=ball.x;tz=ball.z;spd=6.8}
  }
  moveTo(p,tx,tz,spd);
}

// ---------- human control ----------
function humanThink(p,dt){
  const k=Input.keys;
  let ix=(k.has('KeyD')||k.has('ArrowRight')?1:0)-(k.has('KeyA')||k.has('ArrowLeft')?1:0)+Pad.mx;
  let iy=(k.has('KeyW')||k.has('ArrowUp')?1:0)-(k.has('KeyS')||k.has('ArrowDown')?1:0)+Pad.my;
  const m0=Math.hypot(ix,iy);if(m0>1){ix/=m0;iy/=m0}
  const cy=FB.camYaw||0,fx=-Math.sin(cy),fz=-Math.cos(cy),rx=Math.cos(cy),rz=-Math.sin(cy);
  const mx=rx*ix+fx*iy,mz=rz*ix+fz*iy,mag=Math.min(1,Math.hypot(mx,mz));
  p.inMag=mag;
  const spr=(k.has('ShiftLeft')||k.has('ShiftRight'))&&mag>.25&&p.stam>.03&&!p.tired;
  const hasBall=ball.owner===p,sp=(spr?8.1:5.4)*(hasBall?.93:1)*mag;
  if(mag>.1){p.wx=mx/mag*sp;p.wz=mz/mag*sp}
  p.sprinting=spr;
  if(FB.cam===2)p.yaw=cy;else if(mag>.15)setYawToward(p,mx,mz,dt,hasBall?10:13);
  const f=fwd(p);p.aim=mag>.3?[mx/mag,mz/mag]:f;p.lat=ix;
}
function humanActions(dt){ // once per rendered frame
  const p=human;if(!p||FB.state!=='play'){if(p)p.charge=0;return}
  const prs=Input.pressed,k=Input.keys,hasBall=ball.owner===p,aim=p.aim||fwd(p);
  if(p.state==='stun')return;
  if(prs.has('KeyQ'))manualSwitch();
  if(prs.has('KeyJ')||prs.has('Space')){
    if(hasBall){const m=bestPass(p,aim[0],aim[1]);if(m)passTo(p,m,false);else kick(p,aim[0]*14,.5,aim[1]*14)}else startTackle(p,false)}
  if(prs.has('KeyL')){
    if(hasBall){const m=bestPass(p,aim[0],aim[1]);if(m)passTo(p,m,true);else kick(p,aim[0]*12,9,aim[1]*12)}else manualSwitch()}
  const kd=k.has('KeyK');
  if(ball.owner===p){
    if(kd)p.charge=Math.min(1,p.charge+dt/.95);
    else if(p.charge>0){const c=Math.max(.34,p.charge);p.charge=0;shoot(p,c,aim[0],aim[1],p.lat)}
  }else{p.charge=0;if(prs.has('KeyK'))startTackle(p,true)}
  // passing assist marker
  if(ball.owner===p){const m=bestPass(p,aim[0],aim[1]);FB.passTarget=m}else FB.passTarget=null;
}
function manualSwitch(){let best=null,bd=1e9;const bx=ball.x,bz=ball.z;for(const p of players[0]){if(p.idx===0||p===human)continue;const d=dist2(p.x,p.z,bx,bz);if(d<bd){bd=d;best=p}}if(best)setHuman(best)}
let swT=0;
function autoSwitch(dt){
  if(FB.state!=='play')return;swT-=dt;if(swT>0)return;swT=.3;
  const o=ball.owner;if(o&&o.team===0){if(o!==human&&o.idx!==0)setHuman(o);return}
  let best=null,bd=1e9;const bx=ball.x+ball.vx*.3,bz=ball.z+ball.vz*.3;
  for(const p of players[0]){if(p.idx===0||p.state==='stun')continue;const d=dist2(p.x,p.z,bx,bz);if(d<bd){bd=d;best=p}}
  if(best&&best!==human&&bd<dist2(human.x,human.z,bx,bz)-2.2)setHuman(best);
}

// ---------- integration ----------
function integrate(p,dt){
  if(p.stateT>0){p.stateT-=dt;if(p.stateT<=0){p.state='idle'}}
  p.pickCD=Math.max(0,p.pickCD-dt);p.tackleCD=Math.max(0,p.tackleCD-dt);p.shotCD=Math.max(0,p.shotCD-dt);p.saveCD=Math.max(0,p.saveCD-dt);p.kickAnim+=dt;
  let wx=p.wx,wz=p.wz,acc=24;
  if(p.state==='tackle'){wx=p.lungeX*6.8;wz=p.lungeZ*6.8;acc=70;tackleContact(p,false)}
  else if(p.state==='slide'){const s=2+8*(p.stateT/.6);wx=p.lungeX*s;wz=p.lungeZ*s;acc=45;tackleContact(p,true)}
  else if(p.state==='stun'||p.state==='celebrate'){wx=wz=0;acc=14}
  else if(p.state==='dive'){wx=0;wz=p.diveDir*(p.stateT>.35?7.5:1.5);acc=70}
  let ax=wx-p.vx,az=wz-p.vz;const al=Math.hypot(ax,az),md=acc*dt;if(al>md){ax*=md/al;az*=md/al}
  p.vx+=ax;p.vz+=az;p.x+=p.vx*dt;p.z+=p.vz*dt;
  p.x=clamp(p.x,PX-HW-4,PX+HW+4);p.z=clamp(p.z,PZ-HH-4,PZ+HH+4);
  const sp=Math.hypot(p.vx,p.vz);p.phase+=sp*dt*1.15;p.speed=sp;
  if(!p.human&&p.state==='idle'){if(sp>.5&&(p.wx||p.wz))setYawToward(p,p.vx,p.vz,dt,11);else if(!ball.owner||ball.owner!==p)setYawToward(p,ball.x-p.x,ball.z-p.z,dt,4)}
  if(p.state==='slide'||p.state==='tackle'){}
  // stamina
  if(p.sprinting&&sp>5.5){p.stam=Math.max(0,p.stam-dt*.24);if(p.stam<=0)p.tired=true}else{p.stam=Math.min(1,p.stam+dt*.12);if(p.tired&&p.stam>.25)p.tired=false}
}
function separation(){
  for(let i=0;i<ALL.length;i++)for(let j=i+1;j<ALL.length;j++){const a=ALL[i],b=ALL[j];const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
    if(d<.65&&d>.001){const ov=(.65-d)/2,nx=dx/d,nz=dz/d;a.x-=nx*ov;a.z-=nz*ov;b.x+=nx*ov;b.z+=nz*ov}}
}

// ---------- ball ----------
function ballStep(dt){
  if(ball.noPickT>0)ball.noPickT-=dt;
  const o=ball.owner;
  if(o){
    if(o.state==='stun'&&FB.state==='play'){ball.owner=null;ball.vx=o.vx*.6;ball.vz=o.vz*.6;ball.vy=1.2;ball.noPick=o;ball.noPickT=.3;return}
    const f=fwd(o),sp=Math.hypot(o.vx,o.vz),off=.52+.035*sp,tx=o.x+f[0]*off,tz=o.z+f[1]*off,k=Math.min(1,dt*22);
    ball.x+=(tx-ball.x)*k;ball.z+=(tz-ball.z)*k;ball.y=BR+Math.abs(Math.sin(o.phase*.9))*.07*Math.min(1,sp/4);
    ball.vx=o.vx;ball.vz=o.vz;ball.vy=0;return}
  if(FB.state==='restart'||FB.state==='kickoff')return;
  ball.vy-=9.8*dt;ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;ball.z+=ball.vz*dt;
  if(ball.y<BR){ball.y=BR;if(ball.vy<-1.2){ball.vy=-ball.vy*.58;ball.vx*=.92;ball.vz*=.92;if(ball.vy>2.5)Sfx.thump(220,.1)}else ball.vy=0}
  const onG=ball.y<=BR+.01,dr=onG?Math.exp(-.5*dt):Math.exp(-.05*dt);ball.vx*=dr;ball.vz*=dr;
  if(onG&&Math.hypot(ball.vx,ball.vz)<.12){ball.vx=ball.vz=0}
  for(const s of[-1,1]){
    const gx=PX+s*HW;
    for(const zz of[-GW,GW]){const dx=ball.x-gx,dz=ball.z-(PZ+zz),d=Math.hypot(dx,dz);
      if(d<BR+.06&&ball.y<GH){const nx=dx/d,nz=dz/d,vn=ball.vx*nx+ball.vz*nz;if(vn<0){ball.vx-=1.6*vn*nx;ball.vz-=1.6*vn*nz;ball.x=gx+nx*(BR+.07);ball.z=PZ+zz+nz*(BR+.07);Sfx.thump(520,.45);Sfx.burst(3000,.1,.3,'highpass');FB.excite=Math.max(FB.excite,.7);FB.msg2='OFF THE POST!';FB.msg2T=1.3}}}
    if(Math.abs(ball.x-gx)<BR+.06&&Math.abs(ball.z-PZ)<GW&&Math.abs(ball.y-GH)<BR+.06){
      if(ball.y>=GH&&ball.vy<0){ball.vy*=-.6;ball.y=GH+BR+.07}else if(ball.y<GH&&ball.vy>0){ball.vy*=-.6;ball.y=GH-BR-.07}
      ball.vx*=.7;Sfx.thump(520,.45);FB.excite=Math.max(FB.excite,.7);FB.msg2='CROSSBAR!';FB.msg2T=1.3}
    // net: stop the ball behind the line
    if(s>0?ball.x>gx+.05:ball.x<gx-.05){
      if(Math.abs(ball.z-PZ)<GW&&ball.y<GH&&Math.abs(ball.x-gx)>BR){
        const lim=gx+s*2.2;if(s>0?ball.x>lim:ball.x<lim){ball.x=lim;ball.vx*=-.08;ball.vz*=.3;ball.vy*=.3}
      }}
  }
  // ball spin visual
  const sp=Math.hypot(ball.vx,ball.vz);if(sp>.05){const ax=ball.vz/sp,az=-ball.vx/sp,q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(ax,0,az),sp*dt/BR);ball.q.premultiply(q)}
}
function checkGoalOut(){
  if(ball.owner)return;
  const inMouth=Math.abs(ball.z-PZ)<GW&&ball.y<GH;
  if(ball.x>PX+HW+.05&&inMouth&&!FB.goalFlag){onGoal(0);return}
  if(ball.x<PX-HW-.05&&inMouth&&!FB.goalFlag){onGoal(1);return}
  if(Math.abs(ball.x-PX)>HW+.25&&!(inMouth&&Math.abs(ball.x-PX)<HW+2.6)||Math.abs(ball.z-PZ)>HH+.25)handleOut();
}
function onGoal(team){
  FB.score[team]++;FB.state='goal';FB.stateT=4.8;FB.msg='GOAL!';FB.lastGoalTeam=team;FB.goalFlag=true;
  let sc=ball.lastTouch&&ball.lastTouch.team===team?ball.lastTouch:null;
  if(!sc){let bd=1e9;for(const p of players[team]){const d=dist2(p.x,p.z,ball.x,ball.z);if(p.idx>0&&d<bd){bd=d;sc=p}}}
  FB.scorer=sc;for(const p of players[team]){p.state='celebrate';p.stateT=4.6}
  Sfx.whistle(1);Sfx.net();FB.excite=1;
}
function handleOut(){
  const lt=ball.lastTouch?ball.lastTouch.team:1,rt=1-lt,dirR=TEAMS[rt].dir;
  let x=ball.x,z=ball.z,label='THROW-IN';
  if(Math.abs(x-PX)>HW){const side=Math.sign(x-PX);
    if(side*dirR<0){label='GOAL KICK';x=PX+side*(HW-5.5);z=PZ+(z>PZ?5:-5)}else{label='CORNER';x=PX+side*(HW-.6);z=PZ+Math.sign(z-PZ||1)*(HH-.6)}}
  else{z=PZ+Math.sign(z-PZ)*(HH-.4);x=clamp(x,PX-HW+3,PX+HW-3)}
  FB.restart={x,z,team:rt,label,gk:label==='GOAL KICK'};FB.state='restart';FB.stateT=1.4;FB.msg=label;
  ball.vx=ball.vy=ball.vz=0;ball.owner=null;ball.x=x;ball.z=z;ball.y=BR;Sfx.whistle(1);
}
function finishRestart(){
  const r=FB.restart;let taker=null,bd=1e9;
  for(const p of players[r.team]){if(r.gk?p.idx!==0:p.idx===0)continue;const d=dist2(p.x,p.z,r.x,r.z);if(d<bd){bd=d;taker=p}}
  taker.x=r.x;taker.z=r.z;taker.vx=taker.vz=0;taker.state='idle';taker.yaw=Math.atan2(-(PX-r.x),-(PZ-r.z));
  ball.x=r.x;ball.z=r.z;take(taker);FB.state='play';FB.msg='';
}
function startKickoff(kt){
  FB.goalFlag=false;FB.kickTeam=kt;FB.state='kickoff';FB.stateT=2.4;FB.msg='KICK OFF';FB.scorer=null;
  for(const p of ALL){const T=TEAMS[p.team];let[,u,v]=SLOTS[p.idx];u=Math.min(u,-.06);p.x=PX+T.dir*u*HW;p.z=PZ+v*HH;p.vx=p.vz=p.wx=p.wz=0;p.yaw=Math.atan2(-T.dir,-0);p.state='idle';p.stateT=0;p.stam=1;p.tired=false;p.charge=0;p.holdT=0}
  const k=players[kt][9],T=TEAMS[kt];k.x=PX-T.dir*.7;k.z=PZ;
  const k2=players[kt][8];k2.x=PX-T.dir*3;k2.z=PZ+4;
  ball.x=PX;ball.z=PZ;ball.y=BR;ball.vx=ball.vy=ball.vz=0;ball.owner=k;ball.lastTouch=k;k.holdT=-1.5;
  if(kt===0)setHuman(k);else if(!human)setHuman(players[0][9]);
  FB.passTarget=null;
}
function endMatch(){FB.state='full';FB.msg='FULL TIME';Sfx.whistle(3);FB.stateT=1e9;FB.ended=true}

function simStep(dt){
  FB.t+=dt;const st=FB.state;FB.stateT-=dt;
  if(st==='kickoff'){if(FB.stateT<=0){FB.state='play';FB.msg='';Sfx.whistle(1)}}
  else if(st==='goal'){if(FB.stateT<=0)startKickoff(1-FB.lastGoalTeam)}
  else if(st==='half'){if(FB.stateT<=0){FB.half=2;startKickoff(1)}}
  else if(st==='restart'){if(FB.stateT<=0)finishRestart()}
  const active=FB.state==='play';
  if(active){FB.matchT+=dt;
    if(FB.half===1&&FB.matchT>=FB.halfLen){FB.state='half';FB.stateT=3.5;FB.msg='HALF TIME';Sfx.whistle(2)}
    else if(FB.half===2&&FB.matchT>=FB.halfLen*2)endMatch();
    computeChasers()}
  for(const p of ALL){
    p.wx=p.wz=0;p.sprinting=false;
    if(active&&(p.state==='idle'||p.state==='kick')){if(p.human)humanThink(p,dt);else if(p.idx===0)gkThink(p,dt);else aiField(p,dt)}
    integrate(p,dt);
  }
  separation();ballStep(dt);
  if(active){pickupCheck();checkGoalOut()}
  autoSwitch(dt);
  FB.excite=Math.max(0,FB.excite-dt*.22);
}
