import * as THREE from "three";

/** 35-module skills topology. It shares the NetworkEngine renderer and canvas. */
export class SkillsUniverse {
  constructor({gsap,engine,OrbitControls,modules,categories,stage}) {
    this.gsap=gsap;this.engine=engine;this.OrbitControls=OrbitControls;this.modules=modules;this.categories=categories;this.stage=stage;
    this.group=new THREE.Group();this.group.name="network-universe";this.nodes=new Map();this.edges=[];
    this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();this.pickMeshes=[];this.lastHoverAt=0;this.activeFilter="all";this.activeQuery="";this.hovered=null;this.selected=null;this.view="topology";
    this.colors=[0xA78BFA,0x8B5CF6,0xD946EF,0xC4B5FD,0xF0ABFC];this._click=this.onClick.bind(this);this._move=this.onMove.bind(this);this.view="topology";this.packetCount=24;this.hovered=null;this._lean=new THREE.Vector3();this._layoutHandler=()=>this.updateLayout();
  }
  init(){
    this.engine.scene.add(this.group);
    const hubs=[];
    this.categories.forEach((category,index)=>{
      const angle=(Math.PI*2*index/this.categories.length)-Math.PI/2;
      const center=new THREE.Vector3(Math.cos(angle)*4,Math.sin(angle)*4+(index%2===0 ? .6 : -.6),0);
      const color=this.colors[index%this.colors.length];
      const hub=this.createHub(category,center,color);hubs.push(center.clone());
      this.nodes.set("core-"+category.id,{mesh:hub,category:category.id,core:true,position:center.clone(),topology:center.clone()});
      const members=this.modules.filter(m=>m.categoryId===category.id);
      members.forEach((module,i)=>{
        const a=(Math.PI*2*i/Math.max(1,members.length))+.28,r=1.35+(i%2)*.38;
        const position=center.clone().add(new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r,(i%3-1)*.42));
        const mesh=this.createNode(module,position,color);
        this.nodes.set(module.id,{mesh,module,category:category.id,core:false,position:position.clone(),topology:position.clone(),orbitCenter:center.clone(),orbitRadius:r,orbitAngle:a,orbitSpeed:.045+(i%4)*.009,orbitZ:position.z,renderTarget:new THREE.Vector3()});
        this.addEdge(center,position,color,.55,"core-"+category.id,module.id,category.id);
      });
    });
    hubs.forEach((point,i)=>this.addEdge(point,hubs[(i+1)%hubs.length],0xA78BFA,.3));
    this.pickMeshes=Array.from(this.nodes.values()).filter(node=>!node.core).map(node=>node.mesh);
    this.createPackets();
    const ambient=new THREE.AmbientLight(0xd9ccff,.65);this.group.add(ambient);
    const light=new THREE.PointLight(0x8B5CF6,30,34);light.position.set(0,5,9);this.group.add(light);
    this.controls=new this.OrbitControls(this.engine.camera,this.stage);
    this.controls.enableDamping=true;this.controls.dampingFactor=.065;this.controls.enablePan=false;this.controls.minDistance=6;this.controls.maxDistance=16;
    this.controls.target.set(0,0,0);
    this._doubleClick=()=>this.resetCamera();
    this._leave=()=>{this.hovered=null;};
    window.addEventListener("resize",this._layoutHandler,{passive:true});
    window.addEventListener("scroll",this._layoutHandler,{passive:true});
    this._layoutHandler();
    this.stage.addEventListener("click",this._click);
    this.stage.addEventListener("dblclick",this._doubleClick);
    this.stage.addEventListener("pointermove",this._move,{passive:true});
    this.stage.addEventListener("pointerleave",this._leave,{passive:true});
    this.unregister=this.engine.addUpdater(({time,delta,scroll})=>this.update(time,delta,scroll));
    this.update(0);
  }
  createHub(category,pos,color){
    const mesh=new THREE.Mesh(new THREE.IcosahedronGeometry(.28,0),new THREE.MeshStandardMaterial({color:0x1A0B3B,emissive:color,emissiveIntensity:1.7,metalness:.55,roughness:.22}));
    mesh.position.copy(pos);mesh.userData={category:category.id,core:true};
    const halo=new THREE.Mesh(new THREE.SphereGeometry(.76,18,18),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.08,side:THREE.BackSide,depthWrite:false}));mesh.add(halo);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.68,.018,8,48),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));ring.rotation.x=.6;mesh.add(ring);mesh.userData.ring=ring;
    this.group.add(mesh);return mesh;
  }
  createNode(module,pos,color){
    let geometry;
    if(module.categoryId==="switching")geometry=new THREE.BoxGeometry(.3,.25,.3);
    else if(module.categoryId==="windows")geometry=new THREE.BoxGeometry(.34,.5,.3);
    else if(module.categoryId==="linux-security"){
      const shape=new THREE.Shape();shape.moveTo(0,.24);shape.lineTo(.19,.15);shape.lineTo(.16,-.1);shape.lineTo(0,-.25);shape.lineTo(-.16,-.1);shape.lineTo(-.19,.15);shape.closePath();
      geometry=new THREE.ExtrudeGeometry(shape,{depth:.08,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.02});geometry.center();
    }else geometry=new THREE.CylinderGeometry(.19,.19,.28,8);
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0x0D0718,emissive:color,emissiveIntensity:.55,metalness:.65,roughness:.24,transparent:true,opacity:.96}));
    mesh.position.copy(pos);mesh.userData={skillId:module.id,category:module.categoryId};
    if(module.categoryId==="windows"){
      const rackMaterial=new THREE.MeshStandardMaterial({color:0x1A0B3B,emissive:color,emissiveIntensity:.2,metalness:.58,roughness:.3});
      for(let i=0;i<2;i++){
        const rack=new THREE.Mesh(new THREE.BoxGeometry(.25,.12,.26),rackMaterial);
        rack.position.set(0,i===0 ? .32 : -.32,0);mesh.add(rack);
        const ledRack=new THREE.Mesh(new THREE.SphereGeometry(.025,7,7),new THREE.MeshBasicMaterial({color:0xF0ABFC}));
        ledRack.position.set(.13,i===0 ? .32 : -.32,.14);mesh.add(ledRack);
      }
    }
    const halo=new THREE.Mesh(new THREE.SphereGeometry(.42,14,14),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.055,side:THREE.BackSide,depthWrite:false}));
    mesh.add(halo);mesh.userData.halo=halo;
    const led=new THREE.Mesh(new THREE.SphereGeometry(.04,8,8),new THREE.MeshBasicMaterial({color:0xF0ABFC}));led.position.set(0,.22,.16);mesh.add(led);
    this.group.add(mesh);return mesh;
  }
  addEdge(a,b,color,opacity,fromId=null,toId=null,category=null){
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending}));
    line.userData={baseOpacity:opacity,fromId,toId,category};this.group.add(line);this.edges.push({line,a:a.clone(),b:b.clone(),fromId,toId,category});
  }
  createPackets(){
    const positions=new Float32Array(this.packetCount*3);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
    this.packetCloud=new THREE.Points(geometry,new THREE.ShaderMaterial({
      uniforms:{uPixelRatio:{value:this.engine.renderer.getPixelRatio()},uOpacity:{value:.98}},
      vertexShader:`uniform float uPixelRatio;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=3.2*uPixelRatio;gl_Position=projectionMatrix*mv;}`,
      fragmentShader:`uniform float uOpacity;void main(){float d=length(gl_PointCoord-vec2(.5));float a=smoothstep(.5,.12,d);if(a<.01)discard;gl_FragColor=vec4(vec3(.941,.671,.988),a*uOpacity);}`,
      transparent:true,blending:THREE.AdditiveBlending,depthWrite:false
    }));
    this.group.add(this.packetCloud);
    this.packetState=Array.from({length:this.packetCount},(_,i)=>({
      edgeIndex:i%this.edges.length,
      t:Math.random(),
      speed:.13+Math.random()*.18,
      direction:i%3===0?-1:1,position:new THREE.Vector3()
    }));
  }
  updatePackets(delta,scrollVelocity=0){
    if(!this.packetCloud||!this.edges.length)return;
    const positions=this.packetCloud.geometry.attributes.position.array;
    const speedBoost=1+Math.min(1.5,Math.abs(scrollVelocity)*.8);
    for(let i=0;i<this.packetState.length;i++){
      const packet=this.packetState[i],edge=this.edges[packet.edgeIndex%this.edges.length];
      const from=this.nodes.get(edge.line.userData.fromId);
      const to=this.nodes.get(edge.line.userData.toId);
      const start=from?from.mesh.position:edge.a,end=to?to.mesh.position:edge.b;
      packet.t+=delta*packet.speed*speedBoost*packet.direction;
      if(packet.t>1)packet.t=0;
      if(packet.t<0)packet.t=1;
      const offset=i*3,t=packet.t;
      positions[offset]=start.x+(end.x-start.x)*t;
      positions[offset+1]=start.y+(end.y-start.y)*t;
      positions[offset+2]=start.z+(end.z-start.z)*t+.065;
    }
    this.packetCloud.geometry.attributes.position.needsUpdate=true;
  }
  updateLayout(){
    if(this.packetCloud)this.packetCloud.material.uniforms.uPixelRatio.value=this.engine.renderer.getPixelRatio();
    const rect=this.stage.getBoundingClientRect(),W=innerWidth,H=innerHeight;
    if(rect.bottom<0||rect.top>H){this.group.visible=false;return;}
    this.group.visible=true;
    const dist=this.engine.camera.position.z+3.2,viewH=2*dist*Math.tan(THREE.MathUtils.degToRad(this.engine.camera.fov/2)),viewW=viewH*this.engine.camera.aspect;
    const cx=rect.left+rect.width/2,cy=rect.top+rect.height/2;
    this.group.position.set((cx/W-.5)*viewW,(.5-cy/H)*viewH,-3.2);
    const scale=Math.min((rect.width/W*viewW)/12.5,(rect.height/H*viewH)/9.4);
    this.group.scale.setScalar(Math.max(.48,Math.min(1.25,scale)));
    if(this.controls&&!this.selected)this.controls.target.copy(this.group.position);
  }
  update(time,delta=.016,scroll=0){
    this.group.rotation.y+=.05*delta;
    const focused=this.hovered?this.nodes.get(this.hovered):null;
    for(const [id,node] of this.nodes){
      if(node.core){node.mesh.rotation.y=time*.13;node.mesh.userData.ring.rotation.z=-time*.18;}
      else node.mesh.rotation.y=time*.18+node.position.y*.08;
      const visible=this.activeFilter==="all"||node.category===this.activeFilter;
      const matches=!this.activeQuery||id.includes(this.activeQuery)||(node.module?.title||"").toLowerCase().includes(this.activeQuery);
      const focus=!focused||this.hovered===id||node.category===focused.category;
      const bright=visible&&matches&&focus;
      node.mesh.visible=visible;
      node.mesh.material.opacity=bright?1:.12;
      node.mesh.material.emissiveIntensity=(this.selected===id?2.05:this.hovered===id?1.7:.55)*(bright?1:.18);
      if(node.mesh.userData.halo)node.mesh.userData.halo.material.opacity=this.hovered===id ? .2+Math.sin(time*6)*.06 : .055;
      if(!node.core){
        const target=node.renderTarget;
        if(node.target)target.copy(node.target);
        else if(this.view==="topology"){
          const angle=node.orbitAngle+time*node.orbitSpeed;
          target.set(
            node.orbitCenter.x+Math.cos(angle)*node.orbitRadius,
            node.orbitCenter.y+Math.sin(angle)*node.orbitRadius,
            node.orbitZ+Math.sin(time*.55+node.orbitAngle)*.09
          );
        }else target.copy(node.position);
        if(focused&&id!==this.hovered&&node.category===focused.category){
          this._lean.subVectors(focused.mesh.position,node.mesh.position);
          this._lean.z=0;
          if(this._lean.lengthSq()>0)this._lean.setLength(.12);
          target.add(this._lean);
        }
        node.mesh.position.lerp(target,.075);
      }
      node.mesh.scale.setScalar(this.hovered===id?1.5:1);
    }
    for(let i=0;i<this.edges.length;i++){
      const edge=this.edges[i],line=edge.line;
      const from=this.nodes.get(line.userData.fromId),to=this.nodes.get(line.userData.toId);
      const pointA=from?from.mesh.position:edge.a,pointB=to?to.mesh.position:edge.b;
      const position=line.geometry.attributes.position;
      position.setXYZ(0,pointA.x,pointA.y,pointA.z);
      position.setXYZ(1,pointB.x,pointB.y,pointB.z);
      position.needsUpdate=true;
      const onPath=!!this.hovered&&(line.userData.fromId===this.hovered||line.userData.toId===this.hovered);
      line.material.opacity=this.hovered ? (onPath ? .98 : (focused&&line.userData.category===focused.category ? .38 : .045)) : line.userData.baseOpacity;
    }
    this.updatePackets(delta,scroll);
    this.controls?.update();
  }
  pointerFromEvent(event){
    const rect=this.engine.canvas.getBoundingClientRect();
    this.pointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
  }
  onMove(event){
    if(matchMedia("(pointer:coarse)").matches)return;
    const now=performance.now();
    if(now-this.lastHoverAt<50)return;
    this.lastHoverAt=now;
    const rect=this.stage.getBoundingClientRect();
    if(!this.group.visible||event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom){this.hovered=null;return;}
    this.pointerFromEvent(event);this.raycaster.setFromCamera(this.pointer,this.engine.camera);
    const hit=this.raycaster.intersectObjects(this.pickMeshes,false)[0];
    this.hovered=hit?.object?.userData?.skillId||null;
  }
  onClick(event){
    const rect=this.stage.getBoundingClientRect();
    if(!this.group.visible||event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)return;
    this.pointerFromEvent(event);this.raycaster.setFromCamera(this.pointer,this.engine.camera);
    const hit=this.raycaster.intersectObjects(this.pickMeshes,false)[0];
    if(hit?.object?.userData?.skillId)this.select(hit.object.userData.skillId);
  }
  filter(category){this.activeFilter=category;}
  search(value){this.activeQuery=(value||"").trim().toLowerCase();}
  resetCamera(){
    this.selected=null;
    this.closePanel();
    if(!this.controls)return;
    this.gsap.to(this.engine.camera.position,{x:this.group.position.x,y:this.group.position.y,z:this.group.position.z+12,duration:.9,ease:"power3.inOut"});
    this.gsap.to(this.controls.target,{x:this.group.position.x,y:this.group.position.y,z:this.group.position.z,duration:.9,ease:"power3.inOut"});
  }
  morph(view){
    this.view=view;
    const categoryIndex=new Map(this.categories.map((c,i)=>[c.id,i]));
    for(const [id,node] of this.nodes){
      if(node.core)continue;
      const index=this.modules.findIndex(m=>m.id===id),groupIndex=categoryIndex.get(node.category)||0;
      let target;
      if(view==="timeline")target=new THREE.Vector3(-5.4+(index%12)*.96,2.55-Math.floor(index/12)*1.7,Math.sin(index*.8)*.45);
      else if(view==="cluster"){const a=2*Math.PI*groupIndex/this.categories.length-Math.PI/2;target=new THREE.Vector3(Math.cos(a)*4.25+Math.cos(index*1.7)*.72,Math.sin(a)*3.05+Math.sin(index*1.7)*.72,Math.cos(index)*.28);}
      else target=node.topology;
      if(view==="topology"){
        node.target=null;
        const angle=node.orbitAngle;
        target=node.orbitCenter.clone().add(new THREE.Vector3(Math.cos(angle)*node.orbitRadius,Math.sin(angle)*node.orbitRadius,node.orbitZ));
      }else node.target=target.clone();
      this.gsap.to(node.mesh.position,{x:target.x,y:target.y,z:target.z,duration:1.1,ease:"power3.inOut"});
    }
  }
  select(id){
    const node=this.nodes.get(id);if(!node||node.core)return;
    this.selected=id;const target=node.mesh.getWorldPosition(new THREE.Vector3());
    this.gsap.to(this.engine.camera.position,{x:target.x,y:target.y,z:target.z+13,duration:1.0,ease:"power3.inOut"});
    this.gsap.to(this.controls.target,{x:target.x,y:target.y,z:target.z,duration:1.0,ease:"power3.inOut"});
    this.openPanel(node.module);
    document.querySelectorAll("[data-accessible-skill]").forEach(b=>b.classList.toggle("is-active",b.dataset.accessibleSkill===id));
  }
  openPanel(module){
    const panel=document.querySelector("#skillSidePanel");if(!panel)return;
    const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value||"";};
    put("skillPanelCategory",module.category);put("skillPanelTitle",module.title);put("skillPanelMeaning",module.meaning);put("skillPanelWhy",module.why);put("skillPanelPractice",module.practice);put("skillPanelChecks",module.checks);
    const related=document.querySelector("#skillRelated");
    if(related){related.replaceChildren();this.modules.filter(m=>m.categoryId===module.categoryId&&m.id!==module.id).slice(0,5).forEach(m=>{const b=document.createElement("button");b.type="button";b.className="related-chip";b.textContent=m.title;b.addEventListener("click",()=>this.select(m.id));related.appendChild(b);});}
    panel.classList.add("is-open");panel.setAttribute("aria-hidden","false");panel.scrollTop=0;
    panel.querySelector("#skillPanelClose")?.focus({preventScroll:true});
  }
  closePanel(){const p=document.querySelector("#skillSidePanel");p?.classList.remove("is-open");p?.setAttribute("aria-hidden","true");this.selected=null;}
  ping(){
    this.engine.triggerPing(this.group.position.clone());
    const ring=new THREE.Mesh(new THREE.RingGeometry(.35,.43,72),new THREE.MeshBasicMaterial({color:0xF0ABFC,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
    ring.position.set(0,0,.25);this.group.add(ring);
    this.gsap.fromTo(ring.scale,{x:.1,y:.1},{x:10,y:10,duration:1.8,ease:"power2.out",onComplete:()=>{this.group.remove(ring);ring.geometry.dispose();ring.material.dispose();}});
    this.edges.forEach((e,i)=>this.gsap.fromTo(e.line.material,{opacity:.15},{opacity:.85,duration:.2,repeat:2,yoyo:true,delay:i*.01}));
  }
  destroy(){
    this.unregister?.();
    window.removeEventListener("resize",this._layoutHandler);
    window.removeEventListener("scroll",this._layoutHandler);
    this.stage.removeEventListener("click",this._click);
    this.stage.removeEventListener("dblclick",this._doubleClick);
    this.stage.removeEventListener("pointermove",this._move);
    this.stage.removeEventListener("pointerleave",this._leave);
    this.controls?.dispose();
    this.gsap.killTweensOf(this.group);
    this.gsap.killTweensOf(this.engine.camera.position);
    this.gsap.killTweensOf(this.controls?.target);
    this.group.traverse(o=>{
      o.geometry?.dispose?.();
      if(Array.isArray(o.material))o.material.forEach(m=>m.dispose?.());
      else o.material?.dispose?.();
    });
    this.engine.scene.remove(this.group);
  }
}
