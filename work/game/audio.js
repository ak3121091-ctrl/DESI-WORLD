// Playback of embedded, licensed field recordings.
export class RecordingMixer {
 constructor(data){this.data=data||{};this.buffers={};this.channels={};this.volume=.65;this.muted=false;this.ready=false;this.loading=false;}
 async unlock(){
  if(!this.ctx){
   let Context=window.AudioContext||window.webkitAudioContext;if(!Context)return;
   this.ctx=new Context();this.master=this.ctx.createGain();this.master.gain.value=this.volume;this.master.connect(this.ctx.destination);
  }
  if(this.ctx.state==='suspended')await this.ctx.resume().catch(()=>{});
  if(this.loading||this.ready)return;this.loading=true;
  await Promise.all(Object.entries(this.data).map(async([key,b64])=>{
   try{let s=atob(b64),bytes=new Uint8Array(s.length);for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
    this.buffers[key]=await this.ctx.decodeAudioData(bytes.buffer);
   }catch(e){console.warn('Recording unavailable',key,e);}
  }));
  this.ready=true;this.loading=false;
 }
 async importFile(kind,file){
  await this.unlock();if(!this.ctx)return false;
  try{let buffer=await this.ctx.decodeAudioData(await file.arrayBuffer());this.stopKind(kind);this.buffers[kind]=buffer;return true;}catch{return false;}
 }
 setVolume(v,muted){this.volume=v;this.muted=muted;if(this.master)this.master.gain.setTargetAtTime(muted?0:v,this.ctx.currentTime,.06);}
 stopKind(kind){for(let [id,c] of Object.entries(this.channels))if(c.kind===kind)this.stop(id);}
 stop(id){
  let c=this.channels[id];if(!c)return;
  try{c.source.stop();}catch{}c.source.disconnect();c.gain.disconnect();c.pan?.disconnect();delete this.channels[id];
 }
 channel(id,kind,volume,position=null,rate=1,loop=true){
  if(!this.ctx||!this.buffers[kind])return;
  let c=this.channels[id];
  if(!c){
   let source=this.ctx.createBufferSource(),gain=this.ctx.createGain();source.buffer=this.buffers[kind];source.loop=loop;
   if(loop){
    let d=source.buffer.duration;
    if(kind==='engine'&&d>25){source.loopStart=8;source.loopEnd=20;}
    if(kind==='birds'&&d>35){source.loopStart=5;source.loopEnd=35;}
   }
   let pan=null;
   if(position){pan=this.ctx.createPanner();pan.panningModel='HRTF';pan.distanceModel='inverse';pan.refDistance=5;pan.maxDistance=110;pan.rolloffFactor=1.2;source.connect(pan);pan.connect(gain);}
   else source.connect(gain);
   gain.connect(this.master);gain.gain.value=volume;source.playbackRate.value=rate;
   c={source,gain,pan,kind};this.channels[id]=c;
   source.onended=()=>{if(this.channels[id]===c){source.disconnect();gain.disconnect();pan?.disconnect();delete this.channels[id];}};
   source.start();
  }
  let now=this.ctx.currentTime;c.gain.gain.setTargetAtTime(Math.max(0,volume),now,.08);c.source.playbackRate.setTargetAtTime(rate,now,.1);
  if(position&&c.pan){c.pan.positionX.setTargetAtTime(position.x,now,.06);c.pan.positionY.setTargetAtTime(position.y||1,now,.06);c.pan.positionZ.setTargetAtTime(position.z,now,.06);}
 }
 once(kind,position=null,volume=.6){let id='once-'+kind;if(this.channels[id])this.stop(id);this.channel(id,kind,volume,position,1,false);}
 listen(camera){
  if(!this.ctx)return;let l=this.ctx.listener,t=this.ctx.currentTime,p=camera.position;
  let f=camera.getWorldDirection(this.direction||(this.direction=p.clone()));
  if(l.positionX){l.positionX.setTargetAtTime(p.x,t,.05);l.positionY.setTargetAtTime(p.y,t,.05);l.positionZ.setTargetAtTime(p.z,t,.05);
   l.forwardX.setTargetAtTime(f.x,t,.05);l.forwardY.setTargetAtTime(f.y,t,.05);l.forwardZ.setTargetAtTime(f.z,t,.05);
   l.upX.setTargetAtTime(0,t,.05);l.upY.setTargetAtTime(1,t,.05);l.upZ.setTargetAtTime(0,t,.05);
  }else{l.setPosition(p.x,p.y,p.z);l.setOrientation(f.x,f.y,f.z,0,1,0);}
 }
 quiet(){for(let id of Object.keys(this.channels))this.stop(id);}
}
