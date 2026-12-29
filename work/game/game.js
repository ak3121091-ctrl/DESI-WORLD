import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RecordingMixer} from './audio.js';
import {Daylight,normalTexture,MotionBlur} from './visual.js';

const $=id=>document.getElementById(id);
const canvas=$('world');
const mixer=new RecordingMixer(window.MAATI_AUDIO);
let renderer;
try {renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}
catch(e){$('start').innerHTML='<div class="intro"><h2>3D ग्राफिक्स उपलब्ध नहीं हैं</h2><p>किसी आधुनिक ब्राउज़र में हार्डवेयर एक्सेलेरेशन चालू करके खोलें।</p></div>';throw e;}
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.outputColorSpace=T.SRGBColorSpace; renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=1.18;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(63,1,.12,850);
scene.fog=new T.FogExp2(0xe2c9a1,.0025);
const sky=new T.Mesh(new T.SphereGeometry(720,32,18),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 uniforms:{top:{value:new T.Color(0x689ab5)},horizon:{value:new T.Color(0xf0d3a1)},night:{value:0},sunDir:{value:new T.Vector3(0,1,0)}},
 vertexShader:'varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
 fragmentShader:`uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform float night; varying vec3 p;
 float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
 void main(){vec3 d=normalize(p);float h=d.y;
 vec3 c=mix(horizon,top,smoothstep(-0.08,0.36,h));
 vec2 uv=vec2(atan(d.z,d.x)/6.283185+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5)*vec2(1400.,700.);
 vec2 cell=floor(uv);float r=hash(cell);vec2 off=fract(uv)-.5;
 float star=(1.-smoothstep(.04,.21,length(off)))*step(.992,r)*smoothstep(.08,.35,h)*night;
 c+=star*vec3(.8,.85,1.);
 c+=pow(max(0.,dot(d,sunDir)),32.)*vec3(1.,.51,.18)*(1.-night)*.7;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`
})); scene.add(sky);
const hemi=new T.HemisphereLight(0xffe8c5,0xc2a88a,2.05);scene.add(hemi);
const sun=new T.DirectionalLight(0xffdf9f,3.1);sun.position.set(-65,105,-48);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-125,right:125,top:125,bottom:-125,near:1,far:320});sun.shadow.bias=-.0004;sun.shadow.normalBias=.06;scene.add(sun);
sun.shadow.camera.updateProjectionMatrix();
const sunDisk=new T.Mesh(new T.SphereGeometry(12,20,12),new T.MeshBasicMaterial({color:0xffe7ac,fog:false}));sunDisk.position.set(-180,120,-480);scene.add(sunDisk);
let seed=77331;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
const pick=a=>a[Math.floor(rand()*a.length)], range=(a,b)=>a+rand()*(b-a);
function noiseTexture(){
 const c=document.createElement('canvas');c.width=c.height=512;let g=c.getContext('2d'),im=g.createImageData(512,512);
 for(let i=0;i<im.data.length;i+=4){let v=190+rand()*60;im.data[i]=v;im.data[i+1]=v;im.data[i+2]=v;im.data[i+3]=255;}g.putImageData(im,0,0);
 for(let i=0;i<9000;i++){let v=Math.floor(range(100,245));g.fillStyle='rgba('+v+','+v+','+v+',.25)';g.fillRect(rand()*512,rand()*512,range(1,9),range(1,4));}
 let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
const noise=noiseTexture();
const normal=normalTexture(),grainNormal=normalTexture(true);
const unitBox=new T.BoxGeometry(1,1,1), cyl=new T.CylinderGeometry(1,1,1,10), cone=new T.CylinderGeometry(.55,1,1,9), ico=new T.IcosahedronGeometry(1,1), lowIco=new T.IcosahedronGeometry(1,0);
const matte=new T.MeshStandardMaterial({roughness:.91}), textured=new T.MeshStandardMaterial({map:noise,normalMap:normal,normalScale:new T.Vector2(.38,.38),roughness:.95});
const batches=new Map(), dummy=new T.Object3D(), col=new T.Color();
function inst(geo,mat,x,y,z,sx,sy,sz,color,rx=0,ry=0,rz=0){
 let key=geo.uuid+mat.uuid; if(!batches.has(key))batches.set(key,{geo,mat,items:[]});
 dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();
 batches.get(key).items.push([dummy.matrix.clone(),color]);
}
const box=(x,y,z,a,b,c,color,rx=0,ry=0,rz=0,mat=matte)=>inst(unitBox,mat,x,y,z,a,b,c,color,rx,ry,rz);
function mesh(geo,mat,x,y,z){let m=new T.Mesh(geo,mat);m.position.set(x,y,z);scene.add(m);return m;}
function landTexture(){
 let c=document.createElement('canvas');c.width=c.height=512;let g=c.getContext('2d');
 g.fillStyle='#a29b60';g.fillRect(0,0,512,512);
 for(let i=0;i<1600;i++){
  let x=rand()*512,y=rand()*512,r=range(5,35),color=pick(['116,135,65','157,143,80','184,158,93','131,145,70']);
  for(let ox of [-512,0,512])for(let oy of [-512,0,512]){
   let xx=x+ox,yy=y+oy;if(xx+r<0||xx-r>512||yy+r<0||yy-r>512)continue;
   let grad=g.createRadialGradient(xx,yy,0,xx,yy,r);grad.addColorStop(0,'rgba('+color+',.62)');grad.addColorStop(1,'rgba('+color+',0)');
   g.fillStyle=grad;g.fillRect(xx-r,yy-r,r*2,r*2);
  }
 }
 for(let i=0;i<44000;i++){g.fillStyle=pick(['#a69c66','#8b914d','#b0a16b','#80884b']);g.globalAlpha=.35;g.fillRect(rand()*512,rand()*512,range(.5,2.5),range(.6,2));}
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(12,12);t.anisotropy=4;return t;
}
let ground=mesh(new T.PlaneGeometry(690,690),new T.MeshStandardMaterial({map:landTexture(),roughness:1}),0,0,0);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
let groundNormal=grainNormal.clone();groundNormal.repeat.set(110,110);groundNormal.needsUpdate=true;
ground.material.normalMap=groundNormal;ground.material.normalScale.set(.32,.32);
ground.material.onBeforeCompile=shader=>{
 shader.uniforms.detailMap={value:noise};
 shader.fragmentShader='uniform sampler2D detailMap;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb *= mix(0.70,1.25,texture2D(detailMap,vMapUv*9.0).r);');
};
// Roads and paths
const roadMat=new T.MeshStandardMaterial({color:0x6d6b5e,map:noise,normalMap:grainNormal,normalScale:new T.Vector2(.48,.48),roughness:.98});
function strip(x,z,w,d,y,material){let t= noise.clone();t.needsUpdate=true;t.repeat.set(w/5,d/5);let m=material.clone();m.map=t;if(m.normalMap){m.normalMap=m.normalMap.clone();m.normalMap.repeat.set(w/5,d/5);m.normalMap.needsUpdate=true;}let p=mesh(new T.PlaneGeometry(w,d),m,x,y,z);p.rotation.x=-Math.PI/2;p.receiveShadow=true;}
for(let x of [-78,0,78]){strip(x,0,10,580,.025,new T.MeshStandardMaterial({color:0xb29a6c,roughness:1}));strip(x,0,7.5,580,.045,roadMat);}
for(let z of [-78,0,78]){strip(0,z,580,10,.027,new T.MeshStandardMaterial({color:0xb29a6c,roughness:1}));strip(0,z,580,7.5,.05,roadMat);}
for(let i=-275;i<280;i+=7){if([-78,0,78].some(v=>Math.abs(i-v)<7))continue;box(0,.062,i,.09,.012,2.7,0xd6bd78);box(i,.065,0,2.7,.012,.09,0xd6bd78);}
for(let x of [-78,78])for(let i=-220;i<220;i+=10)box(x,.06,i,.075,.012,3,0xb4a577);
for(let z of [-78,78])for(let i=-220;i<220;i+=10)box(i,.06,z,3,.012,.075,0xb4a577);
// Curving waterway and bridges
function riverZ(x){return -170+Math.sin(x/48)*5+Math.sin(x/23)*1.3;}
function ribbon(points,width,y,material){
 let pos=[],uv=[],idx=[];
 for(let i=0;i<points.length;i++){
  let [x,z]=points[i];pos.push(x,y,z-width/2,x,y,z+width/2);uv.push(i/12,0,i/12,1);
  if(i<points.length-1){let a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 let m=mesh(g,material,0,0,0);m.receiveShadow=true;return m;
}
let waterLine=[];for(let x=-285;x<=285;x+=3)waterLine.push([x,riverZ(x)]);
let bankMat=new T.MeshStandardMaterial({color:0xb29b68,map:noise,roughness:1,side:T.DoubleSide});
let riverTex=noise.clone();riverTex.needsUpdate=true;riverTex.repeat.set(1,2);
let waterMat=new T.MeshStandardMaterial({color:0x59857c,map:riverTex,metalness:.22,roughness:.28,side:T.DoubleSide});
ribbon(waterLine,19,.074,bankMat);ribbon(waterLine,14,.095,waterMat);
function bridgeZ(x){return riverZ(x);}
function terrainY(x,z){
 if(![-78,0,78].some(v=>Math.abs(x-v)<4.8))return 0;
 let d=Math.abs(z-bridgeZ(x));return .24*Math.max(0,Math.min(1,(17-d)/5));
}
for(let x of [-78,0,78]){
 let z=bridgeZ(x);
 box(x,.13,z,9,.22,28,0xa89d81);
 box(x,.25,z,7.5,.025,28,0x777365);
 for(let s of [-1,1]){
  box(x+s*4.18,.76,z,.17,.14,27,0xaaa28d);
  for(let k=-13;k<=13;k+=3.25)box(x+s*4.18,.55,z+k,.23,.65,.23,0xa99e81);
 }
 for(let k=-11;k<13;k+=5)box(x,.272,z+k,.09,.012,2.1,0xd2bb83);
}
// Farm tracks beyond the village
let farmTrack=[];for(let x=-275;x<=275;x+=4)farmTrack.push([x,132+Math.sin(x/48)*4]);
ribbon(farmTrack,3.2,.032,new T.MeshStandardMaterial({color:0xb29a69,map:noise,roughness:1,side:T.DoubleSide}));
let laneMat=new T.MeshStandardMaterial({color:0xb49c72,map:noise,roughness:1,side:T.DoubleSide});
for(let [a,b,z] of [[-66,-8,40],[-66,-8,-40],[20,66,-40],[53,66,40]]){
 let pts=[];for(let x=a;x<=b;x+=1.5)pts.push([x,z+Math.sin(x*.22)*.45]);
 ribbon(pts,2.4,.034,laneMat);
}
// Distant hills and layered vegetation
for(let i=0;i<48;i++){let a=i/48*Math.PI*2,r=range(290,380);inst(ico,textured,Math.sin(a)*r,range(-13,2),Math.cos(a)*r,range(25,65),range(17,49),range(26,59),pick([0x817e58,0x74794d,0x88815b,0x72744e]),0,rand()*6,0);}
// Fields, raised boundaries, furrows and crops
const fieldColors=[0x829d39,0x9aab46,0xb19a44,0x71933a,0x8e9946,0xa88944];
const fieldRecords=[];
for(let gx=-5;gx<=5;gx++)for(let gz=-5;gz<=5;gz++){
 let x=gx*48+24,z=gz*48+24;if(Math.abs(x)<135&&Math.abs(z)<135)continue;
 if(Math.abs(z-riverZ(x))<33||Math.abs(z-132)<27)continue;
 if(Math.abs(x-128)<28&&Math.abs(z-23)<28)continue;
 if([-78,0,78].some(v=>Math.abs(x-v)<24||Math.abs(z-v)<24))continue;
 let color=pick(fieldColors);box(x,.035,z,43,.06,43,color,0,0,0,textured);
 fieldRecords.push({x,z,color});
 box(x-22,.10,z,.55,.2,45,0x8f7641);box(x,.10,z-22,45,.2,.55,0x8f7641);
 let lush=rand()>.32;
 for(let j=-20;j<=20;j+=2){box(x+j,.11,z,.20,.08,41,lush?0x617b2b:0x816837);
  if(lush)for(let k=-19;k<=19;k+=4.5){inst(lowIco,matte,x+j,.27+rand()*.12,z+k,.39,range(.25,.48),1.45,pick([color,0x789132,0x9ba848]));}
 }
}
const colliders=[];
const windowMat=new T.MeshStandardMaterial({roughness:.3,emissive:0xffb96c,emissiveIntensity:0});
const lampMat=new T.MeshStandardMaterial({color:0xf1d7a0,emissive:0xffb65e,emissiveIntensity:0});
const walls=[0xd6ad71,0xd6b58b,0xb98859,0xe0c49a,0xc6865c,0xc8ad86,0xbcb48f];
const roofs=[0x995237,0xa55637,0x784e37,0xb15d3c,0x8e6040];
function house(x,z,w,d,h,flat=false){
 let wall=pick(walls),roof=pick(roofs);
 colliders.push({x,z,w:w+.5,d:d+.5});
 box(x,.18,z,w+.7,.36,d+.7,0x826b4b);
 box(x,h/2+.3,z,w,h,d,wall,0,0,0,textured);
 box(x,.62,z,w+.06,.42,d+.06,0x947451);
 if(flat){
  box(x,h+.39,z,w+.5,.26,d+.5,0x9e8667);
  for(let s of [-1,1]){box(x+s*w/2,h+.69,z,.17,.55,d+.25,wall);box(x,h+.69,z+s*d/2,w,.55,.17,wall);}
  if(rand()>.45){inst(cyl,matte,x+w*.25,h+.99,z-d*.2,.52,1.15,.52,0x364546);box(x-w*.2,h+.6,z,1.3,.23,1.2,0x9f825a);}
 }else{
  let rise=1.35,angle=Math.atan2(rise,d/2+.35),len=Math.hypot(d/2+.35,rise);
  // Solid gable ends
  for(let s of [-1,1]){
   box(x+s*(w/2-.04),h+.5,z,.12,.45,d,wall);
   for(let k=0;k<5;k++){let width=d*(1-k/5);box(x+s*(w/2-.04),h+.64+k*.25,z,.13,.27,width,wall);}
   box(x,h+.45+rise/2,z+s*(d/4+.17),w+.8,.18,len,roof,s*angle);
   for(let k=0;k<4;k++){let off=(k+.5)/4;box(x,h+.52+rise*(1-off),z+s*(d/2+.35)*off,w+.85,.055,.07,0x794831,s*angle);}
  }
  box(x,h+.52+rise,z,w+.9,.2,.25,roof);
 }
 // Front and back windows, door and awning
 for(let s of [-1,1]){
  let zz=z+s*(d/2+.045);
  for(let a of [-.29,.29]){
   box(x+w*a,1.95,zz,1.02,1.05,.12,0x5e4935);
   box(x+w*a,1.98,zz+s*.075,.78,.78,.06,0x394c4a,0,0,0,windowMat);
   box(x+w*a,1.98,zz+s*.12,.055,.82,.04,0xb08b56);
   box(x+w*a,1.42,zz+s*.12,1.15,.12,.27,0x9d7950);
  }
 }
 box(x,1.26,z+d/2+.07,1.02,2.04,.14,0x62482f);
 box(x,2.37,z+d/2+.10,1.3,.15,.23,0x76573d);
 box(x+.31,1.28,z+d/2+.16,.09,.09,.08,0xd0ac60);
 box(x,.23,z+d/2+.6,1.6,.22,1.15,0x9b8466);
 for(let s of [-1,1]){
  let xx=x+s*(w/2+.04);
  for(let dz of [-d*.25,d*.25]){
   box(xx,1.95,z+dz,.12,1.04,1.02,0x5e4935);
   box(xx+s*.075,1.98,z+dz,.06,.76,.78,0x394c4a,0,0,0,windowMat);
   box(xx+s*.12,1.98,z+dz,.04,.8,.055,0xb08b56);
   box(xx+s*.12,1.42,z+dz,.27,.12,1.15,0x9d7950);
  }
  box(x,h+.13,z+s*(d/2+.035),w+.08,.16,.13,0xb69062);
 }
 // Small exposed bricks along the lower plaster
 for(let j=0;j<5;j++){
  let bx=x-w/2+.4+j*(w-.8)/5;
  box(bx,.77+rand()*.18,z+d/2+.025,.3+rand()*.27,.11,.05,0xa27d55);
 }
 if(rand()<.65){
  let bx=w/2+1.05,bz=d/2+1.3;
  for(let s of [-1,1]){
   box(x+s*bx,.34,z,.18,.68,bz*2,0xa48157);
   box(x+s*bx,.70,z,.24,.10,bz*2+.12,0xc19c6a);
  }
  box(x,.34,z-bz,bx*2,.68,.18,0xa48157);
  box(x,.70,z-bz,bx*2+.15,.1,.24,0xc19c6a);
 }
}
for(let x=-110;x<=110;x+=20)for(let z=-110;z<=110;z+=20){
 if([-78,0,78].some(v=>Math.abs(x-v)<10||Math.abs(z-v)<10))continue;
 if(Math.abs(x-8)<9&&Math.abs(z-36)<12)continue;
 house(x+range(-1,1),z+range(-1,1),range(6,9.3),range(5.5,8.5),range(2.7,4.1),rand()<.38);
}
for(let x of [-14,14])for(let z of [-58,-38,-18,18,58]){
 if(x===14&&z===18)continue;
 if((x===-14&&(z===18||z===-38))||(x===14&&z===-18))continue;
 house(x,z,range(6,8),range(5.5,7),range(2.8,3.8),rand()<.4);
}
// Courtyard shrine and water tower
box(48,.35,-15,13,.7,11,0xa38a62);
box(48,2.2,-15,8,3.7,7,0xd0a36a,0,0,0,textured);
box(48,1.9,-11.42,1.8,2.7,.12,0x60442b);
for(let i=0;i<6;i++){let w=7-i*.88;box(48,4.25+i*.74,-15,w,.75,w, i%2?0xb97b40:0xd79c53);}
inst(cone,matte,48,9,-15,.32,1,.32,0xd6ae60);
colliders.push({x:48,z:-15,w:13,d:11});
for(let a of [-1,1])for(let b of [-1,1])box(-59+a*1.6,3.5,-15+b*1.6,.28,7,.28,0x62675e);
for(let h of [2,4,6])for(let s of [-1,1]){box(-59,h,-15+s*1.6,3.5,.14,.14,0x62675e);box(-59+s*1.6,h,-15,.14,.14,3.5,0x62675e);}
inst(cyl,matte,-59,8.1,-15,2.6,2.7,2.6,0x879386);
inst(cone,matte,-59,9.6,-15,2.6,.5,2.6,0x69776e);
colliders.push({x:-59,z:-15,w:6,d:6});
function sign(text,x,y,z,bg){
 let c=document.createElement('canvas');c.width=512;c.height=128;let g=c.getContext('2d');
 g.fillStyle=bg;g.fillRect(0,0,512,128);g.strokeStyle='#e8c98b';g.lineWidth=5;g.strokeRect(7,7,498,114);
 g.fillStyle='#fff0c8';g.textAlign='center';g.textBaseline='middle';g.font="bold 51px 'Nirmala UI', sans-serif";g.fillText(text,256,66,480);
 let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
 let m=mesh(new T.PlaneGeometry(3.8,.95),new T.MeshStandardMaterial({map:t,roughness:.9,side:T.DoubleSide}),x,y,z);m.castShadow=true;return m;
}
// Village gateway
for(let x of [-5.3,5.3]){
 box(x,.32,-12,1.4,.64,1.4,0xa1845d);
 box(x,2.85,-12,.77,5.3,.77,0xc09861,0,0,0,textured);
 for(let y of [1,4.8,5.4])box(x,y,-12,1,.22,1,0xad7847);
}
box(0,5.75,-12,11.8,.78,.94,0xb78148);
box(0,6.22,-12,12.5,.22,1.25,0x95613e);
for(let x of [-5.3,5.3])colliders.push({x,z:-12,w:1.1,d:1.1});
let gateSign=sign('रामपुर  •  स्वागत है',0,5.72,-11.50,'#775135');gateSign.scale.set(2,.62,1);
let rearSign=sign('रामपुर  •  स्वागत है',0,5.72,-12.50,'#775135');rearSign.rotation.y=Math.PI;rearSign.scale.set(2,.62,1);
// School courtyard east of the village
strip(128,10,4,21,.036,new T.MeshStandardMaterial({color:0xb29b74,roughness:1}));
box(128,.08,26,25,.15,20,0xa99872,0,0,0,textured);
box(128,2.2,31,22,4.2,6.4,0xd0a471,0,0,0,textured);
box(128,4.42,31,23,.27,7.2,0xa36642);
box(128,4.63,31,22.7,.18,6.9,0xb47c50);
box(128,3.75,27.2,22.5,.19,1.6,0xa96c43);
for(let x=118;x<=138;x+=4){
 box(x,1.92,26.55,.21,3.7,.21,0xb58553);
 box(x,2.12,27.74,1.7,1.45,.12,0x5f513b);
 box(x,2.15,27.65,1.39,1.17,.07,0x405351);
 box(x,2.15,27.60,.07,1.2,.06,0xb99a65);
}
box(128,1.4,27.65,1.4,2.5,.13,0x765434);
for(let x of [115.6,140.4]){box(x,.54,26,.22,1.08,20,0x9d8259);box(x,1.12,26,.32,.12,20,0xb59667);}
for(let x of [120.6,135.4]){box(x,.54,16,9.7,1.08,.22,0x9d8259);box(x,1.12,16,9.7,.12,.32,0xb59667);}
colliders.push({x:128,z:31,w:22,d:6.4});
for(let x of [115.6,140.4])colliders.push({x,z:26,w:.25,d:20});
for(let x of [120.6,135.4])colliders.push({x,z:16,w:9.7,d:.25});
sign('राजकीय विद्यालय',128,4.05,26.36,'#765438').rotation.y=Math.PI;
inst(cyl,matte,128,.22,20,.48,.4,.48,0x9b8b6b);
inst(cyl,matte,128,2.8,20,.045,5.4,.045,0x8d8b76);
for(let [j,color] of [0xe58c3e,0xe8ddc1,0x548343].entries())box(128.62,5.07-j*.16,20,1.2,.16,.035,color);
// Roadside bus shelter
for(let x of [-10.6,-7.6])for(let z of [-53.2,-51.2])box(x,1.38,z,.12,2.76,.12,0x686e61);
box(-9.1,2.8,-52.2,3.6,.18,2.6,0x667e73);
box(-9.1,.66,-52.6,2.6,.16,.55,0x886747);
for(let x of [-10,-8.2])box(x,.32,-52.6,.14,.64,.44,0x6c6148);
sign('बस स्टॉप',-9.1,2.45,-50.88,'#476457');
// Market awnings and produce stands
for(let [x,z,txt] of [[-14,18,'गाँव बाज़ार'],[14,-18,'चाय घर'],[-14,-38,'अनाज मंडी']]){
 for(let a of [-1,1])for(let b of [-1,1])box(x+a*1.8,1.5,z+b*1.1,.1,3,.1,0x785638);
 for(let j=0;j<10;j++)box(x-1.8+j*.4,3.02,z,.405,.13,2.7,j%2?0xe3c593:0xb45636);
 box(x,.9,z,3.4,.18,1.8,0x88623c);
 for(let j=0;j<12;j++)inst(lowIco,matte,x+range(-1.45,1.45),1.1+rand()*.12,z+range(-.6,.6),.19,.17,.19,pick([0xb9a13b,0xb05a31,0x71953a]));
 sign(txt,x,2.55,z+1.37,'#774128');
}
// Each home has an open doorway and a bed that can be reached on foot.
const homes=[];
for(let owner=0;owner<3;owner++){
 let origin=[[0,43],[-8,56],[8,-34]][owner],spot=null;
 for(let radius=12;radius<=72&&!spot;radius+=4)for(let k=0;k<24&&!spot;k++){
  let a=k*Math.PI/12,x=Math.round(origin[0]+Math.cos(a)*radius),z=Math.round(origin[1]+Math.sin(a)*radius);
  if(nearRoad(x,z,9.5))continue;
  if(colliders.some(c=>Math.abs(x-c.x)<3.7+c.w/2&&Math.abs(z-c.z)<4.3+c.d/2))continue;
  if(homes.some(c=>Math.abs(x-c.x)<9&&Math.abs(z-c.z)<10))continue;
  if([[-14,18],[14,-18],[-14,-38],[19,10],[41,41]].some(([u,v])=>Math.hypot(x-u,z-v)<9))continue;
  spot={x,z,owner};
 }
 if(!spot)continue;
 let {x,z}=spot;homes.push(spot);
 box(x,.075,z,6.5,.15,7.5,0xa68a65);
 box(x,.16,z,5.8,.06,6.8,0xc2a67b);
 box(x,1.58,z-3.4,6,2.9,.22,0xd1aa76,0,0,0,textured);
 for(let s of [-1,1]){
  box(x+s*2.9,1.58,z,.22,2.9,6.8,0xd1aa76,0,0,0,textured);
  box(x+s*1.95,1.58,z+3.4,2.1,2.9,.22,0xd1aa76,0,0,0,textured);
  colliders.push({x:x+s*2.9,z,w:.25,d:6.8},{x:x+s*1.95,z:z+3.4,w:2.1,d:.25});
 }
 colliders.push({x,z:z-3.4,w:6,d:.25});
 box(x,2.83,z+3.4,1.8,.39,.22,0xb88e5e);
 box(x,3.10,z,6.6,.25,7.6,0x985638);
 for(let s of [-1,1]){
  box(x+s*3.03,1.95,z+.15,.12,1.2,1.3,0x665039);
  box(x+s*3.10,1.95,z+.15,.07,.94,1.02,0x435453,0,0,0,windowMat);
 }
 for(let s of [-1,1])box(x,3.43,z+s*1.85,6.8,.16,4.1,0xa65b3a,s*.16);
 box(x,3.77,z,6.8,.14,.25,0x845038);
 let bx=x-1.55,bz=z-1.45;
 box(bx,.46,bz,1.45,.23,2.18,0x745039);
 for(let dx of [-.56,.56])for(let dz of [-.88,.88])box(bx+dx,.29,bz+dz,.14,.38,.14,0x60432e);
 box(bx,.65,bz,1.35,.19,2.04,0xe0c8a0);
 box(bx,.79,bz-.66,1.08,.18,.42,0xf2dfbf);
 box(bx,.77,bz+.24,1.38,.10,1.42,[0x647f75,0x9a624e,0x8b7950][owner]);
 colliders.push({x:bx,z:bz,w:1.5,d:2.2});
 spot.bedX=bx;spot.bedZ=bz;spot.useX=bx+1.05;spot.useZ=bz;
 sign(['आशुतोष का घर','अंकित का घर','नितीश का घर'][owner],x,2.88,z+3.55,'#73543a').scale.set(.65,.62,1);
}
function tree(x,z,scale=1,banyan=false){
 let h=(banyan?3.9:range(2.8,4.3))*scale;
 inst(cone,matte,x,h/2,z,.25*scale,h,.25*scale,0x715038);
 let radius=(banyan?3.8:range(1.5,2.2))*scale;
 for(let j=0;j<6;j++){
  let a=j*1.047+rand()*.4,dx=Math.sin(a)*radius*.54,dz=Math.cos(a)*radius*.54;
  inst(Math.abs(x)<120&&Math.abs(z)<120?ico:lowIco,matte,x+dx,h+range(-.1,.65)*scale,z+dz,radius*.72,range(.52,.76)*radius*.65,radius*.72,pick([0x547535,0x668238,0x708b3d,0x486e35]),0,rand()*6);
 }
 inst(Math.abs(x)<120&&Math.abs(z)<120?ico:lowIco,matte,x,h+radius*.42,z,radius*.78,radius*.58,radius*.78,0x69863a);
 if(Math.abs(x)<120&&Math.abs(z)<120){
  for(let j=0;j<20;j++){
   let a=rand()*6.283,r=range(.55,1.15)*radius;
   inst(lowIco,matte,x+Math.sin(a)*r,h+range(-.3,.6)*radius,z+Math.cos(a)*r,
    radius*.28,radius*range(.16,.28),radius*.29,pick([0x66833b,0x7d9646,0x577937,0x698943]));
  }
  for(let j=0;j<3;j++){let a=j*2.094;inst(cone,matte,x+Math.sin(a)*.25,h*.7,z+Math.cos(a)*.25,.12*scale,h*.65,.12*scale,0x715038,.5*Math.cos(a),0,.5*Math.sin(a));}
 }
 if(banyan)for(let j=0;j<7;j++){let a=j*6.28/7;inst(cone,matte,x+Math.cos(a)*radius*.6,h*.51,z+Math.sin(a)*radius*.6,.065,h*.98,.065,0x806a46);}
}
tree(19,10,1.15,true);
// Low clouds above the hills
let cloudMat=new T.MeshStandardMaterial({color:0xf4dfbd,roughness:1});
for(let i=0;i<20;i++){
 let a=i*.314,r=range(210,340),x=Math.sin(a)*r,z=Math.cos(a)*r,y=range(40,70);
 for(let j=0;j<4;j++){
  let cloud=mesh(ico,cloudMat,x+j*7,y+range(-1,2),z+range(-3,3));
  cloud.scale.set(range(9,17),range(1.4,3.5),range(5,10));
 }
}
// Village benches and water pumps
for(let [x,z] of [[11,8],[-11,-8],[11,-55],[-11,55]]){
 box(x,.66,z,1.65,.14,.52,0x866140);
 for(let s of [-1,1])box(x+s*.58,.31,z,.13,.62,.42,0x685742);
 box(x,.98,z+.22,1.65,.35,.10,0x866140);
}
for(let [x,z] of [[-9,32],[9,-42]]){
 box(x,.10,z,1.15,.20,1.1,0x8d8063);
 inst(cyl,matte,x,.75,z,.12,1.3,.12,0x587366);
 box(x+.21,1.27,z,.5,.13,.15,0x587366);
 box(x-.15,1.45,z,.10,.52,.10,0x465b50,0,0,-.5);
}
// Village pond
inst(cyl,textured,41,.04,41,9,.12,6.5,0x9a8050);
let pond=mesh(new T.CircleGeometry(1,48),new T.MeshStandardMaterial({color:0x688e83,metalness:.24,roughness:.27}),41,.13,41);
pond.rotation.x=-Math.PI/2;pond.scale.set(8.4,5.9,1);pond.receiveShadow=true;
for(let i=0;i<45;i++){
 let a=rand()*Math.PI*2,x=41+Math.cos(a)*range(8.6,9.5),z=41+Math.sin(a)*range(6,7);
 inst(lowIco,matte,x,.13,z,range(.12,.38),range(.1,.25),range(.13,.38),pick([0x8c805d,0xa3936b,0x73704b]));
 if(i%3===0)for(let j=0;j<3;j++)inst(cone,matte,x+rand()*.3,.36,z+rand()*.3,.045,range(.5,1.1),.045,0x78853d);
}
function nearRoad(x,z,margin){return [-78,0,78].some(v=>Math.abs(x-v)<margin||Math.abs(z-v)<margin);}
for(let i=0;i<600;i++){
 let x=range(-270,270),z=range(-270,270);
 if(Math.abs(z-riverZ(x))<13)continue;
 if(Math.abs(x-128)<15&&Math.abs(z-23)<15)continue;
 if(homes.some(h=>Math.abs(x-h.x)<7&&Math.abs(z-h.z)<8))continue;
 if(nearRoad(x,z,6.5)||colliders.some(c=>Math.abs(x-c.x)<c.w/2+2&&Math.abs(z-c.z)<c.d/2+2))continue;
 if(Math.abs(x)<25&&Math.abs(z)<65)continue;
 tree(x,z,range(.65,1.25));
}
// Grass tufts and roadside flowers
let tuftGeo=new T.BufferGeometry(),tuftPos=[];
for(let j=0;j<5;j++){let a=j*1.2566,dx=Math.cos(a),dz=Math.sin(a);
 tuftPos.push(-dz*.07,0,dx*.07,dz*.07,0,-dx*.07,dx*.26,.34+(j%3)*.07,dz*.26);
}
tuftGeo.setAttribute('position',new T.Float32BufferAttribute(tuftPos,3));tuftGeo.computeVertexNormals();
let grassMat=new T.MeshStandardMaterial({roughness:1,side:T.DoubleSide});
for(let i=0;i<13500;i++){
 let x=range(-120,120),z=range(-120,120);
 if(Math.abs(z-riverZ(x))<12)continue;
 if(nearRoad(x,z,5.2)||colliders.some(c=>Math.abs(x-c.x)<c.w/2+.3&&Math.abs(z-c.z)<c.d/2+.3))continue;
 if(rand()>.62)continue;
 let s=range(.36,1.15);inst(tuftGeo,grassMat,x,.04,z,s,s,s,pick([0x88934d,0x899c4d,0x9f9e55,0x718341]),0,rand()*6);
 if(rand()<.055&&Math.abs(x)<60&&Math.abs(z)<60)inst(lowIco,matte,x,.19*s,z,.085*s,.085*s,.085*s,pick([0xd49d39,0xc2703e,0xe3bd67]));
}
// Roadside lamps, power poles and overhead cables
let wirePoints=[],streetLights=[];
function pole(x,z){
 inst(cone,matte,x,3.4,z,.13,6.8,.13,0x705b43);
 box(x,6.2,z,1.45,.12,.14,0x63543e);
 for(let s of [-1,1])inst(cyl,matte,x+s*.55,6.4,z,.09,.27,.09,0xa3a38b);
 let side=x>0?-1:1;
 box(x+side*.6,5.65,z,1.3,.10,.12,0x686c60);
 box(x+side*1.12,5.59,z,.55,.13,.27,0xe8c994,0,0,0,lampMat);
 streetLights.push({x:x+side*1.12,z,y:5.45});
}
for(let x of [-5.6,5.6]){
 for(let z=-115;z<=115;z+=23){pole(x,z);if(z<115)for(let s of [-.55,.55]){
  for(let k=0;k<8;k++){let u=k/8,v=(k+1)/8;
   wirePoints.push(x+s,6.48-Math.sin(u*Math.PI)*.65,z+23*u,x+s,6.48-Math.sin(v*Math.PI)*.65,z+23*v);
  }
 }}
}
let wg=new T.BufferGeometry();wg.setAttribute('position',new T.Float32BufferAttribute(wirePoints,3));
scene.add(new T.LineSegments(wg,new T.LineBasicMaterial({color:0x51483b})));
for(let {geo,mat,items} of batches.values()){
 let chunks=new Map();
 for(let item of items){let e=item[0].elements,k=Math.floor(e[12]/75)+','+Math.floor(e[14]/75);if(!chunks.has(k))chunks.set(k,[]);chunks.get(k).push(item);}
 for(let group of chunks.values()){
  let im=new T.InstancedMesh(geo,mat,group.length);
  group.forEach(([m,c],i)=>{im.setMatrixAt(i,m);im.setColorAt(i,col.setHex(c));});
  im.castShadow=true;im.receiveShadow=true;scene.add(im);
 }
}
function solid(geo,color,parent,x=0,y=0,z=0,opts={}){
 let m=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.78,...opts}));
 m.position.set(x,y,z);parent.add(m);m.castShadow=false;m.receiveShadow=true;return m;
}
function part(parent,color,x,y,z,a,b,c,opts={}){let m=solid(unitBox,color,parent,x,y,z,opts);m.scale.set(a,b,c);return m;}
let glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;
let glowCtx=glowCanvas.getContext('2d'),grad=glowCtx.createRadialGradient(64,64,3,64,64,64);
grad.addColorStop(0,'rgba(255,255,255,.95)');grad.addColorStop(.55,'rgba(255,255,255,.5)');grad.addColorStop(1,'rgba(255,255,255,0)');
glowCtx.fillStyle=grad;glowCtx.fillRect(0,0,128,128);const glowTexture=new T.CanvasTexture(glowCanvas);
function blob(parent,r1,r2){
 let m=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({map:glowTexture,color:0x171710,transparent:true,opacity:.65,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
 m.rotation.x=-Math.PI/2;m.scale.set(r1,r2,1);parent.add(m);return m;
}
const characters=[
 {name:'आशुतोष',shirt:0xb86236,pants:0x384a51,skin:0x9f6946,spawn:[0,43]},
 {name:'अंकित',shirt:0x476b72,pants:0x454139,skin:0xad7651,spawn:[-8,56]},
 {name:'नितीश',shirt:0x8d8052,pants:0x343e45,skin:0x986341,spawn:[8,-34]}
];
function person(shirt,pants,skin){
 let root=new T.Group();scene.add(root);let sh=blob(root,.43,.32);sh.position.y=.08;
 let body=new T.Group();root.add(body);
 let torso=solid(new T.CylinderGeometry(.29,.23,.62,10),shirt,body,0,1.14,0);torso.scale.z=.63;
 part(body,shirt,0,1.42,-.01,.29,.1,.22);
 solid(new T.SphereGeometry(.20,12,10),skin,body,0,1.67,-.015);
 solid(new T.SphereGeometry(.204,12,8,0,Math.PI*2,0,Math.PI*.53),0x28251e,body,0,1.73,-.005);
 for(let s of [-1,1])solid(new T.SphereGeometry(.061,8,6),skin,body,s*.194,1.66,0);
 solid(new T.SphereGeometry(.063,8,6),skin,body,0,1.65,-.19);
 part(body,skin,0,1.44,0,.19,.18,.18);
 let arms=[],legs=[];
 for(let s of [-1,1]){
  let arm=new T.Group();body.add(arm);arm.position.set(s*.33,1.4,0);
  solid(new T.CylinderGeometry(.102,.086,.36,8),shirt,arm,0,-.17,0);
  solid(new T.CylinderGeometry(.072,.059,.26,8),skin,arm,0,-.43,0);arms.push(arm);
  let leg=new T.Group();body.add(leg);leg.position.set(s*.14,.85,0);
  solid(new T.CylinderGeometry(.12,.094,.72,8),pants,leg,0,-.36,0);
  let shoe=solid(new RoundedBoxGeometry(1,1,1,2,.14),0x332c22,leg,0,-.78,-.07);shoe.scale.set(.23,.15,.41);legs.push(leg);
 }
 return {root,body,arms,legs};
}
const players=characters.map(c=>({...person(c.shirt,c.pants,c.skin),x:c.spawn[0],z:c.spawn[1],yaw:0,car:null,energy:100}));
function carModel(color){
 let root=new T.Group();scene.add(root);let sh=blob(root,1.05,2.05);sh.position.y=.085;
 let body=new T.Group();root.add(body);
 part(body,0x33332d,0,.43,0,1.64,.22,3.55);
 let shell=solid(new RoundedBoxGeometry(1,1,1,3,.12),color,body,0,.71,0,{metalness:.35,roughness:.3});shell.scale.set(1.75,.47,3.65);
 let cab=solid(new RoundedBoxGeometry(1,1,1,2,.10),color,body,0,1.03,.14,{metalness:.25,roughness:.35});cab.scale.set(1.52,.53,1.85);
 part(body,0x374c50,0,1.22,-.80,1.34,.43,.055,{metalness:.25,roughness:.25}).rotation.x=-.23;
 part(body,0x374c50,0,1.22,1.08,1.32,.39,.05).rotation.x=.24;
 for(let s of [-1,1]){
  part(body,0x3d5051,s*.766,1.24,.12,.035,.35,1.48);
  part(body,color,s*.79,1.24,.15,.045,.4,.085);
  part(body,color,s*.93,.99,-.65,.24,.14,.23);
  part(body,0xffe0a0,s*.56,.77,-1.84,.42,.20,.05,{emissive:0xffddaa,emissiveIntensity:.1});
  part(body,0x9e2b1d,s*.58,.75,1.84,.37,.19,.05,{emissive:0xb51b0c,emissiveIntensity:.12});
 }
 let kits={sport:new T.Group(),rally:new T.Group()};body.add(kits.sport,kits.rally);
 for(let s of [-1,1]){
  part(kits.sport,color,s*.88,.48,0,.15,.18,3.3);
  part(kits.sport,0x303536,s*.56,1.05,1.55,.09,.36,.12);
  part(kits.rally,0x404841,s*.91,.54,0,.18,.22,3.2);
  part(kits.rally,0x555c4c,s*.87,.80,-1.15,.22,.18,.95);
  part(kits.rally,0x555c4c,s*.87,.80,1.15,.22,.18,.95);
 }
 part(kits.sport,0x343a39,0,1.24,1.58,1.9,.10,.38);
 part(kits.sport,color,0,.49,-1.87,1.92,.18,.27);
 part(kits.rally,0x4b5047,0,.55,-1.89,1.9,.25,.24);
 kits.sport.visible=kits.rally.visible=false;
 let paint=[];body.traverse(o=>{if(o.isMesh&&o.material.color.getHex()===color)paint.push(o.material);});
 let glow=new T.Mesh(new T.PlaneGeometry(2.7,4.8),new T.MeshBasicMaterial({map:glowTexture,transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending,color:0x20aaff}));
 glow.rotation.x=-Math.PI/2;glow.position.y=.11;glow.visible=false;root.add(glow);
 let wheels=[];
 for(let x of [-.88,.88])for(let z of [-1.18,1.18]){
  let wh=new T.Group();root.add(wh);wh.position.set(x,.38,z);
  let tire=solid(new T.CylinderGeometry(.33,.33,.22,14),0x262724,wh);tire.rotation.z=Math.PI/2;
  let hub=solid(new T.CylinderGeometry(.16,.16,.235,10),0x8a8980,wh);hub.rotation.z=Math.PI/2;wheels.push(wh);
 }
 return {root,body,wheels,kits,glow,paint,color,rideHeight:0,kit:'stock',neon:false,neonColor:0x20aaff,bounce:0,bounceV:0,roll:0,pitch:0,x:0,z:0,yaw:0,speed:0,driver:null};
}
const cars=[];
for(let [x,z,yaw,color] of [[2,28,0,0xc4b395],[-2,-25,Math.PI,0x9e5035],[76,15,0,0x668488],[-76,40,Math.PI,0xaaa282],[2,-70,0,0x8d9275],[32,2,Math.PI/2,0xb59a53],[-38,-2,-Math.PI/2,0x637781]]){
 let c=carModel(color);Object.assign(c,{x,z,yaw});cars.push(c);
}
for(let [x,z,yaw,color,axis,lane] of [[-2,85,Math.PI,0x9b5c40,0,-2],[2,-120,0,0x687e79,0,2],[100,76,Math.PI/2,0xaca17c,1,76]]){
 let c=carModel(color);Object.assign(c,{x,z,yaw,traffic:{axis,lane}});cars.push(c);
}
const npcs=[];
for(let i=0;i<22;i++){
 let p=person(pick([0x9d673e,0x7d8652,0x9b794b,0x52716e,0x9c594c]),0x4c493b,0xa3714e);
 let side=pick([-1,1]),axis=pick([0,1]),v=pick([-78,0,78]),u=range(-95,95);
 npcs.push({...p,axis,v,u,side,phase:rand()*6,speed:range(.6,1.25)});
}
// Mission markers
const missions=[
 {title:'बाज़ार की पेटी',text:'बाज़ार से चोरी की पेटी उठाएँ।',x:-14,z:20,who:0,action:'पेटी उठाएँ',reward:250},
 {title:'पेटी पहुँचाएँ',text:'पेटी को पश्चिमी चौक तक पहुँचाएँ। गाड़ी के लिए E दबाएँ।',x:-78,z:-38,who:0,action:'पेटी पहुँचाएँ',reward:700},
 {title:'दूसरा रास्ता',text:'अंकित बनकर अनाज मंडी से अगली पेटी लें।',x:-14,z:-38,who:1,action:'पेटी उठाएँ',reward:300},
 {title:'तालाब की राह',text:'पेटी को पूर्वी चौक तक पहुँचाएँ।',x:78,z:38,who:1,action:'पेटी पहुँचाएँ',reward:850},
 {title:'आखिरी खेप',text:'नितीश बनकर मंदिर के पास रखी पेटी लें।',x:40,z:-13,who:2,action:'पेटी उठाएँ',reward:450},
 {title:'वापसी',text:'आखिरी पेटी को गाँव के बीच पहुँचाएँ।',x:15,z:10,who:2,action:'पेटी पहुँचाएँ',reward:1200}
];
let marker=new T.Group();scene.add(marker);
let ring=new T.Mesh(new T.RingGeometry(1.15,1.48,48),new T.MeshBasicMaterial({color:0xffce60,side:T.DoubleSide,transparent:true,opacity:.95,depthWrite:false}));
ring.rotation.x=-Math.PI/2;ring.position.y=.15;marker.add(ring);
let beam=new T.Mesh(new T.CylinderGeometry(.75,.75,4.5,32,1,true),new T.MeshBasicMaterial({color:0xffca56,transparent:true,opacity:.13,side:T.DoubleSide,depthWrite:false}));
beam.position.y=2.3;marker.add(beam);
let diamond=solid(new T.OctahedronGeometry(.38),0xffcf57,marker,0,4.8,0,{emissive:0x805214});
let waypointMark=new T.Group();scene.add(waypointMark);waypointMark.visible=false;
let wpRing=new T.Mesh(new T.RingGeometry(1,1.3,40),new T.MeshBasicMaterial({color:0x83d9e6,side:T.DoubleSide,transparent:true,opacity:.9}));
wpRing.rotation.x=-Math.PI/2;wpRing.position.y=.16;waypointMark.add(wpRing);
let wpBeam=new T.Mesh(new T.CylinderGeometry(.36,.36,5,20,1,true),new T.MeshBasicMaterial({color:0x83d9e6,transparent:true,opacity:.17,side:T.DoubleSide,depthWrite:false}));
wpBeam.position.y=2.5;waypointMark.add(wpBeam);
let mission=0,active=0,money=0,heat=0,quiet=0,started=false,paused=false,toastUntil=0;
const keys=new Set();let camYaw=0,camPitch=.13,drag=false,dragX=0,dragY=0,locked=false;
let cameraMode='rear',modal='',waypoint=null,alertUntil=0,warningClock=0,arrestTime=0;
const modes=['rear','first','front'],modeNames={rear:'रियर कैमरा',first:'फर्स्ट पर्सन',front:'फ्रंट कैमरा'};
function setCamera(mode){
 cameraMode=mode;if(mode!=='first')camPitch=Math.max(.04,camPitch);$('modeTag').textContent=modeNames[mode];
 document.querySelectorAll('[data-camera]').forEach(b=>b.classList.toggle('selected',b.dataset.camera===mode));
}
setCamera('rear');
document.querySelectorAll('[data-camera]').forEach(b=>b.onclick=()=>setCamera(b.dataset.camera));
let muted=false,raining=false;
$('volume').oninput=e=>mixer.setVolume(Number(e.target.value)/100,muted);
$('muteBtn').onclick=()=>{muted=!muted;mixer.setVolume(Number($('volume').value)/100,muted);$('muteBtn').textContent=muted?'आवाज़ चालू करें':'म्यूट करें';};
$('rainBtn').onclick=()=>{raining=!raining;$('rainBtn').textContent=raining?'बारिश चालू':'बारिश बंद';setRain(raining);};
document.querySelectorAll('[data-sound]').forEach(input=>input.onchange=async()=>{
 let file=input.files[0],kind=input.dataset.sound;if(!file)return;
 let ok=await mixer.importFile(kind,file);$('soundStatus').textContent=ok?'फ़ाइल जोड़ी गई · '+file.name:'यह ऑडियो फ़ाइल नहीं खुल सकी।';
});
function policeWarning(){
 $('policeAlert').textContent='⚠ पुलिस आ गई है! रुक जाओ, आपको गिरफ्तार किया जा सकता है।';
 $('policeAlert').classList.remove('hidden');alertUntil=performance.now()+6500;warningClock=0;
 mixer.once('voice',null,.85);
}
let police=[];
for(let i=0;i<3;i++){
 let c=carModel(0xddd9c8);part(c.root,0x333b4a,0,.78,0,1.79,.17,3.45);
 let red=part(c.root,0xc44d35,-.29,1.36,.1,.39,.17,.25,{emissive:0xa62913});
 let blue=part(c.root,0x2f7cb6,.29,1.36,.1,.39,.17,.25,{emissive:0x185ea3});
 c.root.visible=false;police.push({...c,red,blue});
}
function toast(t){$('toast').textContent=t;$('toast').classList.remove('hidden');toastUntil=performance.now()+3400;}
function updateMission(){
 let m=missions[mission];
 $('missionTitle').textContent=m?m.title:'सभी मिशन पूरे';
 $('missionText').textContent=m?m.text:'अब गाँव में खुलकर घूम सकते हैं।';
 marker.visible=!!m;if(m)marker.position.set(m.x,0,m.z);
}
function ui(){
 $('charName').textContent=characters[active].name;
 $('cash').textContent='₹ '+money.toLocaleString('en-IN');
 $('stars').textContent='★'.repeat(heat)+'☆'.repeat(5-heat);
}
updateMission();ui();
function switchPlayer(i){
 if(i===active)return;
 active=i;camYaw=players[i].yaw;ui();toast(characters[i].name+' चुने गए');
}
function collide(x,z,r){
 if(Math.abs(x)>280||Math.abs(z)>280)return true;
 if(Math.abs(z-riverZ(x))<9.5+r&&![-78,0,78].some(v=>Math.abs(x-v)<3.8-r))return true;
 return colliders.some(c=>Math.abs(x-c.x)<c.w/2+r&&Math.abs(z-c.z)<c.d/2+r);
}
function isNight(){return daylight.hour>=19.2||daylight.hour<6;}
function bedNearby(p){
 return homes.find(h=>Math.hypot(p.x-h.useX,p.z-h.useZ)<1.8);
}
function goHome(){
 let h=homes.find(h=>h.owner===active);if(!h)return;
 waypoint={x:h.x,z:h.z+4.5};openModal('');toast('घर का रास्ता नक्शे पर दिखाया गया');
}
function sleepAtHome(h){
 if(h.owner!==active){toast('अपने घर के बिस्तर पर जाएँ');return;}
 if(!isNight()){toast('रात में बिस्तर पर सो सकते हैं');return;}
 let p=players[active];openModal('sleepScreen');
 setTimeout(()=>{
  daylight.hour=6.5;daylight.lastShadow=-100;daylight.update(0,performance.now()/1000,true);
  p.energy=100;openModal('');blur.reset();toast('सुबह हो गई · ऊर्जा पूरी है');
 },2000);
}
function interact(){
 let p=players[active],m=missions[mission];
 let bed=!p.car&&bedNearby(p);if(bed){sleepAtHome(bed);return;}
 if(m&&Math.hypot(p.x-m.x,p.z-m.z)<3.5){
  if(active!==m.who){toast('इस मिशन के लिए '+characters[m.who].name+' चुनें');return;}
  money+=m.reward;heat=Math.min(5,heat+(mission%2===0?1:0));quiet=0;
  if(mission%2===0)policeWarning();
  mission++;updateMission();ui();toast('मिशन पूरा · ₹ '+m.reward);return;
 }
 if(p.car){
  let c=p.car;let x=c.x+Math.cos(c.yaw)*2,z=c.z+Math.sin(c.yaw)*2;
  if(collide(x,z,.45)){x=c.x-Math.cos(c.yaw)*2;z=c.z-Math.sin(c.yaw)*2;}
  if(collide(x,z,.45)){toast('यहाँ उतरने की जगह नहीं है');return;}
  p.x=x;p.z=z;p.car=null;c.driver=null;c.speed=0;p.root.visible=true;toast('गाड़ी से उतरे');return;
 }
 let c=cars.filter(c=>!c.driver).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
 if(c&&Math.hypot(c.x-p.x,c.z-p.z)<3.2){
  p.car=c;c.driver=p;p.root.visible=false;p.x=c.x;p.z=c.z;p.yaw=c.yaw;camYaw=c.yaw;toast('गाड़ी में बैठे');
 }else toast('पास में कोई गाड़ी या मिशन नहीं है');
}
function openModal(id){
 if(modal)$(modal).classList.add('hidden');
 modal=id;paused=!!id;keys.clear();drag=false;
 if(id){$(id).classList.remove('hidden');if(document.pointerLockElement)document.exitPointerLock();}
}
function setHelp(v){openModal(v?'help':'');}
function cycleCamera(){setCamera(modes[(modes.indexOf(cameraMode)+1)%modes.length]);toast(modeNames[cameraMode]);}
function showMap(){openModal('bigMap');drawLargeMap();}
$('mapBtn').onclick=showMap;$('closeMap').onclick=()=>openModal('');
$('settingsBtn').onclick=()=>openModal('settings');$('closeSettings').onclick=()=>openModal('');
$('worldBtn').onclick=()=>openModal('worldMenu');$('closeWorld').onclick=()=>openModal('');
$('homeRoute').onclick=goHome;
document.querySelectorAll('[data-hour]').forEach(b=>b.onclick=()=>{
 daylight.hour=Number(b.dataset.hour);daylight.lastShadow=-100;
 daylight.update(0,performance.now()/1000,true);blur.reset();
 document.querySelectorAll('[data-hour]').forEach(v=>v.classList.toggle('selected',v===b));
});
$('blurToggle').onchange=e=>{blurEnabled=e.target.checked;blur.reset();};
$('envToggle').onchange=e=>{daylight.envIntensity=e.target.checked?.48:0;scene.environmentIntensity=daylight.envIntensity;};
let garageCar=null;
function openGarage(){
 let p=players[active];garageCar=p.car||cars.filter(c=>!c.driver).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
 if(!garageCar||(!p.car&&Math.hypot(garageCar.x-p.x,garageCar.z-p.z)>4)){toast('गाड़ी के पास जाएँ या उसमें बैठें');return;}
 openModal('garageMenu');$('garageStatus').textContent='चुनी हुई गाड़ी पर बदलाव तुरंत लागू होंगे।';refreshGarage();
}
function refreshGarage(){
 if(!garageCar)return;
 document.querySelectorAll('[data-kit]').forEach(b=>b.classList.toggle('selected',b.dataset.kit===garageCar.kit));
 $('neonToggle').checked=garageCar.neon;$('neonColor').value='#'+garageCar.neonColor.toString(16).padStart(6,'0');
 $('paintColor').value='#'+garageCar.color.toString(16).padStart(6,'0');$('rideHeight').value=Math.round(garageCar.rideHeight*100);
}
function applyGarage(){
 if(!garageCar)return;
 for(let [k,v] of Object.entries(garageCar.kits))v.visible=garageCar.kit===k;
 garageCar.glow.visible=garageCar.neon;garageCar.glow.material.color.setHex(garageCar.neonColor);
}
$('garageBtn').onclick=openGarage;$('closeGarage').onclick=()=>openModal('');
document.querySelectorAll('[data-kit]').forEach(b=>b.onclick=()=>{if(garageCar){garageCar.kit=b.dataset.kit;applyGarage();refreshGarage();}});
$('neonToggle').onchange=e=>{if(garageCar){garageCar.neon=e.target.checked;applyGarage();}};
$('neonColor').oninput=e=>{if(garageCar){garageCar.neonColor=parseInt(e.target.value.slice(1),16);applyGarage();}};
$('paintColor').oninput=e=>{if(garageCar){garageCar.color=parseInt(e.target.value.slice(1),16);garageCar.paint.forEach(m=>m.color.setHex(garageCar.color));}};
$('rideHeight').oninput=e=>{if(garageCar)garageCar.rideHeight=Number(e.target.value)/100;};
$('startBtn').onclick=()=>{started=true;mixer.unlock();$('start').classList.add('hidden');$('hud').classList.remove('hidden');canvas.focus();drawMap();toast('बाज़ार की ओर जाएँ · H से मदद देखें');};
$('helpBtn').onclick=()=>setHelp(true);$('closeHelp').onclick=()=>setHelp(false);
$('fullBtn').onclick=()=>{if(!document.fullscreenElement)document.documentElement.requestFullscreen?.().catch(()=>{});else document.exitFullscreen?.();};
window.addEventListener('keydown',e=>{
 let k=e.code;if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Tab'].includes(k))e.preventDefault();
 keys.add(k);if(e.repeat)return;
 if(paused){
  if(modal==='sleepScreen')return;
  if(k==='Escape'||(k==='KeyH'&&modal==='help')||(k==='KeyM'&&modal==='bigMap')||(k==='KeyC'&&modal==='settings'))openModal('');
  return;
 }
 if(k==='KeyH'&&started){setHelp(!paused);return;}
 if(!started||paused)return;
 if(k==='KeyC')cycleCamera();
 if(k==='KeyM')showMap();
 if(k==='KeyP')openModal('worldMenu');
 if(k==='KeyV')openGarage();
 if(k==='KeyJ')goHome();
 if(k==='KeyB'&&players[active].car)mixer.once('horn',null,.65);
 if(k==='Space'&&!players[active].car&&!(players[active].vy||0)&&!(players[active].jump||0))players[active].vy=5.2;
 if(k==='Digit1'||k==='Digit2'||k==='Digit3')switchPlayer(Number(k.slice(-1))-1);
 if(k==='KeyE')interact();
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{keys.clear();drag=false;});
canvas.addEventListener('mousedown',e=>{if(!started||paused)return;drag=true;dragX=e.clientX;dragY=e.clientY;});
window.addEventListener('mouseup',()=>drag=false);
window.addEventListener('mousemove',e=>{
 if(!started||paused)return;
 let minPitch=cameraMode==='first'?-.75:.04;
 if(document.pointerLockElement===canvas){camYaw+=e.movementX*.003;camPitch=Math.max(minPitch,Math.min(.85,camPitch+e.movementY*.002));}
 else if(drag){camYaw+=(e.clientX-dragX)*.005;camPitch=Math.max(minPitch,Math.min(.85,camPitch+(e.clientY-dragY)*.004));dragX=e.clientX;dragY=e.clientY;}
});
canvas.addEventListener('dblclick',()=>{if(started&&!paused)canvas.requestPointerLock?.()?.catch?.(()=>{});});
document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement===canvas);
function angleLerp(a,b,t){return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;}
function movePlayer(p,dt,time){
 let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
 let s=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
 if(keys.has('KeyQ'))camYaw-=dt*1.7;if(keys.has('KeyR'))camYaw+=dt*1.7;
 if(p.car){
  let c=p.car,acc=f*(keys.has('ShiftLeft')?17:11);
  let brake=keys.has('Space');
  c.steer=s;
  if(brake)c.speed=Math.sign(c.speed)*Math.max(0,Math.abs(c.speed)-15*dt);
  else {c.speed+=acc*dt;c.speed*=Math.exp(-(f?0.35:1.7)*dt);}
  c.speed=Math.max(-7,Math.min(p.energy<15?12:keys.has('ShiftLeft')?27:20,c.speed));
  if(Math.abs(c.speed)>.4){c.yaw+=s*Math.min(1,Math.abs(c.speed)/5)*Math.sign(c.speed)*dt*(brake?2.8:1.55);}
  let slip=brake?s*Math.abs(c.speed)*.22:0;
  let nx=c.x+(Math.sin(c.yaw)*c.speed+Math.cos(c.yaw)*slip)*dt,nz=c.z+(-Math.cos(c.yaw)*c.speed+Math.sin(c.yaw)*slip)*dt;
  if(!collide(nx,nz,1.1)){c.x=nx;c.z=nz;}else c.speed*=-.2;
  p.x=c.x;p.z=c.z;p.yaw=c.yaw;
  camYaw=angleLerp(camYaw,c.yaw,Math.min(1,dt*2.3));
 }else{
  if(p.vy||p.jump){p.vy=(p.vy||0)-14*dt;p.jump=Math.max(0,(p.jump||0)+p.vy*dt);if(p.jump===0)p.vy=0;}
  let dx=Math.sin(camYaw)*f+Math.cos(camYaw)*s,dz=-Math.cos(camYaw)*f+Math.sin(camYaw)*s;
  let mag=Math.hypot(dx,dz);
  if(mag){dx/=mag;dz/=mag;let speed=p.energy<10?2.4:keys.has('ShiftLeft')&&p.energy>20?7:3.7;
   let nx=p.x+dx*speed*dt,nz=p.z+dz*speed*dt;
   if(!collide(nx,p.z,.35))p.x=nx;if(!collide(p.x,nz,.35))p.z=nz;
   p.yaw=angleLerp(p.yaw,Math.atan2(dx,-dz),Math.min(1,dt*12));
  }
  animatePerson(p,mag?(keys.has('ShiftLeft')?1.1:.75):0,time);
 }
}
function animatePerson(p,amount,t){
 let wave=Math.sin(t*(amount>1?13:9))*amount;
 p.legs[0].rotation.x=wave;p.legs[1].rotation.x=-wave;
 p.arms[0].rotation.x=-wave*.75;p.arms[1].rotation.x=wave*.75;
 p.body.position.y=amount?Math.abs(wave)*.035:Math.sin(t*2)*.008;
}
function syncCar(c,dt=1/60,time=0){
 c.root.position.set(c.x,terrainY(c.x,c.z),c.z);c.root.rotation.y=-c.yaw;
 let speed=Math.abs(c.speed),rough=Math.min(1,speed/13);
 let bump=(Math.sin(c.x*1.8+c.z*2.4)+Math.sin(c.z*4.1-c.x))*.012*rough;
 let step=Math.min(dt,.1),n=Math.max(1,Math.ceil(step/.02));
 for(let i=0;i<n;i++){let d=step/n;c.bounceV+=(bump-c.bounce)*95*d-c.bounceV*13*d;c.bounce+=c.bounceV*d;}
 let accel=Math.max(-1,Math.min(1,(c.speed-(c.lastSpeed||0))/Math.max(.02,dt)));c.lastSpeed=c.speed;
 c.pitch=T.MathUtils.lerp(c.pitch,accel*.045,1-Math.exp(-dt*7));
 c.roll=T.MathUtils.lerp(c.roll,-(c.steer||0)*rough*.085,1-Math.exp(-dt*6));
 c.body.position.y=c.bounce+(c.rideHeight||0);c.body.rotation.x=c.pitch;c.body.rotation.z=c.roll;
 for(let i=0;i<c.wheels.length;i++){let w=c.wheels[i];w.rotation.x-=c.speed*dt/.33;w.position.y=.38+Math.sin(c.x*2+c.z*2.5+i*1.8)*.012*rough;}
}
function updatePolice(dt,t){
 let p=players[active];
 if(heat){
  quiet+=dt;warningClock+=dt;
  let nearest=Infinity;
  police.forEach((c,i)=>{
   if(!c.root.visible){let a=i*2.1+1.1;c.x=p.x+Math.sin(a)*33;c.z=p.z+Math.cos(a)*33;c.yaw=0;c.root.visible=true;}
   let dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz);nearest=Math.min(nearest,d);
   if(d>5){let target=Math.atan2(dx,-dz);c.yaw=angleLerp(c.yaw,target,Math.min(1,dt*1.8));
    let speed=Math.min(d-4,5+heat*2.1)*dt;
    let nx=c.x+Math.sin(c.yaw)*speed,nz=c.z-Math.cos(c.yaw)*speed;
    if(!collide(nx,nz,.9)){c.x=nx;c.z=nz;}else {c.yaw+=dt*2.5;}
   }
   c.red.material.emissiveIntensity=(Math.sin(t*12+i)>0)?2:.15;
   c.blue.material.emissiveIntensity=(Math.sin(t*12+i)>0)?.15:2;syncCar(c);
  });
  if(nearest<28&&warningClock>18)policeWarning();
  if(!p.car&&nearest<6.5){arrestTime+=dt;if(arrestTime>4){
   let fine=Math.min(money,150);money-=fine;heat=0;quiet=0;arrestTime=0;
   p.x=8;p.z=-5;p.jump=0;p.vy=0;ui();toast('गिरफ्तार हुए · ₹ '+fine+' जुर्माना');
  }}else arrestTime=0;
  if(nearest<22)quiet=0;
  if(quiet>12){heat--;quiet=0;ui();toast(heat?'पुलिस पीछे छूटी':'पुलिस से बच निकले');}
 }else {arrestTime=0;for(let c of police)c.root.visible=false;}
}
const roadCoords=[-78,0,78];
const landmarks=[
 [0,-12,'रामपुर द्वार'],[-14,18,'गाँव बाज़ार'],[48,-15,'मंदिर'],
 [-59,-15,'जल टंकी'],[41,41,'तालाब'],[0,-170,'नदी पुल'],[0,132,'खेतों का रास्ता'],
 [128,23,'विद्यालय'],[-9,-52,'बस स्टॉप'],
 ...homes.map(h=>[h.x,h.z,['आशुतोष का घर','अंकित का घर','नितीश का घर'][h.owner]])
];
function routeTo(start,end){
 let pts=[start,end],projections=[];
 for(let v of roadCoords)for(let w of roadCoords)pts.push({x:v,z:w});
 for(let p of [start,end]){
  let ids=[];for(let v of roadCoords){ids.push(pts.length);pts.push({x:v,z:p.z});ids.push(pts.length);pts.push({x:p.x,z:v});}projections.push(ids);
 }
 let n=pts.length,dist=Array(n).fill(Infinity),prev=Array(n).fill(-1),used=Array(n).fill(false);dist[0]=0;
 function linked(i,j){
  if(i===0||j===0)return projections[0].includes(i===0?j:i);
  if(i===1||j===1)return projections[1].includes(i===1?j:i);
  let a=pts[i],b=pts[j];
  return (a.x===b.x&&roadCoords.includes(a.x))||(a.z===b.z&&roadCoords.includes(a.z));
 }
 for(let k=0;k<n;k++){
  let u=-1;for(let i=0;i<n;i++)if(!used[i]&&(u<0||dist[i]<dist[u]))u=i;
  if(u<0||!isFinite(dist[u])||u===1)break;used[u]=true;
  for(let j=0;j<n;j++)if(!used[j]&&linked(u,j)){
   let cost=Math.hypot(pts[u].x-pts[j].x,pts[u].z-pts[j].z);
   if(dist[u]+cost<dist[j]){dist[j]=dist[u]+cost;prev[j]=u;}
  }
 }
 if(prev[1]<0)return [start,end];
 let path=[];for(let i=1;i!==-1;i=prev[i])path.unshift(pts[i]);return path;
}
function cartography(g,w,h,cx,cz,scale,large){
 g.fillStyle='#65724b';g.fillRect(0,0,w,h);
 g.save();g.translate(w/2-cx*scale,h/2-cz*scale);g.scale(scale,scale);
 g.fillStyle='#788354';g.fillRect(-285,-285,570,570);
 for(let f of fieldRecords){
  g.fillStyle='#'+f.color.toString(16).padStart(6,'0');g.fillRect(f.x-21.5,f.z-21.5,43,43);
  if(scale>.8){g.strokeStyle='#536d3a66';g.lineWidth=.6;g.beginPath();for(let j=-19;j<21;j+=3){g.moveTo(f.x+j,f.z-20);g.lineTo(f.x+j,f.z+20);}g.stroke();}
 }
 function lines(width,color){
  g.strokeStyle=color;g.lineWidth=width;g.beginPath();
  for(let v of roadCoords){g.moveTo(v,-280);g.lineTo(v,280);g.moveTo(-280,v);g.lineTo(280,v);}g.stroke();
 }
 lines(10,'#aa9871');lines(7.5,'#77766a');
 g.strokeStyle='#c1ad7d';g.lineWidth=.65;g.setLineDash([3,4]);lines(.65,'#c1ad7d');g.setLineDash([]);
 g.strokeStyle='#a8986e';g.lineWidth=3;g.beginPath();waterLine.forEach(([x,z],i)=>i?g.lineTo(x,132+Math.sin(x/48)*4):g.moveTo(x,132+Math.sin(x/48)*4));g.stroke();
 function waterPath(width,color){g.strokeStyle=color;g.lineWidth=width;g.lineJoin='round';g.beginPath();waterLine.forEach(([x,z],i)=>i?g.lineTo(x,z):g.moveTo(x,z));g.stroke();}
 waterPath(19,'#b5a47b');waterPath(14,'#57929a');
 g.fillStyle='#57929a';g.beginPath();g.ellipse(41,41,8.4,5.9,0,0,7);g.fill();
 for(let x of roadCoords){g.fillStyle='#b4a78d';g.fillRect(x-4.5,bridgeZ(x)-14,9,28);g.fillStyle='#77766a';g.fillRect(x-3.75,bridgeZ(x)-14,7.5,28);}
 g.fillStyle='#514b39';for(let c of colliders)g.fillRect(c.x-c.w/2-.45,c.z-c.d/2-.45,c.w+.9,c.d+.9);
 g.fillStyle='#c5aa80';for(let c of colliders)g.fillRect(c.x-c.w/2,c.z-c.d/2,c.w,c.d);
 let target=waypoint||missions[mission],p=players[active];
 if(target){
  let path=routeTo({x:p.x,z:p.z},target);
  g.strokeStyle=waypoint?'#8edbe9':'#f5cf67';g.lineWidth=Math.max(1.8,3/scale);g.setLineDash([5/scale,4/scale]);g.beginPath();
  path.forEach((v,i)=>i?g.lineTo(v.x,v.z):g.moveTo(v.x,v.z));g.stroke();g.setLineDash([]);
 }
 if(large){
  g.font='bold '+Math.max(8,12/scale)+'px system-ui, Nirmala UI, sans-serif';g.textAlign='center';g.textBaseline='middle';
  let occupied=[];
  for(let [x,z,name] of landmarks){
   g.fillStyle='#f3d38b';g.beginPath();g.arc(x,z,2.2/scale,0,7);g.fill();
   let tw=g.measureText(name).width+4/scale,th=15/scale;
   let spots=[[x,z-8/scale],[x,z+9/scale],[x+tw/2+5/scale,z],[x-tw/2-5/scale,z]];
   let spot=spots.find(([a,b])=>!occupied.some(r=>Math.abs(a-r.x)<(tw+r.w)/2&&Math.abs(b-r.z)<(th+r.h)/2));
   if(!spot)continue;let [a,b]=spot;occupied.push({x:a,z:b,w:tw,h:th});
   g.lineWidth=3/scale;g.strokeStyle='#35402d';g.strokeText(name,a,b);g.fillStyle='#f6e9c4';g.fillText(name,a,b);
  }
 }
 function dot(x,z,r,color){g.fillStyle=color;g.beginPath();g.arc(x,z,r/scale,0,7);g.fill();}
 let m=missions[mission];if(m)dot(m.x,m.z,6,'#ffd35d');
 if(waypoint)dot(waypoint.x,waypoint.z,6,'#8edbe9');
 for(let c of police)if(c.root.visible)dot(c.x,c.z,5,'#ef6954');
 g.save();g.translate(p.x,p.z);g.rotate(p.yaw);g.scale(1/scale,1/scale);
 g.fillStyle='#fff6da';g.strokeStyle='#354032';g.lineWidth=2;g.beginPath();g.moveTo(0,-10);g.lineTo(-7,7);g.lineTo(0,4);g.lineTo(7,7);g.closePath();g.fill();g.stroke();g.restore();
 g.restore();
}
function drawMap(){cartography($('map').getContext('2d'),320,320,players[active].x,players[active].z,1.7,false);}
let mapView={x:0,z:0,scale:1.05},mapDrag=null;
for(let [x,z,name] of landmarks){
 let b=document.createElement('button');b.className='choice';b.textContent=name;
 b.onclick=()=>{mapView={x,z,scale:3};drawLargeMap();};$('places').appendChild(b);
}
function drawLargeMap(){
 let c=$('largeMap');cartography(c.getContext('2d'),c.width,c.height,mapView.x,mapView.z,mapView.scale,true);
}
function zoomMap(f){mapView.scale=Math.max(.8,Math.min(7,mapView.scale*f));drawLargeMap();}
$('zoomIn').onclick=()=>zoomMap(1.45);$('zoomOut').onclick=()=>zoomMap(1/1.45);
$('mapReset').onclick=()=>{mapView={x:0,z:0,scale:1.05};drawLargeMap();};
$('clearWaypoint').onclick=()=>{waypoint=null;drawLargeMap();drawMap();};
function mapPoint(e){
 let r=$('largeMap').getBoundingClientRect();return {x:(e.clientX-r.left)*1000/r.width,y:(e.clientY-r.top)*650/r.height};
}
$('largeMap').addEventListener('pointerdown',e=>{
 let p=mapPoint(e);mapDrag={...p,ox:mapView.x,oz:mapView.z,moved:false};e.currentTarget.setPointerCapture(e.pointerId);
});
$('largeMap').addEventListener('pointermove',e=>{
 if(!mapDrag)return;let p=mapPoint(e),dx=p.x-mapDrag.x,dy=p.y-mapDrag.y;
 if(Math.hypot(dx,dy)>5)mapDrag.moved=true;
 if(mapDrag.moved){mapView.x=Math.max(-280,Math.min(280,mapDrag.ox-dx/mapView.scale));mapView.z=Math.max(-280,Math.min(280,mapDrag.oz-dy/mapView.scale));drawLargeMap();}
});
$('largeMap').addEventListener('pointerup',e=>{
 if(!mapDrag)return;
 if(!mapDrag.moved){let p=mapPoint(e),x=mapView.x+(p.x-500)/mapView.scale,z=mapView.z+(p.y-325)/mapView.scale;
  if(Math.abs(x)<280&&Math.abs(z)<280){waypoint={x,z};toast('नक्शे पर निशान लगाया');drawLargeMap();drawMap();}
 }
 mapDrag=null;
});
$('largeMap').addEventListener('pointercancel',()=>mapDrag=null);
$('largeMap').addEventListener('wheel',e=>{e.preventDefault();zoomMap(e.deltaY<0?1.2:1/1.2);},{passive:false});
function resize(){
 let w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize);resize();
scene.add(camera);
let cockpit=new T.Group();camera.add(cockpit);cockpit.visible=false;
part(cockpit,0x34352e,0,-.56,-.78,1.9,.34,.56);
part(cockpit,0x49473a,0,-.40,-.89,1.85,.10,.47);
part(cockpit,0x292b26,-.48,-.31,-.65,.48,.18,.13);
for(let x of [-.61,-.39]){
 let dial=solid(new T.CircleGeometry(.075,24),0x89958a,cockpit,x,-.30,-.573);
 dial.rotation.y=Math.PI;
}
let steering=solid(new T.TorusGeometry(.20,.025,8,30),0x252821,cockpit,-.47,-.49,-.48);steering.rotation.x=-.32;
let rainCount=850,rainPos=new Float32Array(rainCount*6),drops=[];
for(let i=0;i<rainCount;i++)drops.push({x:range(-22,22),y:range(0,22),z:range(-22,22),v:range(15,22)});
let rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(rainPos,3));
let rainLines=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xb7cbd3,transparent:true,opacity:.43,depthWrite:false}));
rainLines.frustumCulled=false;rainLines.visible=false;scene.add(rainLines);
function setRain(on){
 daylight.rain=on;rainLines.visible=on;
}
function updateRain(dt){
 if(!raining)return;
 rainLines.position.set(camera.position.x,camera.position.y-6,camera.position.z);
 for(let i=0;i<rainCount;i++){
  let d=drops[i];d.y-=d.v*dt;d.x-=dt*2.5;
  if(d.y<0){d.y+=22;d.x=range(-22,22);d.z=range(-22,22);}
  let j=i*6;rainPos[j]=d.x;rainPos[j+1]=d.y;rainPos[j+2]=d.z;
  rainPos[j+3]=d.x+.035;rainPos[j+4]=d.y+.48;rainPos[j+5]=d.z;
 }
 rainGeo.attributes.position.needsUpdate=true;
}
let nextAudio=0,trafficChannels=new Set();
function updateSound(now){
 if(now<nextAudio)return;nextAudio=now+55;
 if(!started||paused){mixer.quiet();trafficChannels.clear();return;}
 mixer.listen(camera);
 let p=players[active];
 mixer.channel('birds','birds',raining?.055:.22);
 if(raining)mixer.channel('rain','rain',.40);else mixer.stop('rain');
 if(p.car){
  mixer.channel('playerEngine','engine',.35,null,Math.max(.8,Math.min(1.5,.83+Math.abs(p.car.speed)/32)));
  mixer.stop('steps');
 }else{
  mixer.stop('playerEngine');
  let walking=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some(k=>keys.has(k))&&!(p.jump>0);
  if(walking)mixer.channel('steps','steps',.36,null,keys.has('ShiftLeft')?1.35:1);else mixer.stop('steps');
 }
 let nearestTraffic=cars.map((c,i)=>({c,i,d:Math.hypot(c.x-p.x,c.z-p.z)})).filter(v=>v.c.traffic&&!v.c.driver&&v.d<65).sort((a,b)=>a.d-b.d).slice(0,2);
 let current=new Set();
 for(let {c,i} of nearestTraffic){let id='traffic'+i;current.add(id);mixer.channel(id,'engine',.27,{x:c.x,z:c.z,y:terrainY(c.x,c.z)+1},1.03);}
 for(let id of trafficChannels)if(!current.has(id))mixer.stop(id);trafficChannels=current;
 let nearest=police.filter(c=>c.root.visible).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
 if(heat&&nearest)mixer.channel('policeSiren','siren',.65,{x:nearest.x,z:nearest.z,y:1.5});else mixer.stop('policeSiren');
}
const daylight=new Daylight(renderer,scene,sky,sun,hemi,sunDisk);
daylight.cameraPosition=camera.position;
const blur=new MotionBlur(renderer);let blurEnabled=true;
const localLights=Array.from({length:3},()=>{let l=new T.PointLight(0xffbc72,0,15,2);scene.add(l);return l;});
const neonLight=new T.PointLight(0x20aaff,0,5,2);scene.add(neonLight);
const headlight=new T.SpotLight(0xffe4b5,0,28,.32,.65,1.5);scene.add(headlight,headlight.target);
const lightSites=[...streetLights,...homes.map(h=>({x:h.x,z:h.z,y:2.65}))];
let lastLightUpdate=-100;
function updateWorld(dt,now){
 daylight.update(started?dt:0,now,paused||!started);
 let h=daylight.hour,night=daylight.sky.material.uniforms.night.value;
 windowMat.emissiveIntensity=night*.75;lampMat.emissiveIntensity=night*2.8;
 if(now-lastLightUpdate>.35){
  let p=players[active],nearest=lightSites.slice().sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));
  localLights.forEach((l,i)=>{let v=nearest[i];l.position.set(v.x,v.y,v.z);l.intensity=night*16;});
  lastLightUpdate=now;
 }
 let p=players[active],near=cars.filter(c=>c.neon&&Math.hypot(c.x-p.x,c.z-p.z)<15).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0];
 if(near){neonLight.position.set(near.x,terrainY(near.x,near.z)+.22,near.z);neonLight.color.setHex(near.neonColor);neonLight.intensity=2+night*8;}else neonLight.intensity=0;
 if(p.car){
  let c=p.car,dx=Math.sin(c.yaw),dz=-Math.cos(c.yaw),y=terrainY(c.x,c.z);
  headlight.position.set(c.x+dx*1.9,y+.8,c.z+dz*1.9);
  headlight.target.position.set(c.x+dx*16,y+.05,c.z+dz*16);headlight.intensity=night*55;
 }else headlight.intensity=0;
 if(started&&!paused){
  let old=p.energy;
  if(isNight())p.energy=Math.max(0,p.energy-dt*.38);
  if(old>20&&p.energy<=20)toast('ऊर्जा कम है · J दबाकर घर जाएँ और सोएँ');
 }
 $('clock').textContent=String(Math.floor(h)).padStart(2,'0')+':'+String(Math.floor(h%1*60)).padStart(2,'0');
 $('phase').textContent=h<5.5||h>=19.5?'रात':h<9?'सुबह':h<15?'दिन':h<18?'शाम':'सूर्यास्त';
 $('energy').textContent=Math.round(p.energy)+'%';
}
let last=performance.now(),mapTick=0,quality=1,frameTime=0,frameCount=0;
function frame(now){
 requestAnimationFrame(frame);
 let elapsed=(now-last)/1000,dt=Math.min(.2,elapsed);last=now;let t=now/1000;
 frameTime+=Math.min(elapsed,1);frameCount++;
 if(frameCount>=45){
  let avg=frameTime/frameCount;
  if(avg>1/27&&quality>.68){quality=Math.max(.65,quality-.17);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6)*quality);renderer.setSize(innerWidth,innerHeight,false);}
  frameTime=0;frameCount=0;
 }
 if(started&&!paused){
  let steps=Math.max(1,Math.ceil(dt/.035));for(let j=0;j<steps;j++)movePlayer(players[active],dt/steps,t);
  updatePolice(dt,t);
 }
 for(let p of players){
  p.root.position.set(p.x,terrainY(p.x,p.z)+(p.jump||0),p.z);p.root.rotation.y=-p.yaw;p.root.visible=!p.car;
  if(p!==players[active]||!started)animatePerson(p,0,t);
 }
 for(let c of cars){
  if(c.traffic&&!c.driver&&started&&!paused){
   let v=6.5;
   if(c.traffic.axis===1){c.x+=v*dt;if(c.x>220)c.x=-220;}
   else if(c.yaw===0){c.z-=v*dt;if(c.z< -220)c.z=220;}
   else {c.z+=v*dt;if(c.z>220)c.z=-220;}
   c.speed=v;
  }
  syncCar(c,dt,t);c.root.visible=!(cameraMode==='first'&&players[active].car===c);
 }
 for(let n of npcs){
  if(started&&!paused)n.u+=n.side*n.speed*dt;
  if(n.u>110||n.u< -110){n.side*=-1;n.u=Math.max(-110,Math.min(110,n.u));}
  let x=n.axis?n.u:n.v+n.side*5.1,z=n.axis?n.v+n.side*5.1:n.u;
  n.root.position.set(x,0,z);n.root.rotation.y=n.axis?(n.side>0?-Math.PI/2:Math.PI/2):(n.side>0?Math.PI:0);
  animatePerson(n,.55,t+n.phase);
 }
 let p=players[active],dist=p.car?8.5:6.4,height=p.car?3.4:2.1,base=terrainY(p.x,p.z)+(p.jump||0);
 if(!started){camYaw=0;camPitch=.13;}
 cockpit.visible=cameraMode==='first'&&!!p.car;
 if(cameraMode==='first'){
  p.root.visible=false;
  let eye=p.car?1.35:1.65,dirX=Math.sin(camYaw),dirZ=-Math.cos(camYaw);
  camera.position.set(p.x+dirX*.12,base+eye,p.z+dirZ*.12);
  camera.lookAt(p.x+dirX*10,base+eye+Math.sin(.13-camPitch)*10,p.z+dirZ*10);
 }else{
  let front=cameraMode==='front',sign=front?-1:1;
  let cx=p.x-Math.sin(camYaw)*dist*sign,cz=p.z+Math.cos(camYaw)*dist*sign;
  for(let j=1;j<=12;j++){let f=j/12;if(collide(p.x+(cx-p.x)*f,p.z+(cz-p.z)*f,.25)){let q=Math.max(.15,(j-1)/12);cx=p.x+(cx-p.x)*q;cz=p.z+(cz-p.z)*q;break;}}
  let inHome=homes.some(h=>Math.abs(p.x-h.x)<2.8&&Math.abs(p.z-h.z)<3.3);
  camera.position.set(cx,inHome?base+2.25:base+height+Math.sin(camPitch)*dist,cz);
  if(front)camera.lookAt(p.x,base+1.2,p.z);
  else camera.lookAt(p.x+Math.sin(camYaw)*2.5,base+1.55+(.13-camPitch)*4,p.z-Math.cos(camYaw)*2.5);
 }
 sky.position.copy(camera.position);
 if(marker.visible){diamond.rotation.y=t*1.3;diamond.position.y=4.8+Math.sin(t*2.2)*.24;}
 waypointMark.visible=!!waypoint;
 if(waypoint){
  waypointMark.position.set(waypoint.x,terrainY(waypoint.x,waypoint.z),waypoint.z);
  if(started&&Math.hypot(p.x-waypoint.x,p.z-waypoint.z)<4){waypoint=null;toast('निशान तक पहुँच गए');}
 }
 if(started&&!paused){
  let m=missions[mission],near=m&&Math.hypot(p.x-m.x,p.z-m.z)<3.5;
  if(mapTick%8===0)$('distance').textContent=m?'◎ '+Math.round(Math.hypot(p.x-m.x,p.z-m.z))+' m · '+characters[m.who].name:'';
  let nearCar=cars.some(c=>!c.driver&&Math.hypot(c.x-p.x,c.z-p.z)<3.2);
  let bed=!p.car&&bedNearby(p);
  let txt=bed?(isNight()?'E · बिस्तर पर सोएँ':'बिस्तर · रात में सो सकते हैं'):near?'E · '+m.action:p.car?'E · उतरें':nearCar?'E · गाड़ी में बैठें':'';
  $('prompt').textContent=txt;$('prompt').classList.toggle('hidden',!txt);
  $('speed').classList.toggle('hidden',!p.car);if(p.car)$('speed').textContent=Math.round(Math.abs(p.car.speed)*3.6)+' km/h';
 }
 if(now>toastUntil)$('toast').classList.add('hidden');
 if(now>alertUntil)$('policeAlert').classList.add('hidden');
 updateWorld(dt,t);updateRain(paused?0:dt);updateSound(now);
 if(++mapTick%8===0)drawMap();
 let blurStrength=players[active].car?Math.min(.85,Math.max(0,(Math.abs(players[active].car.speed)-4)/22)):0;
 blur.render(scene,camera,blurEnabled&&started&&!paused&&blurStrength>.04,blurStrength);
 renderer.shadowMap.autoUpdate=false;
}
requestAnimationFrame(frame);
