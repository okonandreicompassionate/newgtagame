// ===================== world: materials, ground shader, mesh builder =====================
const GU={uNight:{value:0},uLens:{value:[0,0,0,0,0,0]},uHole:{value:new THREE.Vector4(HOLE.x0,HOLE.z0,HOLE.x1,HOLE.z1)},uTime:{value:0}};

const mainMat=new THREE.MeshStandardMaterial({map:TX.facade,emissiveMap:TX.facadeEm,emissive:0xffffff,emissiveIntensity:0,vertexColors:true,roughness:0.55,metalness:0.12,envMapIntensity:0.85});
const shopMat=new THREE.MeshStandardMaterial({map:TX.shop,emissiveMap:TX.shopEm,emissive:0xffffff,emissiveIntensity:0.2,roughness:0.6,metalness:0.1,vertexColors:true});
const glowMat=new THREE.MeshBasicMaterial({vertexColors:true});
const lensMat=new THREE.MeshBasicMaterial({vertexColors:true});
lensMat.onBeforeCompile=sh=>{
  sh.uniforms.uLens=GU.uLens;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute float aLens;uniform float uLens[6];varying float vOn;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOn=uLens[int(aLens+0.5)];');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vOn;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=mix(0.04,7.0,vOn);');
};

const lawnMat=new THREE.MeshStandardMaterial({map:TX.grass,color:0xffffff,roughness:.95,metalness:0,vertexColors:true,envMapIntensity:.3});
// ---- ground: roads / lane paint / crosswalks / sidewalks / lamp pools, all procedural in world space
const groundMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.9,metalness:0,envMapIntensity:0.5});
groundMat.onBeforeCompile=sh=>{
  sh.uniforms.uNight=GU.uNight;sh.uniforms.uHole=GU.uHole;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>','#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>',`#include <common>
  varying vec3 vWP;uniform float uNight;uniform vec4 uHole;
  float gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}
  vec3 S(vec3 c){return pow(c,vec3(2.2));}`)
  .replace('#include <map_fragment>',`
  float gRough=0.9;vec3 gEm=vec3(0.);
  {
    vec2 p=vWP.xz;const float C=110.,RWh=7.,SWh=10.;
    if((p.y<${BAY.z1.toFixed(1)}&&p.y>${BAY.z0.toFixed(1)})||p.y<${BAY.shoreZ.toFixed(1)})discard;
    bool sandZ=p.y<${BAY.sandZ.toFixed(1)};
    vec2 m=mod(p+C*.5,C)-C*.5;float dx=abs(m.x),dz=abs(m.y);
    bool inHole=p.x>uHole.x&&p.y>uHole.y&&p.x<uHole.z&&p.y<uHole.w;
    bool roadA=dz<RWh&&!inHole&&!sandZ;   // road running along x
    bool roadB=dx<RWh&&!inHole&&!sandZ;   // road running along z
    vec3 col;
    float n1=gn(p*.7),n2=gn(p*2.9),n3=gn(p*13.);
    if(roadA||roadB){
      col=S(vec3(.2,.2,.205))*(.8+.36*n1)*(.88+.24*n2)*(.88+.24*n3);
      gRough=.82-.25*smoothstep(.55,.9,n1);
      float lat=roadA&&!roadB?m.y:m.x,lon=roadA&&!roadB?p.x:p.y;
      if(roadA&&roadB){lat=9.;lon=0.;} // intersection: no paint, slightly worn
      else{
        float al=abs(lat);
        // wheel tracks
        float tr=(1.-smoothstep(0.,.9,abs(abs(al-3.5)-.95)))*.35;
        col*=1.-tr*.35;
        // centre double yellow
        if(abs(al-.22)<.07)col=S(vec3(.95,.72,.1));
        // lane divider dashes
        if(abs(al-3.5)<.08&&fract(lon/7.)<.45)col=S(vec3(.88));
        // edge lines
        if(abs(al-6.6)<.09)col=S(vec3(.88));
        // crosswalk + stop line (distance to the crossing road along this road's axis)
        float dc=roadA?dx:dz;
        if(dc>RWh+.9&&dc<RWh+4.){float st=step(.5,fract(lat*.62));col=mix(col,S(vec3(.9)),st*.92);}
        float mm=m.x*m.y;bool appr=roadA?(mm<0.):(mm>0.);
        if(appr&&dc>RWh+4.6&&dc<RWh+5.1&&al>.5&&al<6.5)col=S(vec3(.9));
      }
      // cracks & patches
      float cr=gn(p*1.9+3.);col*=1.-.4*(1.-smoothstep(0.,.025,abs(cr-.5)));
      col*=1.-.18*smoothstep(.62,.7,gn(p*.35+9.));
    } else if(!inHole&&!sandZ&&(dx<SWh||dz<SWh)){
      float e=min(dx,dz)-RWh;
      vec2 tp=fract(p/1.5);float ln=step(tp.x,.035)+step(tp.y,.035);
      col=S(vec3(.56,.55,.53))*(.86+.28*n2)*(1.-ln*.22);
      if(e<.28)col=S(vec3(.72,.71,.69));
      gRough=.88;
    } else if(sandZ){
      col=S(vec3(.9,.8,.6))*(.9+.14*n2+.1*n3);
      float wet=1.-smoothstep(${(BAY.shoreZ).toFixed(1)},${(BAY.shoreZ+24).toFixed(1)},p.y);
      col=mix(col,S(vec3(.5,.42,.3)),wet*.85);gRough=mix(.96,.3,wet);
    } else if(inHole){
      vec2 tp=floor(p/4.);float ck=mod(tp.x+tp.y,2.);
      col=S(mix(vec3(.58,.58,.6),vec3(.66,.66,.68),ck))*(.9+.2*n3);
      vec2 tl=fract(p/4.);col*=1.-.15*(step(tl.x,.02)+step(tl.y,.02));
      gRough=.7;
    } else {
      vec2 tp=fract(p/3.);float ln=step(tp.x,.02)+step(tp.y,.02);
      col=S(vec3(.46,.45,.43))*(.85+.3*n1)*(1.-ln*.18);gRough=.92;
    }
    diffuseColor.rgb=col;
    // lamp light pools on the street at night
    if(uNight>.01&&!inHole){
      float sx=mod(p.x,C),ds=min(min(abs(sx-20.),abs(sx-55.)),abs(sx-90.));
      float lam=exp(-(ds*ds+pow(abs(m.y)-5.5,2.))/55.)*(dz<14.?1.:0.);
      float sz=mod(p.y,C),dsz=min(min(abs(sz-20.),abs(sz-55.)),abs(sz-90.));
      lam+=exp(-(dsz*dsz+pow(abs(m.x)-5.5,2.))/55.)*(dx<14.?1.:0.);
      gEm=vec3(1.,.74,.42)*lam*uNight*col*3.6;
    }
  }`)
  .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=gRough;')
  .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gEm;');
};
const ground=new THREE.Mesh(new THREE.PlaneGeometry(1800,1800),groundMat);
ground.rotation.x=-PI/2;ground.receiveShadow=true;scene.add(ground);
// ---- water (visible where the ground shader discards: the bay and the ocean)
const waterMat=new THREE.MeshStandardMaterial({color:L('#0a7d96'),roughness:.07,metalness:.05,envMapIntensity:1.7});
waterMat.onBeforeCompile=sh=>{
  sh.uniforms.uTW=GU.uTime;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWW;').replace('#include <project_vertex>','#include <project_vertex>\nvWW=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWW;uniform float uTW;').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  {vec2 w=vWW.xz;float t=uTW;
   vec2 g=vec2(cos(w.x*.31+t*1.1)*.6+cos((w.x+w.y)*.53-t*1.7)*.4+cos(w.x*1.3+w.y*.7+t*2.3)*.18,cos(w.y*.27-t*.9)*.6+cos((w.y-w.x)*.47+t*1.5)*.4+cos(w.y*1.2-w.x*.8-t*2.1)*.18);
   normal=normalize(normal+normalize((viewMatrix*vec4(g.x,0.,g.y,0.)).xyz)*.1*length(g));}`);
};
const water=new THREE.Mesh(new THREE.PlaneGeometry(3200,3200),waterMat);water.rotation.x=-PI/2;water.position.y=BAY.sea;water.receiveShadow=true;scene.add(water);

