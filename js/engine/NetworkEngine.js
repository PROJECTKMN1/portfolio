import * as THREE from "three";

/**
 * Persistent one-canvas engine:
 * 1) full-screen purple nebula shader,
 * 2) one GPU-driven circular particle field,
 * 3) shared scene for the Network Core and page-specific 3D modules.
 * Particle positions are static BufferGeometry attributes. All per-particle
 * drift, pointer force and shockwave maths run in the vertex shader.
 */
export class NetworkEngine {
  constructor({canvas,page="home",reducedMotion=false,gsap=null}){
    this.canvas=canvas;
    this.page=page;
    this.reducedMotion=reducedMotion;
    this.gsap=gsap;
    this.base=document.body.dataset.base||"";
    this.updaters=new Set();
    this.running=false;
    this.visible=true;
    this.pointerOverNav=false;
    this.lastScroll=window.scrollY||0;
    this.scrollProgress=0;
    this.lastTime=0;
    this.warpStarted=-1;
    this.warpActive=false;
    this.pointerNdc=new THREE.Vector2(2,2);
    this.pointerWorld=new THREE.Vector2(1000,1000);
    this.raycaster=new THREE.Raycaster();
    this.pointerPlane=new THREE.Plane(new THREE.Vector3(0,0,1),0);
    this.tmpPoint=new THREE.Vector3();
    this.tier=this.detectTier();
    this.count=this.countForTier();
    this.baseCount=this.count;
    this.currentCount=this.count;
    this.qualityDpr=this.pixelRatioForTier();
    this.adaptiveSamples=[];
    this.recoverySince=0;
    this.rebuilding=false;
    this.pageVariant=0;
    this.networkCore=null;
    this._onResize=()=>this.resize();
    this._onVisibility=()=>{this.visible=!document.hidden;this.sync();};
    this._onContextLost=event=>{
      event.preventDefault();
      this.running=false;
      this.renderer?.setAnimationLoop(null);
      document.documentElement.classList.add("static-fallback");
      this.canvas.hidden=true;
    };
  }

  detectTier(){
    const low=Number(navigator.hardwareConcurrency||8)<=4||
      Number(navigator.deviceMemory||8)<=4||
      matchMedia("(prefers-reduced-data: reduce)").matches||
      document.body.classList.contains("effects-reduced");
    if(low)return "low";
    if(innerWidth<=640)return "phone";
    if(innerWidth<=1024)return "tablet";
    return "desktop";
  }

  countForTier(){
    return ({desktop:1600,tablet:900,phone:450,low:250})[this.tier];
  }

  pixelRatioForTier(){
    const max=({desktop:2,tablet:1.5,phone:1.5,low:1})[this.tier];
    return Math.min(window.devicePixelRatio||1,max);
  }

  async shader(path,fallback){
    try{
      const response=await fetch(new URL(this.base+path,location.href),{cache:"force-cache"});
      if(response.ok)return await response.text();
    }catch(_){}
    return fallback;
  }

