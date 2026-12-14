import * as THREE from "three";

/** Shared single-canvas WebGL engine with page-specific network-fabric variants. */
export class NetworkEngine {
  constructor({ canvas, page = "home", reducedMotion = false }) {
    this.canvas=canvas; this.page=page; this.reducedMotion=reducedMotion; this.base=document.body.dataset.base||"";
    this.palette=this.paletteFor(page); this.basePalette=this.palette.clone(); this.currentTone=this.palette.clone(); this.options=this.optionsFor(page); this.nodes=[]; this.packets=[];
    this.updaters=new Set(); this.pointer=new THREE.Vector2(2,2); this.pointerWorld=new THREE.Vector3();
    this.pointerDown=false; this.scrollTarget=0; this.lastScroll=0; this.scrollVelocity=0; this.frameCount=0;
    this.shock={x:0,y:0,started:-100}; this.running=false; this.visible=true; this.raf=0; this.lastFrame=0; this.fps=[];
    this.qualityPixelRatio=2; this.qualityLevel=0; this._onResize=()=>this.resize();
    this._onVisibility=()=>{this.visible=!document.hidden;this.sync();};
    this._onContextLost=event=>{event.preventDefault();this.running=false;if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;document.documentElement.classList.add("static-fallback");this.canvas.hidden=true;};
  }
  paletteFor(page){
    return new THREE.Color(({home:0x25d9f2,about:0x47b8ff,skills:0x62e8f3,"skill-detail":0x8b83ff,projects:0x6889ff,"project-detail":0x9a8bff,achievements:0x7b9cff})[page]||0x25d9f2);
  }
  optionsFor(page){
    const all={home:[230,22,3.2,1],about:[190,21,3.1,.82],skills:[145,20,3.2,.72],"skill-detail":[125,21,3,.72],projects:[175,22,3,.9],"project-detail":[125,21,3,.72],achievements:[150,20,3.1,.8]};
    const v=all[page]||all.home; return {count:matchMedia("(max-width:720px)").matches?Math.floor(v[0]*.48):v[0],spread:v[1],link:v[2],speed:v[3]};
  }
  async shader(path,fallback){
    try{const response=await fetch(new URL(this.base+path,location.href));if(response.ok)return await response.text();}catch(_){}
    return fallback;
  }
  async init(){
    if(!this.canvas||!window.WebGLRenderingContext)throw new Error("WebGL unavailable");
    this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,alpha:true,antialias:true,powerPreference:"high-performance",stencil:false});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,this.qualityPixelRatio));this.renderer.setSize(innerWidth,innerHeight,false);
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.12;
    this.scene=new THREE.Scene();this.scene.fog=new THREE.FogExp2(0x04070f,.009);
    this.camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,120);this.camera.position.set(0,0,21);
    this.scene.add(new THREE.AmbientLight(0x8dbce8,.64));
    const key=new THREE.PointLight(this.palette,2.4,38);key.position.set(4,5,6);this.scene.add(key);
    const rim=new THREE.PointLight(0x365cff,1.25,34);rim.position.set(-8,-5,-3);this.scene.add(rim);
    await this.createParticles();this.bindEvents();this.running=true;this.resize();this.renderer.render(this.scene,this.camera);this.sync();return this;
  }
  async createParticles(){
    const count=this.options.count,positions=new Float32Array(count*3),sizes=new Float32Array(count),seeds=new Float32Array(count),colors=new Float32Array(count*3);
    for(let i=0;i<count;i++){
      const x=(Math.random()-.5)*this.options.spread,y=(Math.random()-.5)*this.options.spread*.72,z=(Math.random()-.5)*10;
      positions.set([x,y,z],i*3);
      this.nodes.push({position:new THREE.Vector3(x,y,z),base:new THREE.Vector3(x,y,z),velocity:new THREE.Vector3((Math.random()-.5)*.005,(Math.random()-.5)*.005,0)});
      sizes[i]=.35+Math.random()*.7;seeds[i]=Math.random()*100;
      const c=this.palette.clone().lerp(new THREE.Color(0x628cff),Math.random()*.45);colors.set([c.r,c.g,c.b],i*3);
    }
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("aSize",new THREE.BufferAttribute(sizes,1));geometry.setAttribute("aSeed",new THREE.BufferAttribute(seeds,1));geometry.setAttribute("aColor",new THREE.BufferAttribute(colors,3));
    const vertexFallback="attribute float aSize; attribute float aSeed; attribute vec3 aColor; uniform float uTime; uniform float uPixelRatio; uniform vec3 uTint; uniform vec3 uShock; uniform float uShockTime; varying vec3 vColor; varying float vAlpha; varying float vShock; void main(){vec3 p=position;float pulse=.78+.22*sin(uTime*1.8+aSeed);float age=uTime-uShockTime;float dist=distance(p.xy,uShock.xy);float wave=1.0-smoothstep(0.0,.75,abs(dist-age*7.0));vShock=(age>0.0&&age<2.5)?wave:0.0;vec4 mv=modelViewMatrix*vec4(p,1.0);vColor=mix(mix(aColor,uTint,.22),vec3(.43,.95,1.0),vShock*.9);vAlpha=.26+pulse*.14+vShock*.12;gl_PointSize=min(2.8*uPixelRatio,aSize*uPixelRatio*(72.0/max(3.0,-mv.z))*(pulse+vShock*.25));gl_Position=projectionMatrix*mv;}";
    const fragmentFallback="varying vec3 vColor; varying float vAlpha; varying float vShock; void main(){vec2 uv=gl_PointCoord-.5;float d=length(uv);float glow=exp(-d*15.0);float core=1.0-smoothstep(.09,.16,d);float halo=exp(-max(0.0,d-.13)*22.0)*.18;float alpha=(glow*.18+halo+core*.54)*vAlpha;gl_FragColor=vec4(vColor*(.92+vShock*.4),alpha);}";
    const [vertexShader,fragmentShader]=await Promise.all([this.shader("shaders/network-points.vert.glsl",vertexFallback),this.shader("shaders/network-points.frag.glsl",fragmentFallback)]);
    this.particles=new THREE.Points(geometry,new THREE.ShaderMaterial({uniforms:{uTime:{value:0},uPixelRatio:{value:this.renderer.getPixelRatio()},uTint:{value:this.currentTone.clone()},uShock:{value:new THREE.Vector3(0,0,-100)},uShockTime:{value:-100}},vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    this.scene.add(this.particles);
    const capacity=Math.max(1800,count*12),lineGeom=new THREE.BufferGeometry();
    lineGeom.setAttribute("position",new THREE.BufferAttribute(new Float32Array(capacity*6),3).setUsage(THREE.DynamicDrawUsage));
    lineGeom.setAttribute("color",new THREE.BufferAttribute(new Float32Array(capacity*6),3).setUsage(THREE.DynamicDrawUsage));
    this.links=new THREE.LineSegments(lineGeom,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.38,depthWrite:false,blending:THREE.AdditiveBlending}));
    this.links.userData.capacity=capacity;this.scene.add(this.links);
    const packetGeom=new THREE.BufferGeometry();packetGeom.setAttribute("position",new THREE.BufferAttribute(new Float32Array(90),3).setUsage(THREE.DynamicDrawUsage));
    this.packetCloud=new THREE.Points(packetGeom,new THREE.PointsMaterial({color:0xb6f7ff,size:1.35,sizeAttenuation:true,transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false}));
    this.scene.add(this.packetCloud);for(let i=0;i<17;i++)this.spawnPacket(Math.random());
  }
  spawnPacket(seed=0){
    if(this.packets.length>=30)return;const a=this.nodes[Math.floor(seed*this.nodes.length)];let b=null,closest=Infinity;
    for(const n of this.nodes){if(n===a)continue;const d=a.position.distanceToSquared(n.position);if(d<closest&&d<this.options.link**2){closest=d;b=n;}}
    if(b)this.packets.push({a,b,t:Math.random(),speed:.08+Math.random()*.13});
  }
  bindEvents(){
    this.onPointer=e=>{
      const point=e.changedTouches?.[0]||e.touches?.[0]||e;
      const x=point.clientX??0,y=point.clientY??0;
      this.pointer.set(x/innerWidth*2-1,-y/innerHeight*2+1);
      if(e.type==="pointerdown")this.pointerDown=true;
      else if(typeof e.buttons==="number")this.pointerDown=e.buttons===1;
      this.pointerWorld.set(this.pointer.x*8.7,this.pointer.y*5.5,0);
    };
    this.onDown=e=>{this.onPointer(e);this.pointerDown=true;};
    this.onUp=()=>{this.pointerDown=false;};
    this.onClick=e=>{this.onPointer(e);this.triggerPing(this.pointerWorld);};
    this.onScroll=()=>{
      this.scrollVelocity=scrollY-this.lastScroll;
      this.lastScroll=scrollY;
      this.scrollTarget=scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight);
    };
    this.onEffects=event=>{this.reducedMotion=!!event.detail?.reduced;this.sync();};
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
    if("IntersectionObserver"in window){
      this.observer=new IntersectionObserver(entries=>{
        this.visible=entries[0]?.isIntersecting!==false&&!document.hidden;
        this.sync();
      });
      this.observer.observe(document.querySelector("main")||this.canvas);
    }
  }
  resize(){if(!this.renderer)return;this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,this.qualityPixelRatio));this.renderer.setSize(innerWidth,innerHeight,false);if(this.particles)this.particles.material.uniforms.uPixelRatio.value=this.renderer.getPixelRatio();}
  addUpdater(fn){this.updaters.add(fn);return()=>this.updaters.delete(fn);}
  triggerPing(position=new THREE.Vector3()){const started=performance.now()/1000;this.shock={x:position.x,y:position.y,started};if(this.particles){this.particles.material.uniforms.uShock.value.copy(position);this.particles.material.uniforms.uShockTime.value=started;}}
  updateLinks(){
    const p=this.links.geometry.attributes.position.array,c=this.links.geometry.attributes.color.array;let line=0,cap=this.links.userData.capacity,limit=this.options.link**2;
    for(let i=0;i<this.nodes.length;i++)for(let j=i+1;j<this.nodes.length;j++){
      const a=this.nodes[i].position,b=this.nodes[j].position,d2=a.distanceToSquared(b);if(d2>limit||line>=cap)continue;
      const alpha=(1-Math.sqrt(d2)/this.options.link)*.5,offset=line*6,near=Math.min(a.distanceTo(this.pointerWorld),b.distanceTo(this.pointerWorld))<4;
      const color=this.currentTone;const intensity=alpha*(near?.95:.22);
      p.set([a.x,a.y,a.z,b.x,b.y,b.z],offset);
      c.set([color.r*intensity,color.g*intensity,color.b*intensity,color.r*intensity,color.g*intensity,color.b*intensity],offset);line++;
    }
    this.links.geometry.setDrawRange(0,line*2);this.links.geometry.attributes.position.needsUpdate=true;this.links.geometry.attributes.color.needsUpdate=true;
  }
  tick(ms){
    if(!this.running||!this.visible)return;const dt=this.lastFrame?Math.min(.04,(ms-this.lastFrame)/1000):.016;this.lastFrame=ms;const time=ms/1000;
    const radius=matchMedia("(max-width:720px)").matches?2.5:4.2,sign=this.pointerDown?-1:1,damping=this.reducedMotion?.93:.985;
    const tones={cyan:new THREE.Color(0x25d9f2),blue:new THREE.Color(0x4b8dff),violet:new THREE.Color(0x9a8bff)};
    const targetTone=tones[document.body.dataset.tone]||this.basePalette;
    this.currentTone.lerp(targetTone,1-Math.exp(-dt*2.2));
    this.scrollVelocity*=Math.exp(-dt*3.8);
    for(const node of this.nodes){
      const dx=this.pointerWorld.x-node.position.x,dy=this.pointerWorld.y-node.position.y,d2=dx*dx+dy*dy;
      let fx=(node.base.x-node.position.x)*.48,fy=(node.base.y-node.position.y)*.48,fz=(node.base.z-node.position.z)*.35;
      if(d2<radius*radius){const strength=(1-Math.sqrt(d2)/radius)*.014*sign,inv=1/Math.max(.2,Math.sqrt(d2));fx+=dx*inv*strength;fy+=dy*inv*strength;}
      node.velocity.x=(node.velocity.x+fx*dt*60)*damping;node.velocity.y=(node.velocity.y+fy*dt*60)*damping;node.velocity.z=(node.velocity.z+fz*dt*60)*damping;node.position.addScaledVector(node.velocity,dt*60);
    }
    const arr=this.particles.geometry.attributes.position.array;
    this.nodes.forEach((n,i)=>arr.set([n.position.x,n.position.y,n.position.z],i*3));this.particles.geometry.attributes.position.needsUpdate=true;
    this.particles.material.uniforms.uTime.value=time;this.particles.material.uniforms.uTint.value.copy(this.currentTone);
    if(this.scene.fog)this.scene.fog.color.lerp(this.currentTone,1-Math.exp(-dt*.3));
    this.updateLinks();
    const pkt=this.packetCloud.geometry.attributes.position.array,speed=1+Math.min(2.5,Math.abs(this.scrollVelocity)*.018);
    for(let i=this.packets.length-1;i>=0;i--){const a=this.packets[i];a.t+=dt*a.speed*speed*this.options.speed;if(a.t>=1){this.packets.splice(i,1);continue;}const pos=a.a.position.clone().lerp(a.b.position,a.t);pkt.set([pos.x,pos.y,pos.z+.06],i*3);}
    this.packetCloud.geometry.setDrawRange(0,this.packets.length);this.packetCloud.geometry.attributes.position.needsUpdate=true;if(Math.random()<dt*2.6)this.spawnPacket(Math.random());
    if(this.page!=="skills"){this.camera.position.x+=((this.pointer.x*.8+this.scrollTarget*1.05)-this.camera.position.x)*.008;this.camera.position.y+=((this.pointer.y*.48-this.scrollTarget*.5)-this.camera.position.y)*.008;this.camera.lookAt(0,0,0);}
    for(const fn of this.updaters)fn({time,delta:dt,scroll:this.scrollTarget,engine:this});
    this.renderer.render(this.scene,this.camera);
    if(this.frameCount%180===0){const fps=1/Math.max(.001,dt);this.fps.push(fps);if(this.fps.length>4)this.fps.shift();if(this.fps.length===4&&this.fps.reduce((a,b)=>a+b,0)/4<42)this.reduceQuality();}this.frameCount++;
  }
  reduceQuality(){
    if(this.qualityLevel>=2||this.nodes.length<=70)return;
    this.qualityLevel++;
    this.nodes.length=Math.max(70,Math.floor(this.nodes.length*.72));
    this.options.count=this.nodes.length;
    this.options.link=Math.max(2.5,this.options.link*.92);
    this.packets=this.packets.filter(packet=>this.nodes.includes(packet.a)&&this.nodes.includes(packet.b));
    this.particles.geometry.setDrawRange(0,this.nodes.length);
    this.qualityPixelRatio=this.qualityLevel===1?1.55:1.25;
    this.resize();
    this.fps=[];
  }
  sync(){
    if(!this.running){if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;return;}
    const shouldAnimate=this.visible&&!document.hidden&&!this.reducedMotion&&!document.body.classList.contains("effects-reduced");
    if(shouldAnimate&&!this.raf){
      const loop=t=>{
        this.raf=0;
        if(!this.running||!this.visible||document.hidden||this.reducedMotion||document.body.classList.contains("effects-reduced"))return;
        this.tick(t);
        this.raf=requestAnimationFrame(loop);
      };
      this.raf=requestAnimationFrame(loop);
    }else if(!shouldAnimate&&this.raf){
      cancelAnimationFrame(this.raf);this.raf=0;
      if(this.renderer)this.renderer.render(this.scene,this.camera);
    }
  }
  destroy(){
    this.running=false;
    if(this.raf)cancelAnimationFrame(this.raf);
    this.raf=0;
    this.observer?.disconnect();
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
    this.scene?.traverse(o=>{
      o.geometry?.dispose?.();
      if(Array.isArray(o.material))o.material.forEach(m=>m.dispose?.());
      else o.material?.dispose?.();
    });
    this.renderer?.dispose();
  }
}

