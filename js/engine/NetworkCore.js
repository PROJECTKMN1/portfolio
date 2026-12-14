import * as THREE from "three";

const CATEGORIES = [
  { id:"routing", name:"Routing & Dynamic Routing", color:0xa78bfa, radius:1.25, speed:.15, shape:"router" },
  { id:"switching", name:"Switching & Campus Networks", color:0x8b5cf6, radius:1.6, speed:-.10, shape:"switch" },
  { id:"wan", name:"WAN & ISP Technologies", color:0xd946ef, radius:2.0, speed:.07, shape:"wan" },
  { id:"windows", name:"Server Administration", color:0xc4b5fd, radius:1.6, speed:.12, shape:"server" },
  { id:"linux", name:"Linux & Security", color:0xf0abfc, radius:1.25, speed:-.08, shape:"security" }
];

const fresnelVertex = "varying vec3 vNormal; varying vec3 vView; void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.0);vNormal=normalize(normalMatrix*normal);vView=normalize(-mvPosition.xyz);gl_Position=projectionMatrix*mvPosition;}";
const fresnelFragment = "uniform vec3 uBase; uniform vec3 uRim; uniform float uPower; uniform float uOpacity; varying vec3 vNormal; varying vec3 vView; void main(){float fresnel=pow(1.0-abs(dot(normalize(vNormal),normalize(vView))),uPower);vec3 color=mix(uBase,uRim,fresnel);gl_FragColor=vec4(color,uOpacity*(.62+fresnel*.38));}";
const packetVertex = "attribute float aPhase; uniform float uTime; varying float vPulse; void main(){vPulse=.7+.3*sin(uTime*2.0+aPhase);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=4.0;}";
const packetFragment = "precision highp float; uniform vec3 uColor; varying float vPulse; void main(){float d=length(gl_PointCoord-vec2(.5));float alpha=1.0-smoothstep(.12,.5,d);if(alpha<.01)discard;gl_FragColor=vec4(uColor,alpha*vPulse);}";
const haloVertex = "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}";
const haloFragment = "varying vec2 vUv; uniform vec3 uColor; uniform float uOpacity; void main(){float d=distance(vUv,vec2(.5));float a=exp(-d*d*26.0)*uOpacity;gl_FragColor=vec4(uColor,a);}";

function deviceMesh(THREE, category) {
  const material = new THREE.MeshBasicMaterial({ color: category.color });
  if (category.shape === "router") return new THREE.Mesh(new THREE.CylinderGeometry(.10,.10,.06,24), material);
  if (category.shape === "switch") return new THREE.Mesh(new THREE.BoxGeometry(.20,.06,.12), material);
  if (category.shape === "wan") return new THREE.Mesh(new THREE.OctahedronGeometry(.11,0), material);
  if (category.shape === "server") {
    const group = new THREE.Group();
    const box = new THREE.BoxGeometry(.14,.05,.12);
    const upper = new THREE.Mesh(box,material); upper.position.y=.035;
    const lower = new THREE.Mesh(box,material); lower.position.y=-.035;
    group.add(upper,lower); return group;
  }
  return new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.05,6), material);
}