  async init(){
    if(!this.canvas||!window.WebGLRenderingContext)throw new Error("WebGL unavailable");
    this.renderer=new THREE.WebGLRenderer({
      canvas:this.canvas,
      alpha:true,
      antialias:this.tier==="desktop",
      powerPreference:"high-performance",
      stencil:false,
      depth:true
    });
    this.renderer.setPixelRatio(this.qualityDpr);
    this.renderer.setSize(innerWidth,innerHeight,false);
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.NoToneMapping;
    this.renderer.autoClear=false;

    this.scene=new THREE.Scene();
    this.camera=new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.1,80);
    this.camera.position.set(0,0,7);
    this.worldHeight=2*this.camera.position.z*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))*3;
    this.bgScene=new THREE.Scene();
    this.bgCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);

    await this.createNebula();
    await this.createParticles();
    this.bindEvents();
    this.resize();
    this.running=true;
    this.renderFrame(performance.now());
    this.canvas.classList.add("webgl-ready");
    this.sync();
    return this;
  }

  async createNebula(){
    const vertexFallback=String.raw`varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}`;
    const fragmentFallback=String.raw`precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uScroll;
uniform vec2 uPointer;
uniform vec3 uPageTint;
uniform float uOctaves;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.0,a=.5;for(int i=0;i<3;i++){if(float(i)>=uOctaves)break;v+=a*noise(p);p*=2.03;a*=.5;}return v;}
void main(){
 vec2 uv=vUv;uv.y+=uScroll*.3;
 float n=fbm(uv*3.2+vec2(uTime*.02,-uTime*.013));
 float b1=exp(-dot((uv-vec2(.25+sin(uTime*.02)*.06,.68+cos(uTime*.02)*.04))*vec2(1.1,1.6),(uv-vec2(.25+sin(uTime*.02)*.06,.68+cos(uTime*.02)*.04))*vec2(1.1,1.6))*8.0);
 float b2=exp(-dot((uv-vec2(.78+cos(animTime*.02)*.05,.28+sin(animTime*.02)*.06))*vec2(1.4,1.0),(uv-vec2(.78+cos(uTime*.02)*.05,.28+sin(uTime*.02)*.06))*vec2(1.4,1.0))*9.0);
 vec3 col=mix(vec3(.027,.016,.059),vec3(.071,.031,.165),smoothstep(0.,1.,uv.y));
 col+=vec3(.357,.129,.714)*b1*.25+vec3(.851,.275,.937)*b2*.12;
 col+=vec3(.18,.11,.35)*n*.055;
 col+=uPageTint*n*.018;
 float cursor=1.0-smoothstep(0.0,.35,distance(uv,uPointer));
 col+=vec3(.545,.361,.965)*cursor*.18;
 gl_FragColor=vec4(col,1.0);
}`;
    const [vertexShader,fragmentShader]=await Promise.all([
      this.shader("shaders/nebula.vert.glsl",vertexFallback),
      this.shader("shaders/nebula.frag.glsl",fragmentFallback)
    ]);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute([0,0,2,0,0,2],2));
    this.nebulaUniforms={
      uTime:{value:0},
      uScroll:{value:0},
      uPointer:{value:new THREE.Vector2(-2,-2)},
      uPageTint:{value:new THREE.Color(0x8b5cf6)},
      uOctaves:{value:this.tier==="low"?0:this.tier==="phone"||this.tier==="tablet"?2:3}
    };
    this.nebula=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
      uniforms:this.nebulaUniforms,
      vertexShader,fragmentShader,
      depthTest:false,depthWrite:false
    }));
    this.bgScene.add(this.nebula);
  }

  async createParticles(overrideCount=this.currentCount){
    const count=overrideCount;
    const positions=new Float32Array(count*3);
    const sizes=new Float32Array(count);
    const seeds=new Float32Array(count);
    const alphas=new Float32Array(count);
    const colors=new Float32Array(count*3);
    const palette=[
      [0.655,0.545,0.980], // 55% lavender
      [0.545,0.361,0.965], // 25% purple
      [0.941,0.671,0.988], // 12% pink
      [1.0,1.0,1.0]        // 8% white
    ];
    for(let i=0;i<count;i++){
      const r=Math.random();
      const colorIndex=r<.55?0:r<.80?1:r<.92?2:3;
      const c=palette[colorIndex];
      positions.set([(Math.random()-.5)*18,(Math.random()-.5)*this.worldHeight,-6+Math.random()*8],i*3);
      const bokeh=Math.random()<.08;
      sizes[i]=bokeh?4+Math.random():1.2+Math.random()*2.0;
      seeds[i]=Math.random()*1000;
      alphas[i]=bokeh?.5:.35+Math.random()*.55;
      colors.set(c,i*3);
    }

    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
    geometry.setAttribute("aSize",new THREE.BufferAttribute(sizes,1));
    geometry.setAttribute("aSeed",new THREE.BufferAttribute(seeds,1));
    geometry.setAttribute("aAlpha",new THREE.BufferAttribute(alphas,1));
    geometry.setAttribute("aColor",new THREE.BufferAttribute(colors,3));

    const vertexFallback=String.raw`attribute float aSize;
attribute float aSeed;
attribute float aAlpha;
attribute vec3 aColor;
uniform float uTime,uDpr,uScroll,uWorldHeight,uSpeed,uPointerTime,uShockTime;
uniform vec2 uMouse,uShock;
varying vec3 vColor;
varying float vAlpha;
void main(){
 vec3 p=position;
 float speed=.12+fract(aSeed*.17)*.03;
 p.x+=sin(uTime*speed*uSpeed+aSeed)*.35;
 p.y+=sin(uTime*speed*.8*uSpeed+aSeed*1.7)*.35;
 float parallax=mix(.7,1.3,(p.z+6.0)/8.0);
 p.y+=uScroll*uWorldHeight*parallax;
 p.y=mod(p.y+uWorldHeight*.5,uWorldHeight)-uWorldHeight*.5;
 float pointerAge=uTime-uPointerTime;
 float pointerActive=1.0-smoothstep(0.0,1.0,pointerAge);
 vec2 away=p.xy-uMouse;
 float distanceToPointer=length(away);
 float force=(1.0-smoothstep(0.0,1.6,distanceToPointer))*.6*pointerActive;
 p.xy+=normalize(away+vec2(.0001)) * force;
 float shockAge=uTime-uShockTime;
 float shockRadius=clamp(shockAge/.9*6.0,0.0,6.0);
 float shockDistance=length(p.xy-uShock);
 float shock=exp(-pow((shockDistance-shockRadius)*2.1,2.0));
 shock*=step(0.0,shockAge)*(1.0-step(.9,shockAge));
 p.xy+=normalize(p.xy-uShock+vec2(.0001))*shock*.8;
 vec4 mv=modelViewMatrix*vec4(p,1.0);
 gl_Position=projectionMatrix*mv;
 gl_PointSize=aSize*uDpr;
 vColor=aColor;
 vAlpha=aAlpha*(.78+.22*sin(uTime*.7+aSeed))+shock*.24;
}`;
    const fragmentFallback=String.raw`precision highp float;
varying vec3 vColor;
varying float vAlpha;
void main(){
 float d=length(gl_PointCoord-vec2(0.5));
 float a=smoothstep(0.5,0.12,d);
 if(a<0.01)discard;
 gl_FragColor=vec4(vColor,a*vAlpha);
}`;
    const [vertexShader,fragmentShader]=await Promise.all([
      this.shader("shaders/network-particles.vert.glsl",vertexFallback),
      this.shader("shaders/network-particles.frag.glsl",fragmentFallback)
    ]);
    this.particleUniforms={
      uTime:{value:0},
      uDpr:{value:this.renderer.getPixelRatio()},
      uScroll:{value:0},
      uWorldHeight:{value:this.worldHeight},
      uSpeed:{value:1},
      uBrightness:{value:1},
      uPointerTime:{value:-1000},
      uShockTime:{value:-1000},
      uMouse:{value:new THREE.Vector2(1000,1000)},
      uShock:{value:new THREE.Vector2(1000,1000)}
    };
    const material=new THREE.ShaderMaterial({
      uniforms:this.particleUniforms,
      vertexShader,fragmentShader,
      transparent:true,
      depthWrite:false,
      blending:THREE.AdditiveBlending
    });
    this.particles=new THREE.Points(geometry,material);
    this.scene.add(this.particles);
    this.currentCount=count;
  }

  async rebuildParticles(count){
    if(this.rebuilding)return;
    this.rebuilding=true;
    const previous=this.particles;
    try{
      await this.createParticles(count);
      if(previous){
        this.scene.remove(previous);
        previous.geometry.dispose();
        previous.material.dispose();
      }
    }finally{this.rebuilding=false;}
  }

  bindEvents(){
    this._onPointerMove=event=>{
      const overNav=!!event.target.closest?.(".site-header,.main-nav,#menuToggle");
      this.setPointerOverNav(overNav);
      if(overNav)return;
      this.pointerNdc.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
      this.raycaster.setFromCamera(this.pointerNdc,this.camera);
      if(this.raycaster.ray.intersectPlane(this.pointerPlane,this.tmpPoint)){
        this.pointerWorld.set(this.tmpPoint.x,this.tmpPoint.y);
        this.particleUniforms.uMouse.value.copy(this.pointerWorld);
        this.particleUniforms.uPointerTime.value=performance.now()/1000;
        this.nebulaUniforms.uPointer.value.set(event.clientX/innerWidth,1-event.clientY/innerHeight);
      }
      window.__portfolioPointerX=event.clientX;
      window.__portfolioPointerY=event.clientY;
    };
    this._onPointerDown=event=>{
      if(event.target.closest?.(".site-header,.main-nav,#menuToggle"))return;
      this._onPointerMove(event);
      this.particleUniforms.uShock.value.copy(this.pointerWorld);
      this.particleUniforms.uShockTime.value=performance.now()/1000;
    };
    this._onScroll=()=>{
      const max=Math.max(1,document.documentElement.scrollHeight-innerHeight);
      this.scrollProgress=Math.min(1,Math.max(0,window.scrollY/max));
      this.lastScroll=window.scrollY;
    };
    this._onEffects=event=>{
      this.reducedMotion=!!event.detail?.reduced;
      this.tier=this.detectTier();
      this.baseCount=this.countForTier();
      this.qualityDpr=this.tier==="low"?1:this.pixelRatioForTier();
      this.nebulaUniforms.uOctaves.value=this.tier==="low"?0:this.tier==="phone"||this.tier==="tablet"?2:3;
      this.renderer.setPixelRatio(this.qualityDpr);
      this.renderer.setSize(innerWidth,innerHeight,false);
      this.particleUniforms.uDpr.value=this.renderer.getPixelRatio();
      this.particleUniforms.uSpeed.value=this.reducedMotion?.2:1;
      this.rebuildParticles(this.baseCount);
      this.sync();
    };
    window.addEventListener("pointermove",this._onPointerMove,{passive:true});
    window.addEventListener("pointerdown",this._onPointerDown,{passive:true});
    window.addEventListener("scroll",this._onScroll,{passive:true});
    window.addEventListener("resize",this._onResize,{passive:true});
    window.addEventListener("portfolio:effects",this._onEffects);
    document.addEventListener("visibilitychange",this._onVisibility);
    this.canvas.addEventListener("webglcontextlost",this._onContextLost,false);
    if("IntersectionObserver"in window){
      this.observer=new IntersectionObserver(entries=>{
        this.visible=entries[0]?.isIntersecting!==false&&!document.hidden;
        this.sync();
      },{threshold:0});
      this.observer.observe(document.querySelector("main")||this.canvas);
    }
    this._onScroll();
  }

  setPointerOverNav(isOver){
    if(this.pointerOverNav===isOver)return;
    this.pointerOverNav=isOver;
    document.body.classList.toggle("cursor-native",isOver);
    if(isOver)this.particleUniforms.uPointerTime.value=-1000;
    this.nebulaUniforms.uPointer.value.set(-2,-2);
  }

  resize(){
    if(!this.renderer)return;
    const nextTier=this.detectTier();
    if(nextTier!==this.tier){
      this.tier=nextTier;
      this.baseCount=this.countForTier();
      this.qualityDpr=this.pixelRatioForTier();
      this.nebulaUniforms.uOctaves.value=this.tier==="low"?0:this.tier==="phone"||this.tier==="tablet"?2:3;
      this.renderer.setPixelRatio(this.qualityDpr);
      this.rebuildParticles(this.baseCount);
    }else this.renderer.setPixelRatio(this.qualityDpr);
    this.camera.aspect=innerWidth/innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth,innerHeight,false);
    this.worldHeight=2*this.camera.position.z*Math.tan(THREE.MathUtils.degToRad(this.camera.fov/2))*3;
    this.particleUniforms.uWorldHeight.value=this.worldHeight;
    this.particleUniforms.uDpr.value=this.renderer.getPixelRatio();
  }

  addUpdater(fn){
    this.updaters.add(fn);
    return()=>this.updaters.delete(fn);
  }

  setPage(page){
    this.page=page;
    const variants={home:0,about:1,skills:2,"skill-detail":2,projects:3,"project-detail":3,achievements:4};
    this.pageVariant=variants[page]??0;
    if(this.networkCore)this.networkCore.setVisible(page==="home"||page==="about");
    if(this.nebulaUniforms?.uPageTint){
      const tones={home:0x8b5cf6,about:0xa78bfa,skills:0xd946ef,"skill-detail":0xd946ef,projects:0x5b21b6,"project-detail":0x5b21b6,achievements:0xf0abfc};
      this.nebulaUniforms.uPageTint.value.setHex(tones[page]||0x8b5cf6);
    }
    if(this.particleUniforms)this.particleUniforms.uSpeed.value=this.reducedMotion?.2:1;
  }

  observeMain(){
    if(!this.observer)return;
    this.observer.disconnect();
    this.observer.observe(document.querySelector("main")||this.canvas);
  }

  triggerPing(position=this.pointerWorld){
    if(!this.particleUniforms||this.reducedMotion||document.body.classList.contains("effects-reduced"))return;
    this.particleUniforms.uShock.value.set(position.x,position.y);
    this.particleUniforms.uShockTime.value=performance.now()/1000;
  }

  warp(){
    if(this.reducedMotion||document.body.classList.contains("effects-reduced"))return;
    this.warpStarted=performance.now()/1000;
    this.warpActive=true;
  }

  stepDownQuality(){
    if(this.qualityDpr>1.5){
      this.qualityDpr=1.5;
      this.renderer.setPixelRatio(this.qualityDpr);
      this.renderer.setSize(innerWidth,innerHeight,false);
      this.particleUniforms.uDpr.value=this.qualityDpr;
    }else if(this.qualityDpr>1.25){
      this.qualityDpr=1.25;
      this.renderer.setPixelRatio(this.qualityDpr);
      this.renderer.setSize(innerWidth,innerHeight,false);
      this.particleUniforms.uDpr.value=this.qualityDpr;
    }else if(this.qualityDpr>1.0){
      this.qualityDpr=1.0;
      this.renderer.setPixelRatio(this.qualityDpr);
      this.renderer.setSize(innerWidth,innerHeight,false);
      this.particleUniforms.uDpr.value=this.qualityDpr;
    }else if(this.currentCount>Math.max(150,Math.floor(this.baseCount*.6))){
      this.rebuildParticles(Math.max(150,Math.floor(this.baseCount*.6)));
    }else if(this.nebulaUniforms.uOctaves.value>0){
      this.nebulaUniforms.uOctaves.value=0;
    }
    this.adaptiveSamples=[];
  }

  stepUpQuality(){
    if(this.nebulaUniforms.uOctaves.value===0&&this.tier!=="low"){
      this.nebulaUniforms.uOctaves.value=this.tier==="phone"||this.tier==="tablet"?2:3;
    }else if(this.currentCount<this.baseCount){
      this.rebuildParticles(this.baseCount);
    }else if(this.qualityDpr<this.pixelRatioForTier()){
      this.qualityDpr=Math.min(this.pixelRatioForTier(),this.qualityDpr+.25);
      this.renderer.setPixelRatio(this.qualityDpr);
      this.renderer.setSize(innerWidth,innerHeight,false);
      this.particleUniforms.uDpr.value=this.qualityDpr;
    }
    this.adaptiveSamples=[];
  }

  sync(){
    if(!this.renderer||!this.running)return;
    const shouldRun=this.visible&&!document.hidden;
    if(shouldRun)this.renderer.setAnimationLoop(time=>this.renderFrame(time));
    else this.renderer.setAnimationLoop(null);
  }

  renderFrame(ms){
    if(!this.running||!this.visible||document.hidden)return;
    const time=ms/1000;
    const delta=this.lastTime?Math.min(.04,time-this.lastTime):.016;
    this.lastTime=time;
    const motionScale=(this.reducedMotion||document.body.classList.contains("effects-reduced"))?0.2:1;
    this.nebulaUniforms.uTime.value=time*motionScale;
    this.nebulaUniforms.uScroll.value=this.scrollProgress;
    this.particleUniforms.uTime.value=time;
    this.particleUniforms.uScroll.value=this.scrollProgress;
    if(this.reducedMotion||document.body.classList.contains("effects-reduced"))this.particleUniforms.uSpeed.value=.2;

    if(this.warpActive){
      const elapsed=time-this.warpStarted;
      const t=Math.min(1,elapsed/.45);
      const ease=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
      this.particleUniforms.uSpeed.value=6+(1-6)*ease;
      this.particleUniforms.uBrightness.value=1.4+(.0-0.4)*ease;
      if(t>=1){
        this.warpActive=false;
        this.particleUniforms.uSpeed.value=1;
        this.particleUniforms.uBrightness.value=1;
      }
    }else{
      this.particleUniforms.uSpeed.value=this.reducedMotion?.2:1;
      this.particleUniforms.uBrightness.value=1;
    }

    for(const update of this.updaters)update({time,delta,scroll:this.scrollProgress,engine:this});
    this.renderer.clear();
    this.renderer.render(this.bgScene,this.bgCamera);
    this.renderer.clearDepth();
    this.renderer.render(this.scene,this.camera);

    this.adaptiveSamples.push(delta*1000);
    if(this.adaptiveSamples.length>60)this.adaptiveSamples.shift();
    if(this.adaptiveSamples.length===60){
      const average=this.adaptiveSamples.reduce((sum,value)=>sum+value,0)/60;
      const threshold=this.tier==="desktop"?18:22;
      if(average>threshold){this.recoverySince=0;this.stepDownQuality();}
      else if(average<12){
        if(!this.recoverySince)this.recoverySince=time;
        else if(time-this.recoverySince>=3){this.stepUpQuality();this.recoverySince=time;}
      }else this.recoverySince=0;
    }
  }

  destroy(){
    this.running=false;
    this.renderer?.setAnimationLoop(null);
    this.observer?.disconnect();
    window.removeEventListener("pointermove",this._onPointerMove);
    window.removeEventListener("pointerdown",this._onPointerDown);
    window.removeEventListener("scroll",this._onScroll);
    window.removeEventListener("resize",this._onResize);
    window.removeEventListener("portfolio:effects",this._onEffects);
    document.removeEventListener("visibilitychange",this._onVisibility);
    this.canvas.removeEventListener("webglcontextlost",this._onContextLost);
    this.updaters.clear();
    this.scene?.traverse(object=>{
      object.geometry?.dispose?.();
      if(Array.isArray(object.material))object.material.forEach(material=>material.dispose?.());
      else object.material?.dispose?.();
    });
    this.bgScene?.traverse(object=>{object.geometry?.dispose?.();object.material?.dispose?.();});
    this.renderer?.dispose();
  }
}

