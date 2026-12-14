import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Interactive skills topology.
 * Five category InstancedMeshes hold all 35 module devices. The logical
 * Object3D records store per-module transforms for animation/raycast mapping.
 * The scene shares the one persistent NetworkEngine renderer and camera.
 */
export class SkillsUniverse {
  constructor({gsap,engine,OrbitControls,modules,categories,stage}) {
    this.gsap=gsap;
    this.engine=engine;
    this.OrbitControls=OrbitControls;
    this.modules=modules;
    this.categories=categories;
    this.stage=stage;
    this.group=new THREE.Group();
    this.group.name="network-universe";
    this.nodes=new Map();
    this.edges=[];
    this.instanceMeshes=new Map();
    this.raycaster=new THREE.Raycaster();
    this.pointer=new THREE.Vector2(2,2);
    this.activeFilter="all";
    this.activeQuery="";
    this.hovered=null;
    this.selected=null;
    this.view="topology";
    this.colors=[0xa78bfa,0x8b5cf6,0xd946ef,0xc4b5fd,0xf0abfc];
    this.packetCount=40;
    this.packetState=[];
    this._target=new THREE.Vector3();
    this._lean=new THREE.Vector3();
    this._world=new THREE.Vector3();
    this._colorScratch=new THREE.Color();
    this._dirtyInstances=new Set();
    this._lastControlsInteraction=0;
    this._point=new THREE.Vector3();
    this._lastRaycast=0;
    this._cameraStart={fov:engine.camera.fov,position:engine.camera.position.clone(),target:engine.camera.position.clone()};
    this._click=this.onClick.bind(this);
    this._move=this.onMove.bind(this);
    this._leave=()=>{this.hovered=null;if(this.label)this.label.hidden=true;};
  }

  init() {
    this.engine.scene.add(this.group);
    this.engine.camera.fov=50;
    this.engine.camera.position.set(0,0,11);
    this.engine.camera.updateProjectionMatrix();

    const hubs=[];
    this.categories.forEach((category,index)=>{
      const angle=Math.PI*2*index/this.categories.length-Math.PI/2;
      const center=new THREE.Vector3(
        Math.cos(angle)*4,
        Math.sin(angle)*4,
        index%2===0?-.6:.6
      );
      const color=this.colors[index%this.colors.length];
      const hub=this.createHub(category,center,color);
      hubs.push(center.clone());
      this.nodes.set("core-"+category.id,{
        mesh:hub,category:category.id,core:true,
        position:center.clone(),topology:center.clone()
      });

      const members=this.modules.filter(module=>module.categoryId===category.id);
      const geometry=this.createInstanceGeometry(category.id);
      const material=new THREE.MeshStandardMaterial({
        color:0xffffff,
        emissive:0x080510,
        emissiveIntensity:.05,
        roughness:.36,
        metalness:.32,
        vertexColors:true
      });
      const instances=new THREE.InstancedMesh(geometry,material,members.length);
      instances.name="skills-"+category.id;
      instances.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      instances.userData.categoryId=category.id;
      instances.userData.skillIds=members.map(module=>module.id);
      instances.frustumCulled=false;
      this.group.add(instances);
      this.instanceMeshes.set(category.id,instances);

      members.forEach((module,i)=>{
        // Golden-angle spherical arrangement around each category hub.
        const y=1-2*((i+.5)/members.length);
        const radial=Math.sqrt(Math.max(0,1-y*y));
        const theta=Math.PI*(3-Math.sqrt(5))*i;
        const radius=1.1+(i%3)*.2;
        const offset=new THREE.Vector3(
          Math.cos(theta)*radial*radius,
          y*radius,
          Math.sin(theta)*radial*radius
        );
        const position=center.clone().add(offset);
        const logical=new THREE.Object3D();
        logical.position.copy(position);
        logical.userData.skillId=module.id;
        logical.scale.setScalar(1);
        logical.updateMatrix();
        const instanceId=i;
        instances.setMatrixAt(instanceId,logical.matrix);
        instances.setColorAt(instanceId,new THREE.Color(color));
        this.nodes.set(module.id,{
          mesh:logical,
          module,
          category:category.id,
          core:false,
          position:position.clone(),
          topology:position.clone(),
          orbitCenter:center.clone(),
          orbitOffset:offset,
          orbitSpeed:.045+(i%4)*.009,
          target:position.clone(),
          hasTarget:false,
          instanceMesh:instances,
          instanceId,
          color:new THREE.Color(color)
        });
        this.addEdge(center,position,color,.3,"core-"+category.id,module.id,category.id);
      });
      instances.instanceMatrix.needsUpdate=true;
      if(instances.instanceColor)instances.instanceColor.needsUpdate=true;
    });

    // Five-category backbone ring.
    hubs.forEach((point,index)=>{
      this.addEdge(point,hubs[(index+1)%hubs.length],0xa78bfa,.3,
        "core-"+this.categories[index].id,
        "core-"+this.categories[(index+1)%this.categories.length].id,
        this.categories[index].id
      );
    });

    this.createPackets();
    this.group.add(new THREE.AmbientLight(0xc4b5fd,.55));
    const light=new THREE.PointLight(0x8b5cf6,12,28);
    light.position.set(0,5,9);
    this.group.add(light);

    // Native controls are mounted on the visible stage, not the background canvas.
    this.controls=new this.OrbitControls(this.engine.camera,this.stage);
    this.controls.enableDamping=true;
    this.controls.dampingFactor=.065;
    this.controls.enablePan=false;
    this.controls.enableZoom=true;
    this.controls.minDistance=6;
    this.controls.maxDistance=16;
    this.controls.minPolarAngle=.9;
    this.controls.maxPolarAngle=2.2;
    this.controls.target.set(0,0,-3.2);
    this.controls.addEventListener("start",()=>{this._lastControlsInteraction=performance.now();});
    this.controls.addEventListener("end",()=>{this._lastControlsInteraction=performance.now();});
    this.controls.update();

    this.label=document.createElement("div");
    this.label.className="universe-node-label";
    this.label.hidden=true;
    this.label.setAttribute("aria-live","polite");
    this.stage.append(this.label);

    this.stage.addEventListener("click",this._click);
    this.stage.addEventListener("dblclick",this._doubleClick=()=>this.resetCamera());
    this.stage.addEventListener("pointermove",this._move,{passive:true});
    this.stage.addEventListener("pointerleave",this._leave,{passive:true});
    this.unregister=this.engine.addUpdater(({time,delta,scroll})=>this.update(time,delta,scroll));
    this.update(0,.016,0);
  }