/** One reusable purple Network Core retained by the shared WebGL engine. */
export function getOrCreateNetworkCore(THREE, engine, gsap=null) {
  if (engine.networkCore) return engine.networkCore;

  const group = new THREE.Group();
  group.name = "NetworkCore";
  engine.scene.add(group);

  // C1 — Fresnel crystal.
  const crystal = new THREE.Mesh(
    new THREE.IcosahedronGeometry(.62,1),
    new THREE.ShaderMaterial({
      uniforms: {
        uBase:{value:new THREE.Color(0x1a0b3b)},
        uRim:{value:new THREE.Color(0xa78bfa)},
        uPower:{value:2.5},
        uOpacity:{value:.85}
      },
      vertexShader:fresnelVertex,
      fragmentShader:fresnelFragment,
      transparent:true,
      depthWrite:false
    })
  );
  group.add(crystal);

  // C2 — Nucleus.
  const nucleus = new THREE.Mesh(
    new THREE.SphereGeometry(.22,24,24),
    new THREE.MeshBasicMaterial({color:0xf0abfc})
  );
  group.add(nucleus);

  // C3 — Counter-rotating wire shell.
  const wireGeometry = new THREE.IcosahedronGeometry(.95,2);
  const wireEdges = new THREE.EdgesGeometry(wireGeometry);
  wireGeometry.dispose();
  const wire = new THREE.LineSegments(
    wireEdges,
    new THREE.LineBasicMaterial({color:0x8b5cf6,transparent:true,opacity:.35})
  );
  group.add(wire);

  // C4 — Three orbit rings.
  const ringSpecs = [
    {radius:1.25,color:0x8b5cf6,tilt:70,speed:.15},
    {radius:1.6,color:0xa78bfa,tilt:20,speed:-.10},
    {radius:2.0,color:0xd946ef,tilt:-45,speed:.07}
  ];
  const rings = ringSpecs.map(spec => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(spec.radius,.008,8,128),
      new THREE.MeshBasicMaterial({color:spec.color,transparent:true,opacity:.55})
    );
    ring.rotation.x = THREE.MathUtils.degToRad(spec.tilt);
    group.add(ring);
    return {mesh:ring,speed:spec.speed};
  });

  // C5/C6 — Five category devices and direct nucleus links.
  const nodes = [];
  const links = [];
  const alignScratch = new THREE.Vector3();
  CATEGORIES.forEach((category,index) => {
    const angle = index * Math.PI * 2 / CATEGORIES.length - Math.PI / 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(angle)*category.radius,Math.sin(angle)*category.radius,.08*(index-2));
    const mesh = deviceMesh(THREE,category);
    pivot.add(mesh);
    group.add(pivot);
    nodes.push({
      category,pivot,mesh,
      scaleTarget:new THREE.Vector3(1,1,1),
      worldPosition:new THREE.Vector3(),
      baseAngle:angle,
      orbitAngle:angle
    });

    const positions = new Float32Array([0,0,0,pivot.position.x,pivot.position.y,pivot.position.z]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
    const line = new THREE.Line(
      geometry,
      new THREE.LineBasicMaterial({color:0xa78bfa,transparent:true,opacity:.35})
    );
    group.add(line);
    links.push({line,pivot});
  });

  // C7 — Ten circular packet sprites.
  const packetCount = 10;
  const packetPositions = new Float32Array(packetCount*3);
  const packetPhases = new Float32Array(packetCount);
  const packetStates = Array.from({length:packetCount},(_,index)=>({
    node:index%nodes.length,
    progress:(index%2)*.42,
    direction:index%2===0?1:-1,
    speed:.4+(index%5)*.1
  }));
  packetStates.forEach((state,index)=>{packetPhases[index]=index*1.73;});
  const packetGeometry = new THREE.BufferGeometry();
  packetGeometry.setAttribute("position",new THREE.BufferAttribute(packetPositions,3).setUsage(THREE.DynamicDrawUsage));
  packetGeometry.setAttribute("aPhase",new THREE.BufferAttribute(packetPhases,1));
  const packetMaterial = new THREE.ShaderMaterial({
    uniforms:{uTime:{value:0},uColor:{value:new THREE.Color(0xf0abfc)}},
    vertexShader:packetVertex,
    fragmentShader:packetFragment,
    transparent:true,
    depthWrite:false,
    blending:THREE.AdditiveBlending
  });
  const packets = new THREE.Points(packetGeometry,packetMaterial);
  group.add(packets);

  // C8 — Additive radial halo.
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(4,4),
    new THREE.ShaderMaterial({
      uniforms:{uColor:{value:new THREE.Color(0x8b5cf6)},uOpacity:{value:.25}},
      vertexShader:haloVertex,
      fragmentShader:haloFragment,
      transparent:true,
      depthWrite:false,
      blending:THREE.AdditiveBlending,
      side:THREE.DoubleSide
    })
  );
  halo.position.z=-.6;
  group.add(halo);

  // Accessible labels for the five interactive category nodes.
  let labelLayer = document.querySelector("#networkCoreLabels");
  if (!labelLayer) {
    labelLayer=document.createElement("div");
    labelLayer.id="networkCoreLabels";
    labelLayer.className="network-core-labels";
    labelLayer.setAttribute("aria-label","Network Core categories");
    document.body.append(labelLayer);
  }
  const labels=nodes.map(node=>{
    const button=document.createElement("button");
    button.type="button";
    button.className="network-core-label";
    button.textContent=node.category.name;
    button.dataset.category=node.category.id;
    button.addEventListener("click",()=>{
      const base=document.body.dataset.base||"";
      const href=base+"skills/index.html?cluster="+encodeURIComponent(node.category.id);
      if(window.portfolioNavigate)window.portfolioNavigate(href);
      else location.href=href;
    });
    labelLayer.append(button);
    return button;
  });

  const raycaster=new THREE.Raycaster();
  const ndc=new THREE.Vector2(2,2);
  const mouse=new THREE.Vector2();
  let hovered=-1,dragging=false,lastX=0,lastY=0,lastDrag=0,velocityX=0,velocityY=0;
  let lastScroll=window.scrollY||0;
  let alignElement=null,groupScale=1;

  function elementWorldPosition(element,z=-1.2,target=alignScratch) {
    if (!element) return target.set(3.2,0,z);
    const rect=element.getBoundingClientRect();
    const distance=engine.camera.position.z-z;
    const viewHeight=2*distance*Math.tan(THREE.MathUtils.degToRad(engine.camera.fov/2));
    const viewWidth=viewHeight*engine.camera.aspect;
    return target.set(
      ((rect.left+rect.width/2)/innerWidth-.5)*viewWidth,
      (.5-(rect.top+rect.height/2)/innerHeight)*viewHeight,
      z
    );
  }

  function setOpacity(opacity){
    const value=THREE.MathUtils.clamp(opacity,0,1);
    group.traverse(object=>{
      const materials=Array.isArray(object.material)?object.material:(object.material?[object.material]:[]);
      materials.forEach(material=>{
        if(material.userData.baseOpacity===undefined)material.userData.baseOpacity=material.opacity??1;
        material.transparent=value<1||material.transparent;
        material.opacity=material.userData.baseOpacity*value;
        if(material.uniforms?.uOpacity){
          if(material.userData.baseUniformOpacity===undefined)material.userData.baseUniformOpacity=material.uniforms.uOpacity.value;
          material.uniforms.uOpacity.value=material.userData.baseUniformOpacity*value;
        }
        if(value<1)material.depthWrite=false;
      });
    });
    group.visible=value>.002;
    labelLayer.hidden=!group.visible;
  }

  function mount(selector,scale=1) {
    alignElement=typeof selector==="string"?document.querySelector(selector):selector;
    groupScale=scale;
    group.scale.setScalar(scale);
    group.position.copy(elementWorldPosition(alignElement,-1.2));
    group.visible=true;
    setOpacity(1);
    labelLayer.hidden=false;
    updateLabels();
  }

  function setAnchor(x,y,z,scale=1,opacity=1){
    alignElement=null;
    groupScale=scale;
    group.position.set(x,y,z);
    group.scale.setScalar(scale);
    setOpacity(opacity);
    group.visible=opacity>.002;
  }

  function updateLabels() {
    if (!group.visible) {
      labels.forEach(label=>{label.hidden=true;});
      return;
    }
    group.updateMatrixWorld(true);
    for(let index=0;index<nodes.length;index++){
      const node=nodes[index],label=labels[index];
      if(index!==hovered){label.hidden=true;continue;}
      node.worldPosition.copy(node.pivot.position).applyMatrix4(group.matrixWorld).project(engine.camera);
      label.hidden=false;
      label.style.left=((node.worldPosition.x*.5+.5)*innerWidth)+"px";
      label.style.top=((-node.worldPosition.y*.5+.5)*innerHeight)+"px";
      label.style.setProperty("--core-label-color","#"+node.category.color.toString(16).padStart(6,"0"));
    }
  }

  const pickTargets=nodes.map(node=>node.mesh);
  function pick(event) {
    if (!group.visible) return -1;
    ndc.set(event.clientX/innerWidth*2-1,1-event.clientY/innerHeight*2);
    raycaster.setFromCamera(ndc,engine.camera);
    const hits=raycaster.intersectObjects(pickTargets,true);
    if (!hits.length) return -1;
    return nodes.findIndex(node=>node.mesh===hits[0].object||node.mesh.children?.includes(hits[0].object));
  }

  function onMove(event) {
    if (engine.pointerOverNav||!group.visible) return;
    if (dragging) {
      const dx=event.clientX-lastX,dy=event.clientY-lastY;
      velocityY=dx*.006;
      velocityX=dy*.006;
      group.rotation.y+=velocityY;
      group.rotation.x=THREE.MathUtils.clamp(group.rotation.x+velocityX,-.6,.6);
      lastX=event.clientX;lastY=event.clientY;lastDrag=performance.now();
      return;
    }
    const next=pick(event);
    if (next!==hovered) {
      if (hovered>=0) nodes[hovered].scaleTarget.set(1,1,1);
      hovered=next;
      if (hovered>=0) nodes[hovered].scaleTarget.set(1.5,1.5,1.5);
    }
    mouse.set(event.clientX/innerWidth-.5,event.clientY/innerHeight-.5);
  }

  function onDown(event) {
    if (!group.visible||engine.pointerOverNav) return;
    const hit=pick(event);
    if (hit>=0||event.target.closest?.(".portrait-frame")) {
      dragging=true;lastX=event.clientX;lastY=event.clientY;lastDrag=performance.now();
    }
  }
  function onUp(){dragging=false;}
  function onScroll(){
    const delta=window.scrollY-lastScroll;
    lastScroll=window.scrollY;
    if (!dragging&&group.visible) group.rotation.y+=delta*.002;
  }
  function onResize(){
    if (alignElement?.isConnected) group.position.copy(elementWorldPosition(alignElement,-1.2,alignScratch));
    updateLabels();
  }

  window.addEventListener("pointermove",onMove,{passive:true});
  window.addEventListener("pointerdown",onDown,{passive:true});
  window.addEventListener("pointerup",onUp,{passive:true});
  window.addEventListener("pointercancel",onUp,{passive:true});
  window.addEventListener("scroll",onScroll,{passive:true});
  window.addEventListener("resize",onResize,{passive:true});

  const unregister=engine.addUpdater(({time,delta})=>{
    if (!group.visible) return;
    if (alignElement?.isConnected) group.position.lerp(elementWorldPosition(alignElement,-1.2),.025);
    if (!dragging&&performance.now()-lastDrag>1500) {
      if (!document.body.classList.contains("effects-reduced")) group.rotation.y+=.12*delta;
    } else if (!dragging) {
      group.rotation.y+=velocityY;
      group.rotation.x=THREE.MathUtils.clamp(group.rotation.x+velocityX,-.6,.6);
      velocityY*=Math.pow(.92,delta*60);
      velocityX*=Math.pow(.92,delta*60);
    }
    if (!document.body.classList.contains("effects-reduced")) {
      wire.rotation.y-=.06*delta;
      rings.forEach(ring=>{ring.mesh.rotation.y+=ring.speed*delta;});
      const pulse=1.0+.15*(.5+.5*Math.sin(time*Math.PI*1.6));
      nucleus.scale.setScalar(pulse);
    }
    for(let index=0;index<nodes.length;index++){
      const node=nodes[index];
      node.mesh.scale.lerp(node.scaleTarget,Math.min(1,delta*12));
      node.orbitAngle+=node.category.speed*delta;
      node.pivot.position.set(
        Math.cos(node.orbitAngle)*node.category.radius,
        Math.sin(node.orbitAngle)*node.category.radius,
        .08*(index-2)
      );
      const positions=links[index].line.geometry.attributes.position.array;
      positions[0]=0;positions[1]=0;positions[2]=0;
      positions[3]=node.pivot.position.x;
      positions[4]=node.pivot.position.y;
      positions[5]=node.pivot.position.z;
      links[index].line.geometry.attributes.position.needsUpdate=true;
    }
    packetMaterial.uniforms.uTime.value=time;
    for(let index=0;index<packetStates.length;index++){
      const state=packetStates[index];
      state.progress+=delta*state.speed*state.direction;
      if(state.progress>=1){state.progress=1;state.direction=-1;}
      if(state.progress<=0){state.progress=0;state.direction=1;}
      const node=nodes[state.node].pivot.position;
      const offset=index*3,t=state.progress;
      packetPositions[offset]=node.x*t;
      packetPositions[offset+1]=node.y*t;
      packetPositions[offset+2]=node.z*t+.03;
    }
    packetGeometry.attributes.position.needsUpdate=true;
    if (!dragging) {
      group.rotation.y+=(mouse.x*.15-group.rotation.y)*.002;
      group.rotation.x+=(mouse.y*-.15-group.rotation.x)*.002;
    }
    updateLabels();
  });

  const core={
    group,
    nodes,
    mount,
    setVisible(visible){group.visible=visible;labelLayer.hidden=!visible;},
    setOpacity,
    setAnchor,
    destroy(){
      unregister();
      window.removeEventListener("pointermove",onMove);
      window.removeEventListener("pointerdown",onDown);
      window.removeEventListener("pointerup",onUp);
      window.removeEventListener("pointercancel",onUp);
      window.removeEventListener("scroll",onScroll);
      window.removeEventListener("resize",onResize);
      labels.forEach(label=>label.remove());
      group.traverse(object=>{
        object.geometry?.dispose?.();
        if(Array.isArray(object.material))object.material.forEach(material=>material.dispose?.());
        else object.material?.dispose?.();
      });
      engine.scene.remove(group);
      engine.networkCore=null;
    }
  };
  engine.networkCore=core;
  engine.setPage(engine.page);
  return core;
}