// ---- mesh builder: merges many boxes/prisms/geometries into one BufferGeometry
const WALLUV=0.015;
class MB{
  constructor(lens=false){this.p=[];this.n=[];this.u=[];this.c=[];this.i=[];this.l=lens?[]:null;this.v=0}
  vert(x,y,z,nx,ny,nz,u,v,col,lens){this.p.push(x,y,z);this.n.push(nx,ny,nz);this.u.push(u,v);this.c.push(col.r,col.g,col.b);if(this.l)this.l.push(lens||0);return this.v++}
  quad(a,b,c,d,n,uv,col,lens){
    const i=this.vert(a[0],a[1],a[2],n[0],n[1],n[2],uv[0],uv[1],col,lens);
    this.vert(b[0],b[1],b[2],n[0],n[1],n[2],uv[2],uv[1],col,lens);
    this.vert(c[0],c[1],c[2],n[0],n[1],n[2],uv[2],uv[3],col,lens);
    this.vert(d[0],d[1],d[2],n[0],n[1],n[2],uv[0],uv[3],col,lens);
    this.i.push(i,i+1,i+2,i,i+2,i+3);
  }
  tri(a,b,c,col){
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
    const i=this.vert(a[0],a[1],a[2],nx,ny,nz,WALLUV,WALLUV,col);this.vert(b[0],b[1],b[2],nx,ny,nz,WALLUV,WALLUV,col);this.vert(c[0],c[1],c[2],nx,ny,nz,WALLUV,WALLUV,col);
    this.i.push(i,i+1,i+2);
  }
  // box centred on (cx,cz), base y0.  o.ws = window scale, o.uo = u offset, o.flat = no windows, o.lens = lens id,
  // o.sides = false to skip sides, o.top = false to skip top, o.shop = UV 12m x 4.5m tiling instead of 16m x 14.4m
  box(cx,y0,cz,w,h,d,col,o={}){
    const x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2,y1=y0+h,ws=o.ws||1,uo=o.uo||0;
    const tu=o.shop?12:16*ws,tv=o.shop?4.5:14.4*ws,L=o.lens;
    const mk=(len)=>o.flat?[WALLUV,WALLUV,WALLUV,WALLUV]:[uo,0,uo+len/tu,h/tv];
    if(o.sides!==false){
      const ao=(!o.flat&&y0<1&&h>9);   // darken the lower 7m of full-height walls (contact shadow / grime)
      if(ao){
        const ym=y0+7,dark=new THREE.Color(col.r*.55,col.g*.55,col.b*.55),vm=7/tv,mk2=(len)=>[uo,0,uo+len/tu,vm],mk3=(len)=>[uo,vm,uo+len/tu,h/tv];
        const sd=(A,B,Cc,D,n,len)=>{ // lower strip gradient dark->col, upper flat
          const p0=this.vert(A[0],A[1],A[2],n[0],n[1],n[2],mk2(len)[0],mk2(len)[1],dark,L),p1=this.vert(B[0],B[1],B[2],n[0],n[1],n[2],mk2(len)[2],mk2(len)[1],dark,L);
          const p2=this.vert(B[0],ym,B[2],n[0],n[1],n[2],mk2(len)[2],vm,col,L),p3=this.vert(A[0],ym,A[2],n[0],n[1],n[2],mk2(len)[0],vm,col,L);
          this.i.push(p0,p1,p2,p0,p2,p3);
          this.quad([A[0],ym,A[2]],[B[0],ym,B[2]],[Cc[0],y1,Cc[2]],[D[0],y1,D[2]],n,mk3(len),col,L)};
        sd([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],w);
        sd([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],w);
        sd([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],d);
        sd([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],d);
      }else{
      this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],mk(w),col,L);
      this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],mk(w),col,L);
      this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],mk(d),col,L);
      this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],mk(d),col,L);
      }
    }
    if(o.top!==false)this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],[WALLUV,WALLUV,WALLUV,WALLUV],o.topCol||col,L);
  }
  // textured lawn top: world-space UVs (6m tile)
  lawn(x0,z0,x1,z1,y,col){const i=this.vert(x0,y,z1,0,1,0,x0/6,z1/6,col),j=this.vert(x1,y,z1,0,1,0,x1/6,z1/6,col),k=this.vert(x1,y,z0,0,1,0,x1/6,z0/6,col),l=this.vert(x0,y,z0,0,1,0,x0/6,z0/6,col);this.i.push(i,j,k,i,k,l)}
  // gable roof prism (ridge along x when rx else along z)
  roof(cx,y0,cz,w,d,h,col,rx=true){
    const x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2,y1=y0+h;
    if(rx){
      this.tri([x0,y0,z1],[x1,y0,z1],[x1,y1,cz],col);this.tri([x0,y0,z1],[x1,y1,cz],[x0,y1,cz],col);
      this.tri([x1,y0,z0],[x0,y0,z0],[x0,y1,cz],col);this.tri([x1,y0,z0],[x0,y1,cz],[x1,y1,cz],col);
      this.tri([x1,y0,z1],[x1,y0,z0],[x1,y1,cz],col);this.tri([x0,y0,z0],[x0,y0,z1],[x0,y1,cz],col);
    }else{
      this.tri([x1,y0,z1],[x1,y0,z0],[cx,y1,z0],col);this.tri([x1,y0,z1],[cx,y1,z0],[cx,y1,z1],col);
      this.tri([x0,y0,z0],[x0,y0,z1],[cx,y1,z1],col);this.tri([x0,y0,z0],[cx,y1,z1],[cx,y1,z0],col);
      this.tri([x0,y0,z1],[x1,y0,z1],[cx,y1,z1],col);this.tri([x1,y0,z0],[x0,y0,z0],[cx,y1,z0],col);
    }
  }
  // merge any THREE.BufferGeometry (flat uv, vertex colour)
  geo(g,m4,col,lens){
    const pa=g.attributes.position,na=g.attributes.normal,ix=g.index,nm=new THREE.Matrix3().getNormalMatrix(m4),v=new THREE.Vector3();
    const base=this.v;
    for(let k=0;k<pa.count;k++){
      v.fromBufferAttribute(pa,k).applyMatrix4(m4);const px=v.x,py=v.y,pz=v.z;
      v.fromBufferAttribute(na,k).applyMatrix3(nm).normalize();
      this.vert(px,py,pz,v.x,v.y,v.z,WALLUV,WALLUV,col,lens);
    }
    if(ix)for(let k=0;k<ix.count;k++)this.i.push(base+ix.getX(k));else for(let k=0;k<pa.count;k++)this.i.push(base+k);
  }
  build(mat){
    if(!this.v)return null;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));
    if(this.l)g.setAttribute('aLens',new THREE.Float32BufferAttribute(this.l,1));
    g.setIndex(this.v>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));
    g.computeBoundingSphere();g.computeBoundingBox();
    const m=new THREE.Mesh(g,mat);return m;
  }
}
// shared primitive geometries for MB.geo
const G_CYL=new THREE.CylinderGeometry(1,1,1,10,1),G_ICO=new THREE.IcosahedronGeometry(1,1),G_BOX=new THREE.BoxGeometry(1,1,1),G_CYLHI=new THREE.CylinderGeometry(1,1,1,28,1);
const _m4=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_p=new THREE.Vector3(),_s=new THREE.Vector3();
function mat4(px,py,pz,sx,sy,sz,rx=0,ry=0,rz=0){_e.set(rx,ry,rz);_q.setFromEuler(_e);return _m4.compose(_p.set(px,py,pz),_q,_s.set(sx,sy,sz)).clone()}
function jitterCol(c,R,a=.08){const k=1+(R()-.5)*a*2;return new THREE.Color(c.r*k,c.g*k,c.b*k)}
function pickCol(arr,R){return L(arr[(R()*arr.length)|0])}
