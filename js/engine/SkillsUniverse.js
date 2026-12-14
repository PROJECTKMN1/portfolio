import * as THREE from "three";

/** 35-module skills topology. It shares the NetworkEngine renderer and canvas. */
export class SkillsUniverse {
  constructor({gsap,engine,OrbitControls,modules,categories,stage}) {
    this.gsap=gsap;this.engine=engine;this.OrbitControls=OrbitControls;this.modules=modules;this.categories=categories;this.stage=stage;
    this.group=new THREE.Group();this.group.name="network-universe";this.nodes=new Map();this.edges=[];
    this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();this.activeFilter="all";this.activeQuery="";this.hovered=null;this.selected=null;
    this.colors=[0x23d9ee,0x488dff,0x9676ff,0x43dfb0,0xffbd63];this._click=this.onClick.bind(this);this._move=this.onMove.bind(this);
  }
  init(){
    this.engine.scene.add(this.group);
    const hubs=[];
    this.categories.forEach((category,index)=>{
      const angle=(Math.PI*2*index/this.categories.length)-Math.PI/2;
      const center=new THREE.Vector3(Math.cos(angle)*4.25,Math.sin(angle)*3.05,0);
      const color=this.colors[index%this.colors.length];
      const hub=this.createHub(category,center,color);hubs.push(center.clone());
      this.nodes.set("core-"+category.id,{mesh:hub,category:category.id,core:true,position:center.clone(),topology:center.clone()});
      const members=this.modules.filter(m=>m.categoryId===category.id);
      members.forEach((module,i)=>{
        const a=(Math.PI*2*i/Math.max(1,members.length))+.28,r=1.35+(i%2)*.38;
        const position=center.clone().add(new THREE.Vector3(Math.cos(a)*r,Math.sin(a)*r,(i%3-1)*.42));
        const mesh=this.createNode(module,position,color);
        this.nodes.set(module.id,{mesh,module,category:category.id,core:false,position:position.clone(),topology:position.clone()});
        this.addEdge(center,position,color,.55,"core-"+category.id,module.id,category.id);
      });
    });
    hubs.forEach((point,i)=>this.addEdge(point,hubs[(i+1)%hubs.length],0x4e9fe5,.3));
    const ambient=new THREE.AmbientLight(0xc3eaff,.65);this.group.add(ambient);
    const light=new THREE.PointLight(0x22d3ee,30,34);light.position.set(0,5,9);this.group.add(light);
    this.controls=new this.OrbitControls(this.engine.camera,this.engine.canvas);
    this.controls.enableDamping=true;this.controls.dampingFactor=.065;this.controls.enablePan=false;this.controls.minDistance=11;this.controls.maxDistance=35;
    this.controls.target.set(0,0,0);
    this._doubleClick=()=>this.resetCamera();
    this.engine.canvas.addEventListener("click",this._click);
    this.engine.canvas.addEventListener("dblclick",this._doubleClick);
    this.engine.canvas.addEventListener("pointermove",this._move,{passive:true});
    this.unregister=this.engine.addUpdater(({time})=>this.update(time));
    this.update(0);
  }
  createHub(category,pos,color){
    const mesh=new THREE.Mesh(new THREE.IcosahedronGeometry(.46,1),new THREE.MeshStandardMaterial({color:0x102b40,emissive:color,emissiveIntensity:1.7,metalness:.55,roughness:.22}));
    mesh.position.copy(pos);mesh.userData={category:category.id,core:true};
    const halo=new THREE.Mesh(new THREE.SphereGeometry(.76,18,18),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.08,side:THREE.BackSide,depthWrite:false}));mesh.add(halo);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.68,.018,8,48),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9}));ring.rotation.x=.6;mesh.add(ring);mesh.userData.ring=ring;
    this.group.add(mesh);return mesh;
  }
  createNode(module,pos,color){
    let geometry;
    if(module.categoryId==="switching")geometry=new THREE.BoxGeometry(.3,.25,.3);
    else if(module.categoryId==="windows")geometry=new THREE.BoxGeometry(.28,.42,.27);
    else if(module.categoryId==="linux-security"){
      const shape=new THREE.Shape();shape.moveTo(0,.24);shape.lineTo(.19,.15);shape.lineTo(.16,-.1);shape.lineTo(0,-.25);shape.lineTo(-.16,-.1);shape.lineTo(-.19,.15);shape.closePath();
      geometry=new THREE.ExtrudeGeometry(shape,{depth:.08,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.02});geometry.center();
    }else geometry=new THREE.CylinderGeometry(.19,.19,.28,8);
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0x0a1b2e,emissive:color,emissiveIntensity:.55,metalness:.65,roughness:.24,transparent:true,opacity:.96}));
    mesh.position.copy(pos);mesh.userData={skillId:module.id,category:module.categoryId};
    const halo=new THREE.Mesh(new THREE.SphereGeometry(.42,14,14),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.055,side:THREE.BackSide,depthWrite:false}));
    mesh.add(halo);mesh.userData.halo=halo;
    const led=new THREE.Mesh(new THREE.SphereGeometry(.04,8,8),new THREE.MeshBasicMaterial({color:0xd8ffff}));led.position.set(0,.22,.16);mesh.add(led);
    this.group.add(mesh);return mesh;
  }
  addEdge(a,b,color,opacity,fromId=null,toId=null,category=null){
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending}));
    line.userData.baseOpacity=opacity;this.group.add(line);this.edges.push({line,a:a.clone(),b:b.clone(),fromId,toId,category});
  }
  updateLayout(){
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
  update(time){
    this.updateLayout();
    for(const [id,node] of this.nodes){
      if(node.core){node.mesh.rotation.y=time*.13;node.mesh.userData.ring.rotation.z=-time*.18;}
      else node.mesh.rotation.y=time*.18+node.position.y*.08;
      const visible=this.activeFilter==="all"||node.category===this.activeFilter;
      const matches=!this.activeQuery||id.includes(this.activeQuery)||(node.module?.title||"").toLowerCase().includes(this.activeQuery);
      const focus=!this.hovered||this.hovered===id||node.category===this.nodes.get(this.hovered)?.category;
      const bright=visible&&matches&&focus;
      node.mesh.visible=visible;
      node.mesh.material.opacity=bright?1:.12;
      node.mesh.material.emissiveIntensity=(this.selected===id?2.05:this.hovered===id?1.7:.55)*(bright?1:.18);
      if(node.mesh.userData.halo)node.mesh.userData.halo.material.opacity=this.hovered===id?.2+Math.sin(time*6)*.06:.055;
      const focused=this.hovered?this.nodes.get(this.hovered):null;
      if(focused&&!node.core&&id!==this.hovered&&node.category===focused.category){
        const lean=focused.mesh.position.clone().sub(node.position);
        if(lean.length()>0)lean.setLength(.13);
        const target=(node.target||node.position).clone().add(lean);
        node.mesh.position.lerp(target,.09);
      }else if(!node.core){
        node.mesh.position.lerp(node.target||node.position,.055);
      }
      node.mesh.scale.setScalar(this.hovered===id?1.28+Math.sin(time*5)*.035:1);
    }
    this.edges.forEach(({line,a,b})=>{
      const from=this.nodes.get(line.userData.fromId);
      const to=this.nodes.get(line.userData.toId);
      const pointA=from?from.mesh.position:a;
      const pointB=to?to.mesh.position:b;
      line.geometry.attributes.position.setXYZ(0,pointA.x,pointA.y,pointA.z);
      line.geometry.attributes.position.setXYZ(1,pointB.x,pointB.y,pointB.z);
      line.geometry.attributes.position.needsUpdate=true;
      const focused=this.hovered?this.nodes.get(this.hovered):null;
      const onPath=this.hovered&&(line.userData.fromId===this.hovered||line.userData.toId===this.hovered);
      line.material.opacity=this.hovered?(onPath?.98:(focused&&line.userData.category===focused.category?.38:.045)):line.userData.baseOpacity;
    });;
    this.controls?.update();
  }
  pointerFromEvent(event){
    const rect=this.engine.canvas.getBoundingClientRect();
    this.pointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
  }
  onMove(event){
    if(!this.group.visible||!this.stage.getBoundingClientRect().contains(event.clientX,event.clientY))return;
    this.pointerFromEvent(event);this.raycaster.setFromCamera(this.pointer,this.engine.camera);
    const meshes=[...this.nodes.values()].filter(n=>!n.core).map(n=>n.mesh);
    const hit=this.raycaster.intersectObjects(meshes,false)[0];
    this.hovered=hit?.object?.userData?.skillId||null;
  }
  onClick(event){
    if(!this.group.visible||!this.stage.getBoundingClientRect().contains(event.clientX,event.clientY))return;
    this.pointerFromEvent(event);this.raycaster.setFromCamera(this.pointer,this.engine.camera);
    const meshes=[...this.nodes.values()].filter(n=>!n.core).map(n=>n.mesh);
    const hit=this.raycaster.intersectObjects(meshes,false)[0];
    if(hit?.object?.userData?.skillId)this.select(hit.object.userData.skillId);
  }
  filter(category){this.activeFilter=category;}
  search(value){this.activeQuery=(value||"").trim().toLowerCase();}
  resetCamera(){
    if(!this.controls)return;
    this.gsap.to(this.engine.camera.position,{x:this.group.position.x,y:this.group.position.y,z:this.group.position.z+22,duration:.9,ease:"power3.inOut"});
    this.gsap.to(this.controls.target,{x:this.group.position.x,y:this.group.position.y,z:this.group.position.z,duration:.9,ease:"power3.inOut"});
  }
  morph(view){
    const categoryIndex=new Map(this.categories.map((c,i)=>[c.id,i]));
    for(const [id,node] of this.nodes){
      if(node.core)continue;
      const index=this.modules.findIndex(m=>m.id===id),groupIndex=categoryIndex.get(node.category)||0;
      let target;
      if(view==="timeline")target=new THREE.Vector3(-5.4+(index%12)*.96,2.55-Math.floor(index/12)*1.7,Math.sin(index*.8)*.45);
      else if(view==="cluster"){const a=2*Math.PI*groupIndex/this.categories.length-Math.PI/2;target=new THREE.Vector3(Math.cos(a)*4.25+Math.cos(index*1.7)*.72,Math.sin(a)*3.05+Math.sin(index*1.7)*.72,Math.cos(index)*.28);}
      else target=node.topology;
      node.target=target.clone();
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
  }
  closePanel(){const p=document.querySelector("#skillSidePanel");p?.classList.remove("is-open");p?.setAttribute("aria-hidden","true");this.selected=null;}
  ping(){
    this.engine.triggerPing(this.group.position.clone());
    const ring=new THREE.Mesh(new THREE.RingGeometry(.35,.43,72),new THREE.MeshBasicMaterial({color:0x88f7ff,transparent:true,opacity:.9,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
    ring.position.set(0,0,.25);this.group.add(ring);
    this.gsap.fromTo(ring.scale,{x:.1,y:.1},{x:10,y:10,duration:1.8,ease:"power2.out",onComplete:()=>{this.group.remove(ring);ring.geometry.dispose();ring.material.dispose();}});
    this.edges.forEach((e,i)=>this.gsap.fromTo(e.line.material,{opacity:.15},{opacity:.85,duration:.2,repeat:2,yoyo:true,delay:i*.01}));
  }
  destroy(){this.unregister?.();this.engine.canvas.removeEventListener("click",this._click);this.engine.canvas.removeEventListener("dblclick",this._doubleClick);this.engine.canvas.removeEventListener("pointermove",this._move);this.controls?.dispose();this.group.traverse(o=>{o.geometry?.dispose?.();o.material?.dispose?.();});this.engine.scene.remove(this.group);}
}
