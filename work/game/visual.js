import * as T from 'three';

// Linear, high dynamic range sky maps for image based lighting.
const phases=[
 [0,0x16233e,0x46506a,0x424f68,0x8199db,.48,.72],
 [5.3,0x263452,0x896b72,0x68596a,0xe1a08c,.7,.9],
 [6.8,0x699bb8,0xf3c992,0xe0c5a0,0xffd6a0,2.5,1.7],
 [12,0x5996c4,0xe8d6b4,0xd9c9ac,0xfff0cf,3.3,1.9],
 [16.5,0x7097b4,0xf2c487,0xe3bd90,0xffd093,3.0,1.7],
 [18.5,0x704f77,0xf59b58,0xd8936a,0xffa350,1.9,1.2],
 [19.5,0x24304c,0x79566a,0x68556a,0x9caee5,.65,.85],
 [24,0x16233e,0x46506a,0x424f68,0x8199db,.48,.72]
];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function sunlight(hour){
 let a=(hour-5.5)*Math.PI/13.5, d=new T.Vector3(Math.cos(a),Math.sin(a),-.65).normalize();
 return d;
}
function skyMap(hour){
 let i=0;while(i<phases.length-2&&hour>phases[i+1][0])i++;
 let a=phases[i],b=phases[i+1],f=clamp((hour-a[0])/(b[0]-a[0]),0,1);
 let top=new T.Color(a[1]).lerp(new T.Color(b[1]),f),horizon=new T.Color(a[2]).lerp(new T.Color(b[2]),f);
 let sun=sunlight(hour),data=new Float32Array(256*128*4),c=new T.Color();
 for(let y=0;y<128;y++)for(let x=0;x<256;x++){
  let lat=((y+.5)/128-.5)*Math.PI,lon=((x+.5)/256-.5)*Math.PI*2;
  let dy=Math.sin(lat),dx=Math.cos(lat)*Math.cos(lon),dz=Math.cos(lat)*Math.sin(lon);
  c.copy(horizon).lerp(top,clamp(dy*1.7,0,1));
  if(dy<0)c.multiplyScalar(.52);
  let dot=dx*sun.x+dy*sun.y+dz*sun.z;
  let glow=sun.y>0?Math.pow(Math.max(0,dot),700)*18+Math.pow(Math.max(0,dot),20)*1.5:0;
  let k=(y*256+x)*4;data[k]=c.r+glow;data[k+1]=c.g+glow*.72;data[k+2]=c.b+glow*.39;data[k+3]=1;
 }
 let t=new T.DataTexture(data,256,128,T.RGBAFormat,T.FloatType);
 t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.LinearSRGBColorSpace;t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
export class Daylight {
 constructor(renderer,scene,sky,sun,hemi,disk){
  Object.assign(this,{renderer,scene,sky,sun,hemi,disk});this.pmrem=new T.PMREMGenerator(renderer);
  this.maps=new Map();this.hour=8;this.lastShadow=-100;this.lastEnv='';this.envIntensity=.48;
  this.moon=new T.Mesh(disk.geometry,new T.MeshBasicMaterial({color:0xc4d4fa,fog:false}));
  this.moon.scale.setScalar(.52);scene.add(this.moon);
 }
 update(dt,time,paused=false){
  if(!paused)this.hour=(this.hour+dt/32)%24;
  let h=this.hour,i=0;while(i<phases.length-2&&h>phases[i+1][0])i++;
  let a=phases[i],b=phases[i+1],f=clamp((h-a[0])/(b[0]-a[0]),0,1);f=f*f*(3-2*f);
  const color=k=>new T.Color(a[k]).lerp(new T.Color(b[k]),f);
  this.sky.material.uniforms.top.value.copy(color(1));this.sky.material.uniforms.horizon.value.copy(color(2));
  this.scene.fog.color.copy(color(3));this.scene.fog.density=this.rain?.0055:.0025;
  if(this.rain){this.sky.material.uniforms.top.value.lerp(new T.Color(0x637e89),.65);this.sky.material.uniforms.horizon.value.lerp(new T.Color(0xb8c0ad),.65);}
  let direction=sunlight(h),night=clamp((.09-direction.y)/.25,0,1);
  let lightDir=direction.clone();if(lightDir.y<0){lightDir.y=Math.max(.12,-lightDir.y);lightDir.x*=-1;lightDir.z*=-1;lightDir.normalize();}
  this.sun.position.copy(lightDir).multiplyScalar(145);
  this.sun.color.copy(color(4));this.sun.intensity=T.MathUtils.lerp(a[5],b[5],f)*clamp(Math.abs(direction.y)/.18,0,1)*(this.rain?.4:1);
  this.hemi.intensity=T.MathUtils.lerp(a[6],b[6],f);
  this.hemi.color.copy(color(1)).lerp(new T.Color(0xffe8c5),.28);
  this.disk.visible=direction.y>0;this.disk.position.copy(this.cameraPosition||new T.Vector3()).addScaledVector(direction,510);
  this.moon.visible=direction.y<-.08;this.moon.position.copy(this.cameraPosition||new T.Vector3()).addScaledVector(direction,-510);
  if(this.sky.material.uniforms.sunDir)this.sky.material.uniforms.sunDir.value.copy(direction);
  this.disk.material.color.setHex(0xffe0a0).lerp(new T.Color(0xffa356),clamp(1-direction.y,0,1));
  if(this.sky.material.uniforms.night)this.sky.material.uniforms.night.value=night;
  let preset=[['night',0],['morning',6.8],['day',12],['evening',16.5],['sunset',18.5]]
   .reduce((best,v)=>Math.min(Math.abs(h-v[1]),24-Math.abs(h-v[1]))<best[2]?[v[0],v[1],Math.min(Math.abs(h-v[1]),24-Math.abs(h-v[1]))]:best,['night',0,Math.min(h,24-h)]);
  if(preset[0]!==this.lastEnv){
   if(!this.maps.has(preset[0])){let tex=skyMap(preset[1]),rt=this.pmrem.fromEquirectangular(tex);tex.dispose();this.maps.set(preset[0],rt);}
   this.scene.environment=this.maps.get(preset[0]).texture;this.lastEnv=preset[0];
  }
  this.scene.environmentIntensity=this.envIntensity;
  if(time-this.lastShadow>2.5){this.renderer.shadowMap.needsUpdate=true;this.lastShadow=time;}
 }
}

export function normalTexture(grain=false){
 let n=256,h=new Float32Array(n*n),seed=14871;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let mortar=!grain&&(y%32<2||((x+(Math.floor(y/32)%2)*32)%64)<2)?-.48:0;
  h[y*n+x]=random()*.19+mortar;
 }
 let data=new Uint8Array(n*n*4);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let dx=h[y*n+(x+1)%n]-h[y*n+(x+n-1)%n],dy=h[((y+1)%n)*n+x]-h[((y+n-1)%n)*n+x];
  let v=new T.Vector3(-dx*1.6,-dy*1.6,1).normalize(),k=(y*n+x)*4;
  data[k]=(v.x*.5+.5)*255;data[k+1]=(v.y*.5+.5)*255;data[k+2]=(v.z*.5+.5)*255;data[k+3]=255;
 }
  let t=new T.DataTexture(data,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
}