  createHub(category,position,color) {
    const hub=new THREE.Mesh(
      new THREE.IcosahedronGeometry(.28,0),
      new THREE.MeshStandardMaterial({
        color:0x1a0b3b,emissive:color,emissiveIntensity:1.7,
        metalness:.55,roughness:.22
      })
    );
    hub.position.copy(position);
    hub.userData={category:category.id,core:true};
    const halo=new THREE.Mesh(
      new THREE.SphereGeometry(.55,14,14),
      new THREE.MeshBasicMaterial({
        color,transparent:true,opacity:.08,side:THREE.BackSide,depthWrite:false
      })
    );
    hub.add(halo);
    const ring=new THREE.Mesh(
      new THREE.TorusGeometry(.45,.012,8,40),
      new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9})
    );
    ring.rotation.x=.6;
    hub.add(ring);
    hub.userData.ring=ring;
    this.group.add(hub);
    return hub;
  }

  createInstanceGeometry(categoryId) {
    if(categoryId==="routing")return new THREE.CylinderGeometry(.19,.19,.28,8);
    if(categoryId==="switching")return new THREE.BoxGeometry(.3,.25,.3);
    if(categoryId==="wan")return new THREE.OctahedronGeometry(.24,0);
    if(categoryId==="windows"){
      const top=new THREE.BoxGeometry(.25,.12,.26);
      const bottom=new THREE.BoxGeometry(.25,.12,.26);
      top.translate(0,.09,0);
      bottom.translate(0,-.09,0);
      const combined=mergeGeometries([top,bottom],false);
      top.dispose();
      bottom.dispose();
      return combined;
    }
    const shield=new THREE.Shape();
    shield.moveTo(0,.24);
    shield.lineTo(.19,.15);
    shield.lineTo(.16,-.1);
    shield.lineTo(0,-.25);
    shield.lineTo(-.16,-.1);
    shield.lineTo(-.19,.15);
    shield.closePath();
    const geometry=new THREE.ExtrudeGeometry(shield,{
      depth:.08,bevelEnabled:true,bevelSegments:1,
      steps:1,bevelSize:.025,bevelThickness:.02
    });
    geometry.center();
    return geometry;
  }

  addEdge(start,end,color,opacity,fromId=null,toId=null,category=null) {
    const geometry=new THREE.BufferGeometry().setFromPoints([start,end]);
    geometry.setAttribute("position",new THREE.BufferAttribute(
      new Float32Array([
        start.x,start.y,start.z,
        end.x,end.y,end.z
      ]),3
    ).setUsage(THREE.DynamicDrawUsage));
    const line=new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({
        color,transparent:true,opacity,depthWrite:false,
        blending:THREE.AdditiveBlending
      })
    );
    line.userData={baseOpacity:opacity,fromId,toId,category};
    this.group.add(line);
    this.edges.push({line,a:start.clone(),b:end.clone(),fromId,toId,category});
  }

  createPackets() {
    const positions=new Float32Array(this.packetCount*3);
    const phases=new Float32Array(this.packetCount);
    for(let i=0;i<this.packetCount;i++)phases[i]=i*1.71;
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("aPhase",new THREE.BufferAttribute(phases,1));
    const material=new THREE.ShaderMaterial({
      uniforms:{
        uTime:{value:0},
        uDpr:{value:Math.min(devicePixelRatio||1,2)},
        uColor:{value:new THREE.Color(0xf0abfc)}
      },
      vertexShader:"attribute float aPhase;uniform float uTime;uniform float uDpr;varying float vPulse;void main(){vPulse=.75+.25*sin(uTime*2.0+aPhase);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=4.0*uDpr;}",
      fragmentShader:"precision highp float;uniform vec3 uColor;varying float vPulse;void main(){float d=length(gl_PointCoord-vec2(.5));float a=smoothstep(.5,.12,d);if(a<.01)discard;gl_FragColor=vec4(uColor,a*vPulse);}",
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
    });
    this.packetCloud=new THREE.Points(geometry,material);
    this.group.add(this.packetCloud);
    this.packetState=Array.from({length:this.packetCount},(_,index)=>({
      edgeIndex:index%Math.max(1,this.edges.length),
      progress:Math.random(),
      direction:index%3===0?-1:1,
      speed:.13+Math.random()*.18,
      position:new THREE.Vector3()
    }));
  }

  updatePackets(delta,scroll=0) {
    if(!this.packetCloud||!this.edges.length)return;
    const positions=this.packetCloud.geometry.attributes.position.array;
    const speedBoost=1+Math.min(2.2,Math.abs(scroll)*2.2);
    this.packetState.forEach((packet,index)=>{
      const edge=this.edges[packet.edgeIndex%this.edges.length];
      const from=this.nodes.get(edge.fromId);
      const to=this.nodes.get(edge.toId);
      const start=from?from.mesh.position:edge.a;
      const end=to?to.mesh.position:edge.b;
      packet.progress+=delta*packet.speed*speedBoost*packet.direction;
      if(packet.progress>=1){packet.progress=1;packet.direction=-1;}
      if(packet.progress<=0){packet.progress=0;packet.direction=1;}
      packet.position.copy(start).lerp(end,packet.progress);
      packet.position.z+=.06;
      const offset=index*3;
      positions[offset]=packet.position.x;
      positions[offset+1]=packet.position.y;
      positions[offset+2]=packet.position.z;
    });
    this.packetCloud.material.uniforms.uTime.value+=delta;
    this.packetCloud.material.uniforms.uDpr.value=Math.min(devicePixelRatio||1,2);
    this.packetCloud.geometry.attributes.position.needsUpdate=true;
  }

  updateLayout() {
    const rect=this.stage.getBoundingClientRect();
    const viewportHeight=innerHeight,viewportWidth=innerWidth;
    if(rect.bottom<0||rect.top>viewportHeight){
      this.group.visible=false;
      return;
    }
    this.group.visible=true;
    const distance=this.engine.camera.position.z+3.2;
    const viewHeight=2*distance*Math.tan(THREE.MathUtils.degToRad(this.engine.camera.fov/2));
    const viewWidth=viewHeight*this.engine.camera.aspect;
    const centerX=rect.left+rect.width/2,centerY=rect.top+rect.height/2;
    this.group.position.set(
      (centerX/viewportWidth-.5)*viewWidth,
      (.5-centerY/viewportHeight)*viewHeight,
      -3.2
    );
    const fit=Math.min((rect.width/viewportWidth*viewWidth)/11.5,(rect.height/viewportHeight*viewHeight)/9.5);
    this.group.scale.setScalar(THREE.MathUtils.clamp(fit,.48,1.25));
    if(this.controls&&!this.selected)this.controls.target.copy(this.group.position);
  }

  update(time,delta=.016,scroll=0) {
    this.updateLayout();
    if(!this.group.visible)return;
    this.group.updateMatrixWorld(true);
    this._dirtyInstances.clear();
    const motionReduced=document.body.classList.contains("effects-reduced")||matchMedia("(prefers-reduced-motion: reduce)").matches;

    for(const [id,node] of this.nodes){
      if(node.core){
        node.mesh.rotation.y=time*.13;
        node.mesh.userData.ring.rotation.z=-time*.18;
        continue;
      }
      const visible=this.activeFilter==="all"||node.category===this.activeFilter;
      const matches=!this.activeQuery||id.includes(this.activeQuery)||
        (node.module?.title||"").toLowerCase().includes(this.activeQuery);
      const focused=!this.hovered||this.hovered===id||
        node.category===this.nodes.get(this.hovered)?.category;
      const bright=visible&&matches&&focused;

      const target=this._target;
      if(node.hasTarget)target.copy(node.target);
      else if(this.view==="topology"){
        const orbitTime=(document.body.classList.contains("effects-reduced")||matchMedia("(prefers-reduced-motion: reduce)").matches)?time*.2:time;
        const angle=orbitTime*node.orbitSpeed;
        const offset=node.orbitOffset;
        const cos=Math.cos(angle),sin=Math.sin(angle);
        target.copy(node.orbitCenter);
        target.x+=offset.x*cos+offset.z*sin;
        target.y+=offset.y;
        target.z+=-offset.x*sin+offset.z*cos;
      }else target.copy(node.position);

      const focusedNode=this.hovered?this.nodes.get(this.hovered):null;
      if(focusedNode&&id!==this.hovered&&node.category===focusedNode.category){
        const lean=this._lean.copy(focusedNode.mesh.position).sub(node.mesh.position);
        lean.z=0;
        if(lean.lengthSq()>0)lean.setLength(.12);
        target.add(lean);
      }

      node.mesh.position.lerp(target,.075);
      node.mesh.rotation.y=time*(motionReduced?.036:.18)+node.position.y*.08;
      node.mesh.scale.setScalar(!visible ? 0.001 : (this.hovered===id ? 1.5 : 1));
      node.mesh.updateMatrix();
      node.instanceMesh.setMatrixAt(node.instanceId,node.mesh.matrix);
      this._colorScratch.copy(node.color).multiplyScalar(bright?1:.25);
      node.instanceMesh.setColorAt(node.instanceId,this._colorScratch);
      this._dirtyInstances.add(node.instanceMesh);
    }

    for(const instances of this._dirtyInstances){
      instances.instanceMatrix.needsUpdate=true;
      if(instances.instanceColor)instances.instanceColor.needsUpdate=true;
    }

    for(const edge of this.edges){
      const from=this.nodes.get(edge.fromId);
      const to=this.nodes.get(edge.toId);
      const start=from?from.mesh.position:edge.a;
      const end=to?to.mesh.position:edge.b;
      const position=edge.line.geometry.attributes.position;
      position.setXYZ(0,start.x,start.y,start.z);
      position.setXYZ(1,end.x,end.y,end.z);
      position.needsUpdate=true;
      const focusedNode=this.hovered?this.nodes.get(this.hovered):null;
      const onPath=this.hovered&&(edge.fromId===this.hovered||edge.toId===this.hovered);
      edge.line.material.opacity=this.hovered
        ? (onPath ? .98 : (focusedNode && edge.category===focusedNode.category ? .38 : .045))
        : edge.line.userData.baseOpacity;
    }

    this.updatePackets(delta*(motionReduced ? 0.2 : 1),motionReduced?0:scroll);
    if(!document.body.classList.contains("effects-reduced")&&
       !matchMedia("(prefers-reduced-motion: reduce)").matches&&
       performance.now()-this._lastControlsInteraction>1000){
      const target=this.controls.target;
      const dx=this.engine.camera.position.x-target.x;
      const dz=this.engine.camera.position.z-target.z;
      const angle=.05*delta,cos=Math.cos(angle),sin=Math.sin(angle);
      this.engine.camera.position.x=target.x+dx*cos-dz*sin;
      this.engine.camera.position.z=target.z+dx*sin+dz*cos;
    }
    this.controls?.update();
    this.updateNodeLabel();
  }

  updateNodeLabel() {
    if(!this.label)return;
    if(!this.hovered){
      this.label.hidden=true;
      return;
    }
    const node=this.nodes.get(this.hovered);
    if(!node||node.core){
      this.label.hidden=true;
      return;
    }
    this._world.copy(node.mesh.position).applyMatrix4(this.group.matrixWorld).project(this.engine.camera);
    const rect=this.stage.getBoundingClientRect();
    this.label.textContent=node.module.title;
    this.label.style.left=((this._world.x*.5+.5)*innerWidth-rect.left)+"px";
    this.label.style.top=((-this._world.y*.5+.5)*innerHeight-rect.top)+"px";
    this.label.hidden=false;
  }

  pointerFromEvent(event) {
    const rect=this.stage.getBoundingClientRect();
    this.pointer.set(
      ((event.clientX-rect.left)/rect.width)*2-1,
      -((event.clientY-rect.top)/rect.height)*2+1
    );
  }

  hitTest(event) {
    this.pointerFromEvent(event);
    this.raycaster.setFromCamera(this.pointer,this.engine.camera);
    const hits=this.raycaster.intersectObjects([...this.instanceMeshes.values()],false);
    const hit=hits[0];
    if(!hit||hit.instanceId===undefined)return null;
    const id=hit.object.userData.skillIds[hit.instanceId];
    return id||null;
  }

  onMove(event) {
    if(!this.group.visible||!this.stage.getBoundingClientRect().contains(event.clientX,event.clientY)){
      this.hovered=null;
      return;
    }
    const now=performance.now();
    if(now-this._lastRaycast<50)return;
    this._lastRaycast=now;
    this.hovered=this.hitTest(event);
  }

  onClick(event) {
    if(!this.group.visible||!this.stage.getBoundingClientRect().contains(event.clientX,event.clientY))return;
    const id=this.hitTest(event);
    if(id)this.select(id);
  }

  filter(category){this.activeFilter=category;}
  search(value){this.activeQuery=(value||"").trim().toLowerCase();}

  resetCamera() {
    this.selected=null;
    this.closePanel();
    this.engine.camera.position.set(0,0,11);
    this.controls?.target.set(0,0,-3.2);
    if(document.body.classList.contains("effects-reduced")||matchMedia("(prefers-reduced-motion: reduce)").matches){
      this.controls?.target.copy(this.group.position);
      this.controls?.update();
      return;
    }
    this.gsap.to(this.engine.camera.position,{
      x:0,y:0,z:11,duration:.9,ease:"power3.inOut"
    });
    this.gsap.to(this.controls.target,{
      x:this.group.position.x,y:this.group.position.y,z:this.group.position.z,
      duration:.9,ease:"power3.inOut"
    });
  }

  morph(view) {
    this.view=view;
    const categoryIndex=new Map(this.categories.map((category,index)=>[category.id,index]));
    for(const [id,node] of this.nodes){
      if(node.core)continue;
      if(view==="topology"){
        node.hasTarget=false;
        continue;
      }
      const index=this.modules.findIndex(module=>module.id===id);
      const groupIndex=categoryIndex.get(node.category)||0;
      let x,y,z;
      if(view==="timeline"){
        x=-5.4+(index%12)*.96;
        y=2.55-Math.floor(index/12)*1.7;
        z=Math.sin(index*.8)*.45;
      }else{
        const angle=2*Math.PI*groupIndex/this.categories.length-Math.PI/2;
        x=Math.cos(angle)*4+Math.cos(index*1.7)*.72;
        y=Math.sin(angle)*4+Math.sin(index*1.7)*.72;
        z=(groupIndex%2===0?-.6:.6)+Math.cos(index)*.28;
      }
      node.target.copy(node.mesh.position);
      node.hasTarget=true;
      if(document.body.classList.contains("effects-reduced")||matchMedia("(prefers-reduced-motion: reduce)").matches){
        node.target.set(x,y,z);
        node.mesh.position.set(x,y,z);
      }else this.gsap.to(node.target,{x,y,z,duration:.9,ease:"power3.inOut"});
    }
  }

  select(id) {
    const node=this.nodes.get(id);
    if(!node||node.core)return;
    this.selected=id;
    this.group.updateMatrixWorld(true);
    this._world.copy(node.mesh.position).applyMatrix4(this.group.matrixWorld);
    if(document.body.classList.contains("effects-reduced")||matchMedia("(prefers-reduced-motion: reduce)").matches){
      this.engine.camera.position.set(this._world.x,this._world.y,this._world.z+11);
      this.controls.target.set(this._world.x,this._world.y,this._world.z);
      this.controls.update();
    }else{
      this.gsap.to(this.engine.camera.position,{
        x:this._world.x,y:this._world.y,z:this._world.z+11,
        duration:1.1,ease:"power3.inOut"
      });
      this.gsap.to(this.controls.target,{
        x:this._world.x,y:this._world.y,z:this._world.z,
        duration:1.1,ease:"power3.inOut"
      });
    }
    this.openPanel(node.module);
    document.querySelectorAll("[data-accessible-skill]").forEach(button=>{
      button.classList.toggle("is-active",button.dataset.accessibleSkill===id);
    });
  }

  openPanel(module) {
    const panel=document.querySelector("#skillSidePanel");
    if(!panel)return;
    const put=(id,value)=>{
      const element=document.getElementById(id);
      if(element)element.textContent=value||"";
    };
    put("skillPanelCategory",module.category);
    put("skillPanelTitle",module.title);
    put("skillPanelMeaning",module.meaning);
    put("skillPanelWhy",module.why);
    put("skillPanelPractice",module.practice);
    put("skillPanelChecks",module.checks);
    const related=document.querySelector("#skillRelated");
    if(related){
      related.replaceChildren();
      this.modules.filter(item=>item.categoryId===module.categoryId&&item.id!==module.id).slice(0,5).forEach(item=>{
        const button=document.createElement("button");
        button.type="button";
        button.className="related-chip";
        button.textContent=item.title;
        button.addEventListener("click",()=>this.select(item.id));
        related.append(button);
      });
    }
    panel.classList.add("is-open");
    panel.setAttribute("aria-hidden","false");
    panel.scrollTop=0;
    panel.querySelector("#skillPanelClose")?.focus({preventScroll:true});
  }

  closePanel() {
    const panel=document.querySelector("#skillSidePanel");
    panel?.classList.remove("is-open");
    panel?.setAttribute("aria-hidden","true");
    this.selected=null;
  }

  ping() {
    if(document.body.classList.contains("effects-reduced")||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    this.engine.triggerPing(this.group.position);
    const ring=new THREE.Mesh(
      new THREE.RingGeometry(.35,.43,72),
      new THREE.MeshBasicMaterial({
        color:0xd946ef,transparent:true,opacity:.9,
        side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending
      })
    );
    ring.position.set(0,0,.25);
    this.group.add(ring);
    this.gsap.fromTo(ring.scale,{x:.1,y:.1},{
      x:10,y:10,duration:1.2,ease:"power2.out",
      onComplete:()=>{
        this.group.remove(ring);
        ring.geometry.dispose();
        ring.material.dispose();
      }
    });
    this.edges.forEach((edge,index)=>{
      this.gsap.fromTo(edge.line.material,{opacity:.15},{
        opacity:.85,duration:.2,repeat:2,yoyo:true,delay:index*.01
      });
    });
  }

  destroy() {
    this.unregister?.();
    this.stage.removeEventListener("click",this._click);
    this.stage.removeEventListener("dblclick",this._doubleClick);
    this.stage.removeEventListener("pointermove",this._move);
    this.stage.removeEventListener("pointerleave",this._leave);
    this.controls?.dispose();
    this.gsap.killTweensOf(this.group);
    this.gsap.killTweensOf(this.engine.camera.position);
    this.gsap.killTweensOf(this.controls?.target);
    this.label?.remove();
    this.group.traverse(object=>{
      object.geometry?.dispose?.();
      if(Array.isArray(object.material))object.material.forEach(material=>material.dispose?.());
      else object.material?.dispose?.();
    });
    this.engine.scene.remove(this.group);
    this.engine.camera.fov=this._cameraStart.fov;
    this.engine.camera.position.copy(this._cameraStart.position);
    this.engine.camera.lookAt(0,0,0);
    this.engine.camera.updateProjectionMatrix();
  }
}