/** Reusable router, switch and server models built from Three.js primitives. */
export function createNetworkDevice(THREE,type="router",color=0x8b5cf6){
  const group=new THREE.Group();
  const shell=new THREE.MeshBasicMaterial({color:0x1a0b3b});
  const edge=new THREE.MeshBasicMaterial({color});
  const dark=new THREE.MeshBasicMaterial({color:0x0d0718});
  const add=(geometry,material,position)=>{
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(...position);
    group.add(mesh);
    return mesh;
  };
  if(type==="switch"){
    add(new THREE.BoxGeometry(2.8,.42,1.4),shell,[0,0,0]);
    add(new THREE.BoxGeometry(2.7,.06,1.32),edge,[0,.24,0]);
  }else if(type==="server"){
    add(new THREE.BoxGeometry(1.12,2.6,.9),shell,[0,0,0]);
    for(let i=0;i<5;i++){
      add(new THREE.BoxGeometry(.9,.025,.72),edge,[0,-1+i*.46,.47]);
      add(new THREE.SphereGeometry(.045,8,8),edge,[.37,-.85+i*.46,.49]);
    }
  }else{
    add(new THREE.CylinderGeometry(1.22,1.22,.43,8),shell,[0,0,0]);
    add(new THREE.CylinderGeometry(1.14,1.14,.08,8),edge,[0,.25,0]);
    add(new THREE.TorusGeometry(.78,.025,6,40),edge,[0,.3,0]);
  }
  for(let i=0;i<6;i++){
    const x=-.94+i*.37;
    add(new THREE.BoxGeometry(.17,.07,.08),dark,[x,-.15,.72]);
    add(new THREE.SphereGeometry(.045,8,8),edge,[x,.04,.73]);
  }
  return group;
}