// Depth reprojection blur, applied to the 3D scene before the interface.
export class MotionBlur {
 constructor(renderer){
  this.renderer=renderer;this.target=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
  this.target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  this.prev=new T.Matrix4();this.vp=new T.Matrix4();this.inv=new T.Matrix4();this.initial=true;
  this.scene=new T.Scene();this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  this.mat=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{
   tColor:{value:this.target.texture},tDepth:{value:this.target.depthTexture},inverseVP:{value:this.inv},previousVP:{value:this.prev},strength:{value:0}
  },vertexShader:'varying vec2 uv0; void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`uniform sampler2D tColor; uniform sampler2D tDepth; uniform mat4 inverseVP; uniform mat4 previousVP;
  uniform float strength; varying vec2 uv0;
  void main(){
   float d=texture2D(tDepth,uv0).x;
   vec4 world=inverseVP*vec4(uv0*2.-1.,d*2.-1.,1.);world/=world.w;
   vec4 old=previousVP*world;vec2 velocity=(uv0-(old.xy/old.w*.5+.5))*strength;
   velocity=clamp(velocity,vec2(-.014),vec2(.014));
   vec4 sum=vec4(0.);float total=0.;
   for(int i=0;i<7;i++){float q=float(i)/6.-.5;float w=1.-abs(q)*.8;
    sum+=texture2D(tColor,clamp(uv0+velocity*q,vec2(0.),vec2(1.)))*w;total+=w;}
   gl_FragColor=sum/total;
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
  this.scene.add(new T.Mesh(new T.PlaneGeometry(2,2),this.mat));
 }
 render(scene,camera,enabled,strength){
  let r=this.renderer;camera.updateMatrixWorld();this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);this.inv.copy(this.vp).invert();
  if(this.initial){this.prev.copy(this.vp);this.initial=false;}
  if(enabled){
   let size=r.getDrawingBufferSize(new T.Vector2());if(this.target.width!==size.x||this.target.height!==size.y)this.target.setSize(size.x,size.y);
   this.mat.uniforms.strength.value=strength;r.setRenderTarget(this.target);r.render(scene,camera);r.setRenderTarget(null);r.render(this.scene,this.camera);
  }else r.render(scene,camera);
  this.prev.copy(this.vp);
 }
 reset(){this.initial=true;}
}