/** Reusable router, switch and server models built from Three.js primitives. */
export function createNetworkDevice(THREE,type="router",color=0x22d3ee){
  const group=new THREE.Group(),shell=new THREE.MeshStandardMaterial({color:0x14263c,metalness:.76,roughness:.3}),edge=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.62,metalness:.3,roughness:.27}),dark=new THREE.MeshStandardMaterial({color:0x06111f,metalness:.4,roughness:.35});
  const add=(geometry,material,position)=>{const m=new THREE.Mesh(geometry,material);m.position.set(...position);group.add(m);return m;};
  if(type==="switch"){add(new THREE.BoxGeometry(2.8,.42,1.4),shell,[0,0,0]);add(new THREE.BoxGeometry(2.7,.06,1.32),edge,[0,.24,0]);}
  else if(type==="server"){add(new THREE.BoxGeometry(1.12,2.6,.9),shell,[0,0,0]);for(let i=0;i<5;i++){add(new THREE.BoxGeometry(.9,.025,.72),edge,[0,-1+i*.46,.47]);add(new THREE.SphereGeometry(.045,8,8),edge,[.37,-.85+i*.46,.49]);}}
  else{add(new THREE.CylinderGeometry(1.22,1.22,.43,8),shell,[0,0,0]);add(new THREE.CylinderGeometry(1.14,1.14,.08,8),edge,[0,.25,0]);const ring=add(new THREE.TorusGeometry(.78,.025,6,40),edge,[0,.3,0]);}
  for(let i=0;i<6;i++){const x=-.94+i*.37;add(new THREE.BoxGeometry(.17,.07,.08),dark,[x,-.15,.72]);add(new THREE.SphereGeometry(.045,8,8),edge,[x,.04,.73]);}
  return group;
}
