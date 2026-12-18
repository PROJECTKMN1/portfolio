import * as THREE from "three";

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const NAV_SELECTOR=".site-header,.main-nav,.menu-toggle";

export class NetworkEngine{
  constructor({canvas,page="home",reducedMotion=false}){
    this.canvas=canvas;this.page=page;this.reducedMotion=reducedMotion;
    this.tier=this.getTier();this.count=this.countForTier(this.tier);this.activeCount=this.count;
    this.baseDpr=this.dprForTier(this.tier);this.qualityStep=0;this.qualityLevel=0;
    this.visible=!document.hidden;this.running=false;this.time=0;this.lastFrame=0;
    this.lastPointerAt=-100;this.pointerEnabled=false;this.scrollTarget=0;
    this.pointerNdc=new THREE.Vector2(2,2);this.pointerWorld=new THREE.Vector3(100,100,0);
    this.shockPosition=new THREE.Vector3(0,0,0);this.shockTime=-100;
    this.updaters=new Set();this.performanceFrames=0;this.performanceTotal=0;this.lastQualityStep=0;
    this.palette=this.paletteFor(page);this.currentTone=this.palette.clone();
    this._ndc3=new THREE.Vector3();this._direction=new THREE.Vector3();
    this._onResize=()=>this.resize();
    this._onVisibility=()=>{this.visible=!document.hidden;this.sync();};
    this._onContextLost=event=>{
      event.preventDefault();this.running=false;this.renderer?.setAnimationLoop(null);
      document.documentElement.classList.add("static-fallback");this.canvas.hidden=true;
    };
    this._loop=ms=>this.frame(ms);
  }
  getTier(){
    const low=(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=4)||
      (navigator.deviceMemory&&navigator.deviceMemory<=4)||
      matchMedia("(prefers-reduced-data: reduce)").matches;
    if(low)return "low";
    if(matchMedia("(max-width:640px)").matches)return "phone";
    if(matchMedia("(max-width:1024px)").matches)return "tablet";
    return "desktop";
  }
  countForTier(tier){return ({desktop:1600,tablet:900,phone:450,low:250})[tier]||250;}
  dprForTier(tier){return ({desktop:2,tablet:1.5,phone:1.5,low:1})[tier]||1;}
  paletteFor(page){
    return new THREE.Color(({home:0x8b5cf6,about:0xa78bfa,skills:0xd946ef,
      "skill-detail":0xa78bfa,projects:0x8b5cf6,"project-detail":0xd946ef,
      achievements:0xf0abfc})[page]||0x8b5cf6);
  }
  async shader(path,fallback){
    try{
      const response=await fetch(new URL((document.body.dataset.base||"")+path,location.href),{cache:"force-cache"});
      if(response.ok)return await response.text();
    }catch(_){}
    return fallback;
  }
  async init(){
    if(!this.canvas||!window.WebGLRenderingContext)throw new Error("WebGL unavailable");
    this.renderer=new THREE.WebGLRenderer({
      canvas:this.canvas,alpha:true,antialias:this.tier==="desktop",
      powerPreference:"high-performance",stencil:false,depth:true
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,this.baseDpr));
    this.renderer.setSize(innerWidth,innerHeight,false);
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.NoToneMapping;
    this.renderer.autoClear=false;

    this.bgScene=new THREE.Scene();
    this.bgCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    await this.createBackground();
    this.scene=new THREE.Scene();
    this.camera=new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.1,100);
    this.camera.position.set(0,0,21);
    this.scene.add(new THREE.AmbientLight(0xA78BFA,.5));
    const key=new THREE.PointLight(0x8B5CF6,1.25,34);key.position.set(4,5,6);this.scene.add(key);
    await this.createParticles();
    this.bindEvents();
    this.running=true;this.resize();this.render(0,0);this.sync();
    return this;
  }
  async createBackground(){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    const vertexShader=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position,1.0);}`;
    const fallback=`precision highp float;varying vec2 vUv;uniform float uTime;uniform vec2 uPointer;uniform float uPointerActive;uniform float uScroll;uniform float uOctaves;float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){if(float(i)>=uOctaves)break;v+=noise(p)*a;p*=2.03;a*=.5;}return v;}void main(){vec2 uv=vUv;uv.y+=uScroll*.3;vec3 color=mix(vec3(.027,.016,.059),vec3(.071,.031,.165),smoothstep(0.,1.,uv.y));float n=fbm(uv*3.);float b1=exp(-distance(uv,vec2(.26+sin(uTime*.02)*.025,.67)) * 4.2);float b2=exp(-distance(uv,vec2(.76,.26+cos(uTime*.02)*.02))*5.);color+=vec3(.357,.129,.714)*b1*.25*n;color+=vec3(.851,.275,.937)*b2*.12*n;float cursor=exp(-pow(distance(uv,uPointer)/.35,2.)*4.);color+=vec3(.545,.361,.965)*cursor*uPointerActive*.18;gl_FragColor=vec4(color,1.);}`;
    const fragmentShader=await this.shader("shaders/nebula.frag.glsl",fallback);
    this.bgMaterial=new THREE.ShaderMaterial({
      uniforms:{uTime:{value:0},uPointer:{value:new THREE.Vector2(.5,.5)},
        uPointerActive:{value:0},uScroll:{value:0},
        uOctaves:{value:this.tier==="low"?0:this.tier==="phone"||this.tier==="tablet"?2:3}},
      vertexShader,fragmentShader,depthTest:false,depthWrite:false
    });
    this.bgScene.add(new THREE.Mesh(geometry,this.bgMaterial));
  }
  async createParticles(){
    const positions=new Float32Array(this.count*3),sizes=new Float32Array(this.count);
    const seeds=new Float32Array(this.count),colors=new Float32Array(this.count*3),alphas=new Float32Array(this.count);
    const palette=[
      new THREE.Color("#A78BFA"),new THREE.Color("#8B5CF6"),
      new THREE.Color("#F0ABFC"),new THREE.Color("#FFFFFF")
    ];
    const visibleHeight=2*21*Math.tan(THREE.MathUtils.degToRad(45/2));
    const ySpan=visibleHeight*3;
    for(let i=0;i<this.count;i++){
      positions[i*3]=(Math.random()-.5)*18;
      positions[i*3+1]=(Math.random()-.5)*ySpan;
      positions[i*3+2]=-6+Math.random()*8;
      const roll=Math.random();
      const color=roll<.55?palette[0]:roll<.80?palette[1]:roll<.92?palette[2]:palette[3];
      colors.set([color.r,color.g,color.b],i*3);
      const bokeh=Math.random()<.08;
      sizes[i]=bokeh?4+Math.random():1.2+Math.random()*2;
      alphas[i]=bokeh?.5:.35+Math.random()*.55;
      seeds[i]=Math.random()*1000;
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
    geometry.setAttribute("aSize",new THREE.BufferAttribute(sizes,1));
    geometry.setAttribute("aSeed",new THREE.BufferAttribute(seeds,1));
    geometry.setAttribute("aColor",new THREE.BufferAttribute(colors,3));
    geometry.setAttribute("aAlpha",new THREE.BufferAttribute(alphas,1));
    const vertexFallback=`attribute float aSize;attribute float aSeed;attribute vec3 aColor;attribute float aAlpha;uniform float uTime;uniform float uPixelRatio;uniform float uScroll;uniform float uMouseStrength;uniform vec3 uMouse;uniform vec3 uShock;uniform float uShockTime;uniform float uSpeed;uniform float uBrightness;varying vec3 vColor;varying float vAlpha;void main(){vec3 p=position;float t=uTime*uSpeed;p.x+=sin(t*.12+aSeed)*.35;p.y+=cos(t*.12+aSeed*1.7)*.35;float span=52.5;p.y=mod(p.y+uScroll*span+span*.5,span)-span*.5;float d=distance(p.xy,uMouse.xy);float force=(1.-smoothstep(0.,1.6,d))*uMouseStrength;vec2 away=normalize(p.xy-uMouse.xy+vec2(.0001));p.xy+=away*force*.6;float age=uTime-uShockTime;float radius=clamp(age/.9,0.,1.)*6.;float wave=(age>=0.&&age<=.9)?1.-smoothstep(.15,.65,abs(distance(p.xy,uShock.xy)-radius)):0.;p.xy+=normalize(p.xy-uShock.xy+vec2(.0001))*wave*.8;float twinkle=.65+.35*sin(t*1.1+aSeed);vColor=aColor;vAlpha=aAlpha*twinkle*uBrightness;vec4 mv=modelViewMatrix*vec4(p,1.);gl_PointSize=aSize*uPixelRatio;gl_Position=projectionMatrix*mv;}`;
    const fragmentFallback=`varying vec3 vColor;varying float vAlpha;void main(){float d=length(gl_PointCoord-vec2(.5));float a=smoothstep(.5,.12,d);if(a<.01)discard;gl_FragColor=vec4(vColor,a*vAlpha);}`;
    const [vertexShader,fragmentShader]=await Promise.all([
      this.shader("shaders/network-points.vert.glsl",vertexFallback),
      this.shader("shaders/network-points.frag.glsl",fragmentFallback)
    ]);
    const uniforms={
      uTime:{value:0},uPixelRatio:{value:this.renderer.getPixelRatio()},
      uTint:{value:this.currentTone.clone()},uScroll:{value:0},uSpeed:{value:1},
      uBrightness:{value:1},uMouse:{value:this.pointerWorld},
      uMouseStrength:{value:0},uShock:{value:this.shockPosition},
      uShockTime:{value:-100}
    };
    const material=new THREE.ShaderMaterial({
      uniforms,vertexShader,fragmentShader,transparent:true,
      depthWrite:false,blending:THREE.AdditiveBlending
    });
    this.particles=new THREE.Points(geometry,material);
    this.scene.add(this.particles);
    this.activeCount=this.count;
  }
  bindEvents(){
    this.onPointer=event=>{
      const target=event.target;
      if(target?.closest?.(NAV_SELECTOR)){this.pointerEnabled=false;return;}
      const x=event.clientX??event.touches?.[0]?.clientX??0;
      const y=event.clientY??event.touches?.[0]?.clientY??0;
      this.pointerNdc.set(x/innerWidth*2-1,-y/innerHeight*2+1);
      this._ndc3.set(this.pointerNdc.x,this.pointerNdc.y,.5).unproject(this.camera);
      this._direction.copy(this._ndc3).sub(this.camera.position).normalize();
      const distance=-this.camera.position.z/this._direction.z;
      this.pointerWorld.copy(this.camera.position).addScaledVector(this._direction,distance);
      this.lastPointerAt=performance.now()/1000;this.pointerEnabled=true;
    };
    this.onDown=event=>{this.onPointer(event);if(!this.pointerEnabled)return;this.triggerPing(this.pointerWorld);};
    this.onClick=event=>{
      if(event.target?.closest?.(NAV_SELECTOR))return;
      if(this.pointerEnabled)this.triggerPing(this.pointerWorld);
    };
    this.onUp=()=>{};
    this.onScroll=()=>{
      const max=document.documentElement.scrollHeight-innerHeight;
      this.scrollTarget=max>0?clamp(scrollY/max,0,1):0;
    };
    this.onEffects=event=>{
      this.reducedMotion=!!event.detail?.reduced;
      if(this.reducedMotion)this.forceLowQuality();
      this.sync();
    };
    window.addEventListener("resize",this._onResize,{passive:true});
    document.addEventListener("pointermove",this.onPointer,{passive:true});
    document.addEventListener("pointerdown",this.onDown,{passive:true});
    document.addEventListener("pointerup",this.onUp,{passive:true});
    document.addEventListener("pointercancel",this.onUp,{passive:true});
    window.addEventListener("click",this.onClick,{passive:true});
    window.addEventListener("scroll",this.onScroll,{passive:true});
    window.addEventListener("portfolio:effects",this.onEffects);
    document.addEventListener("visibilitychange",this._onVisibility);
    this.canvas.addEventListener("webglcontextlost",this._onContextLost,false);
    this.onScroll();
  }
  resize(){
    if(!this.renderer)return;
    this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();
    const maxDpr=this.qualityStep>=3?1:this.qualityStep===2?1.25:this.qualityStep===1?1.5:this.baseDpr;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,maxDpr));
    this.renderer.setSize(innerWidth,innerHeight,false);
    if(this.particles)this.particles.material.uniforms.uPixelRatio.value=this.renderer.getPixelRatio();
  }
  addUpdater(fn){this.updaters.add(fn);return()=>this.updaters.delete(fn);}
  triggerPing(position=this.pointerWorld){
    this.shockPosition.copy(position);this.shockTime=this.time;
    if(this.particles){
      this.particles.material.uniforms.uShock.value.copy(position);
      this.particles.material.uniforms.uShockTime.value=this.shockTime;
    }
  }
  render(time,delta){
    this.time=time;
    const pointUniforms=this.particles?.material.uniforms;
    if(pointUniforms){
      pointUniforms.uTime.value=this.reducedMotion?0:time;
      pointUniforms.uScroll.value=this.scrollTarget;
      pointUniforms.uMouseStrength.value=this.pointerEnabled?clamp(1-(performance.now()/1000-this.lastPointerAt),0,1):0;
      pointUniforms.uPixelRatio.value=this.renderer.getPixelRatio();
    }
    if(this.bgMaterial){
      this.bgMaterial.uniforms.uTime.value=this.reducedMotion?0:time;
      this.bgMaterial.uniforms.uScroll.value=this.scrollTarget;
      this.bgMaterial.uniforms.uPointer.value.set((this.pointerNdc.x+1)*.5,(this.pointerNdc.y+1)*.5);
      this.bgMaterial.uniforms.uPointerActive.value=pointUniforms?.uMouseStrength.value||0;
    }
    const toneBySection={cyan:new THREE.Color("#8B5CF6"),blue:new THREE.Color("#A78BFA"),violet:new THREE.Color("#D946EF")};
    const sectionTone=toneBySection[document.body.dataset.tone]||this.palette;
    this.currentTone.lerp(sectionTone,1-Math.exp(-delta*2));
    if(pointUniforms)pointUniforms.uTint.value.copy(this.currentTone);
    for(const updater of this.updaters)updater({time,delta,scroll:this.scrollTarget,engine:this});
    this.renderer.clear();this.renderer.render(this.bgScene,this.bgCamera);
    this.renderer.clearDepth();this.renderer.render(this.scene,this.camera);
  }
  frame(ms){
    if(!this.running||!this.visible||document.hidden)return;
    const now=ms/1000,delta=this.lastFrame?Math.min(.05,now-this.lastFrame):1/60;
    this.lastFrame=now;
    const start=performance.now();
    this.render(now,delta);
    const elapsed=performance.now()-start;
    this.performanceTotal+=elapsed;this.performanceFrames++;
    if(this.performanceFrames>=60){
      const average=this.performanceTotal/this.performanceFrames;
      const threshold=(this.tier==="desktop"?18:22);
      if(average>threshold)this.reduceQuality();
      else if(average<12&&performance.now()-this.lastQualityStep>3000)this.restoreQuality();
      this.performanceFrames=0;this.performanceTotal=0;
    }
  }
  reduceQuality(){
    if(this.qualityStep<3){this.qualityStep++;this.resize();return;}
    if(this.qualityStep===3&&this.activeCount>100){
      this.qualityStep++;this.activeCount=Math.max(100,Math.floor(this.activeCount*.6));
      this.particles.geometry.setDrawRange(0,this.activeCount);return;
    }
    if(this.qualityStep===4&&this.bgMaterial){
      this.qualityStep++;this.bgMaterial.uniforms.uOctaves.value=0;return;
    }
  }
  restoreQuality(){
    if(this.qualityStep<=0)return;
    this.qualityStep--;
    if(this.qualityStep===3){this.activeCount=this.count;this.particles.geometry.setDrawRange(0,this.activeCount);}
    if(this.qualityStep<5)this.bgMaterial.uniforms.uOctaves.value=this.tier==="low"?0:this.tier==="tablet"||this.tier==="phone"?2:3;
    this.resize();this.lastQualityStep=performance.now();
  }
  forceLowQuality(){
    this.qualityStep=5;this.activeCount=Math.min(this.activeCount,250);
    this.particles?.geometry.setDrawRange(0,this.activeCount);
    if(this.bgMaterial)this.bgMaterial.uniforms.uOctaves.value=0;
    this.resize();
  }
  sync(){
    if(!this.renderer)return;
    const shouldAnimate=this.visible&&!document.hidden&&!this.reducedMotion&&!document.body.classList.contains("effects-reduced");
    if(shouldAnimate){this.renderer.setAnimationLoop(this._loop);}
    else{this.renderer.setAnimationLoop(null);this.render(this.time,0);}
  }
  destroy(){
    this.running=false;this.renderer?.setAnimationLoop(null);
    window.removeEventListener("resize",this._onResize);
    document.removeEventListener("pointermove",this.onPointer);
    document.removeEventListener("pointerdown",this.onDown);
    document.removeEventListener("pointerup",this.onUp);
    document.removeEventListener("pointercancel",this.onUp);
    document.removeEventListener("visibilitychange",this._onVisibility);
    window.removeEventListener("click",this.onClick);
    window.removeEventListener("scroll",this.onScroll);
    window.removeEventListener("portfolio:effects",this.onEffects);
    this.canvas.removeEventListener("webglcontextlost",this._onContextLost);
    this.updaters.clear();
    this.bgScene?.traverse(object=>{object.geometry?.dispose?.();object.material?.dispose?.();});
    this.scene?.traverse(object=>{
      object.geometry?.dispose?.();
      if(Array.isArray(object.material))object.material.forEach(material=>material.dispose?.());
      else object.material?.dispose?.();
    });
    this.renderer?.dispose();
  }
}

/** Retained for any page modules that need simple physical-device props. */
export function createNetworkDevice(THREE,type="router",color=0x8b5cf6){
  const group=new THREE.Group();
  const shell=new THREE.MeshBasicMaterial({color:0x1A0B3B});
  const edge=new THREE.MeshBasicMaterial({color});
  const add=(geometry,material,position)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...position);group.add(mesh);return mesh;};
  if(type==="switch"){
    add(new THREE.BoxGeometry(2.8,.42,1.4),shell,[0,0,0]);
    add(new THREE.BoxGeometry(2.7,.06,1.32),edge,[0,.24,0]);
  }else if(type==="server"){
    add(new THREE.BoxGeometry(1.12,2.6,.9),shell,[0,0,0]);
    for(let i=0;i<5;i++)add(new THREE.BoxGeometry(.9,.025,.72),edge,[0,-1+i*.46,.47]);
  }else{
    add(new THREE.CylinderGeometry(1.22,1.22,.43,8),shell,[0,0,0]);
    add(new THREE.CylinderGeometry(1.14,1.14,.08,8),edge,[0,.25,0]);
    add(new THREE.TorusGeometry(.78,.025,6,40),edge,[0,.3,0]);
  }
  return group;
}
