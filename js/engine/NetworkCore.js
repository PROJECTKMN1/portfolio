import * as THREE from "three";

const NAV_SELECTOR=".site-header,.main-nav,.menu-toggle";

const categories=[
  {id:"routing",name:"Routing",color:0xA78BFA,ring:0,angle:-Math.PI/2},
  {id:"switching",name:"Switching",color:0x8B5CF6,ring:1,angle:0},
  {id:"wan",name:"WAN & ISP",color:0xD946EF,ring:2,angle:Math.PI/2},
  {id:"windows",name:"Server",color:0xC4B5FD,ring:0,angle:Math.PI/2},
  {id:"linux-security",name:"Linux & Security",color:0xF0ABFC,ring:1,angle:Math.PI}
];
const ringSpecs=[
  {radius:1.25,tilt:70*Math.PI/180,speed:.15,color:0x8B5CF6},
  {radius:1.6,tilt:20*Math.PI/180,speed:-.10,color:0xA78BFA},
  {radius:2.0,tilt:-45*Math.PI/180,speed:.07,color:0xD946EF}
];

export class NetworkCore{
  constructor({engine,gsap,host=null,scale=1,interactive=true}){
    this.engine=engine;this.gsap=gsap;this.host=host;this.scale=scale;this.interactive=interactive;
    this.group=new THREE.Group();this.group.name="network-core";
    this.nodes=[];this.rings=[];this.layers=[];this.packets=[];this.hitTargets=[];
    this.raycaster=new THREE.Raycaster();this.ndc=new THREE.Vector2();
    this.tmpWorld=new THREE.Vector3();this.tmpLocal=new THREE.Vector3();
    this.dragging=false;this.lastPointer=new THREE.Vector2();this.angularVelocity=0;
    this.releaseTime=0;this.lastScroll=window.scrollY;this.lastPointerMove=0;
    this.hovered=null;this.disposed=false;this.opacityScale=1;
    this.onLayout=()=>this.syncAnchor();
    this.label=document.createElement("div");
    this.label.className="core-node-label";this.label.setAttribute("aria-hidden","true");
    this.label.hidden=true;document.body.append(this.label);
  }
  registerLayer(material,baseOpacity,uniformName=null){
    this.layers.push({material,baseOpacity,uniformName});
  }
  makeNode(category){
    let mesh;
    const color=category.color;
    if(category.id==="routing"){
      mesh=new THREE.Mesh(new THREE.CylinderGeometry(.10,.10,.06,24),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95}));
    }else if(category.id==="switching"){
      mesh=new THREE.Mesh(new THREE.BoxGeometry(.20,.06,.12),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95}));
    }else if(category.id==="wan"){
      mesh=new THREE.Mesh(new THREE.OctahedronGeometry(.11),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95}));
    }else if(category.id==="windows"){
      mesh=new THREE.Group();
      const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95});
      const lower=new THREE.Mesh(new THREE.BoxGeometry(.14,.05,.12),material);
      const upper=new THREE.Mesh(new THREE.BoxGeometry(.14,.05,.12),material);
      upper.position.y=.075;mesh.add(lower,upper);
    }else{
      mesh=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.05,6),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.95}));
    }
    mesh.name="network-node-"+category.id;
    return mesh;
  }
  init(){
    const mobile=matchMedia("(max-width:640px)").matches;
    const fresnelVertex=`varying vec3 vNormal;varying vec3 vViewPosition;void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.0);vNormal=normalize(normalMatrix*normal);vViewPosition=-mvPosition.xyz;gl_Position=projectionMatrix*mvPosition;}`;
    const fresnelFragment=`uniform vec3 uBase;uniform vec3 uRim;uniform float uPower;uniform float uOpacity;varying vec3 vNormal;varying vec3 vViewPosition;void main(){vec3 n=normalize(vNormal);vec3 v=normalize(vViewPosition);float fresnel=pow(1.0-max(dot(n,v),0.0),uPower);vec3 color=mix(uBase,uRim,clamp(fresnel,0.0,1.0));gl_FragColor=vec4(color,uOpacity);}`;
    const crystalMaterial=new THREE.ShaderMaterial({
      uniforms:{uBase:{value:new THREE.Color("#1A0B3B")},uRim:{value:new THREE.Color("#A78BFA")},uPower:{value:2.5},uOpacity:{value:.85}},
      vertexShader:fresnelVertex,fragmentShader:fresnelFragment,transparent:true,depthWrite:false
    });
    const crystal=new THREE.Mesh(new THREE.IcosahedronGeometry(.62,mobile?0:1),crystalMaterial);
    crystal.name="core-crystal";this.group.add(crystal);this.crystal=crystal;this.registerLayer(crystalMaterial,.85,"uOpacity");

    const nucleusMaterial=new THREE.MeshBasicMaterial({color:0xF0ABFC,transparent:true,opacity:.95});
    this.nucleus=new THREE.Mesh(new THREE.SphereGeometry(.22,mobile?12:24,mobile?12:24),nucleusMaterial);
    this.group.add(this.nucleus);this.registerLayer(nucleusMaterial,.95);

    const shellGeometry=new THREE.IcosahedronGeometry(.95,mobile?1:2);
    const wire=new THREE.LineSegments(new THREE.EdgesGeometry(shellGeometry),new THREE.LineBasicMaterial({color:0x8B5CF6,transparent:true,opacity:.35}));
    wire.name="core-wire-shell";this.group.add(wire);this.wire=wire;this.registerLayer(wire.material,.35);

    ringSpecs.forEach((spec,index)=>{
      const ringGroup=new THREE.Group();ringGroup.rotation.x=spec.tilt;
      const torus=new THREE.Mesh(
        new THREE.TorusGeometry(spec.radius,.008,mobile?6:8,mobile?64:128),
        new THREE.MeshBasicMaterial({color:spec.color,transparent:true,opacity:.55})
      );
      torus.rotation.z=0;ringGroup.add(torus);ringGroup.userData.speed=spec.speed;
      this.group.add(ringGroup);this.rings.push(ringGroup);this.registerLayer(torus.material,.55);
    });

    categories.forEach(category=>{
      const ring=this.rings[category.ring];const radius=ringSpecs[category.ring].radius;
      const node=this.makeNode(category);
      node.position.set(Math.cos(category.angle)*radius,Math.sin(category.angle)*radius,0);
      ring.add(node);
      this.nodes.push({category,ring,mesh:node,angle:category.angle,baseScale:1});
      this.registerLayer(node.children?.length?node.children[0].material:node.material,.95);
    });

    const linkPositions=new Float32Array(this.nodes.length*6);
    const linkGeometry=new THREE.BufferGeometry();
    linkGeometry.setAttribute("position",new THREE.BufferAttribute(linkPositions,3).setUsage(THREE.DynamicDrawUsage));
    this.links=new THREE.LineSegments(linkGeometry,new THREE.LineBasicMaterial({color:0xA78BFA,transparent:true,opacity:.35}));
    this.group.add(this.links);this.registerLayer(this.links.material,.35);

    const packetPositions=new Float32Array(10*3);
    const packetGeometry=new THREE.BufferGeometry();
    packetGeometry.setAttribute("position",new THREE.BufferAttribute(packetPositions,3).setUsage(THREE.DynamicDrawUsage));
    const packetMaterial=new THREE.ShaderMaterial({
      uniforms:{uPixelRatio:{value:this.engine.renderer.getPixelRatio()},uOpacity:{value:.95}},
      vertexShader:`uniform float uPixelRatio;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=4.0*uPixelRatio;gl_Position=projectionMatrix*mv;}`,
      fragmentShader:`uniform float uOpacity;void main(){float d=length(gl_PointCoord-vec2(.5));float a=smoothstep(.5,.12,d);if(a<.01)discard;gl_FragColor=vec4(vec3(1.0,.94,1.0),a*uOpacity);}`,
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
    });
    this.packetCloud=new THREE.Points(packetGeometry,packetMaterial);this.group.add(this.packetCloud);
    for(let i=0;i<10;i++)this.packets.push({node:i%this.nodes.length,t:(i/10)*2,speed:.4+(i%4)*.13});
    this.registerLayer(packetMaterial,.95,"uOpacity");

    const haloMaterial=new THREE.ShaderMaterial({
      uniforms:{uColor:{value:new THREE.Color("#8B5CF6")},uOpacity:{value:.25}},
      vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader:`uniform vec3 uColor;uniform float uOpacity;varying vec2 vUv;void main(){float d=length(vUv-.5)*2.0;float a=exp(-d*d*5.5)*uOpacity;gl_FragColor=vec4(uColor,a);}`,
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide
    });
    const halo=new THREE.Mesh(new THREE.PlaneGeometry(4,4),haloMaterial);
    halo.position.z=-.65;this.group.add(halo);this.registerLayer(haloMaterial,.25,"uOpacity");

    this.group.scale.setScalar(this.scale);
    this.engine.scene.add(this.group);
    this.hitTargets=this.nodes.map(node=>node.mesh);
    if(this.host)this.syncAnchor();
    if(this.interactive)this.bindInteraction();
    this._removeUpdater=this.engine.addUpdater(({time,delta,scroll})=>this.update(time,delta,scroll));
    window.addEventListener("resize",this.onLayout,{passive:true});
    window.addEventListener("scroll",this.onLayout,{passive:true});
    return this;
  }
  syncAnchor(){
    if(!this.host||this.disposed)return;
    const rect=this.host.getBoundingClientRect();
    const width=innerWidth,height=innerHeight;
    const viewHeight=2*this.engine.camera.position.z*Math.tan(THREE.MathUtils.degToRad(this.engine.camera.fov/2));
    const viewWidth=viewHeight*this.engine.camera.aspect;
    const centerX=rect.left+rect.width/2,centerY=rect.top+rect.height/2;
    this.anchor.set(
      (centerX/width*2-1)*viewWidth/2,
      (1-centerY/height*2)*viewHeight/2,
      0
    );
    this.group.position.copy(this.anchor);
  }
  get anchor(){if(!this._anchor)this._anchor=new THREE.Vector3();return this._anchor;}
  bindInteraction(){
    this.onPointerDown=event=>{
      if(event.target.closest(NAV_SELECTOR))return;
      const rect=this.host?.getBoundingClientRect();
      if(rect&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom))return;
      this.dragging=true;this.lastPointer.set(event.clientX,event.clientY);
      this.group.userData.dragStart=performance.now()/1000;
      this.host?.setPointerCapture?.(event.pointerId);
    };
    this.onPointerMove=event=>{
      if(event.target.closest(NAV_SELECTOR)){this.hideLabel();this.externalHover=false;this.setHovered(null);return;}
      if(matchMedia("(pointer:coarse)").matches&&!this.dragging)return;
      const hostRect=this.host?.getBoundingClientRect();
      if(!this.dragging&&hostRect&&(event.clientX<hostRect.left||event.clientX>hostRect.right||event.clientY<hostRect.top||event.clientY>hostRect.bottom)){this.hideLabel();if(!this.externalHover)this.setHovered(null);return;}
      this.ndc.set(event.clientX/innerWidth*2-1,-event.clientY/innerHeight*2+1);
      this.lastPointerMove=performance.now()/1000;
      if(this.dragging){
        const dx=event.clientX-this.lastPointer.x;
        const dy=event.clientY-this.lastPointer.y;
        this.angularVelocity=dx*.006;
        this.group.rotation.y+=dx*.006;
        this.group.rotation.x=THREE.MathUtils.clamp(this.group.rotation.x+dy*.004,-.6,.6);
        this.lastPointer.set(event.clientX,event.clientY);
      }else this.pickNode(event);
    };
    this.onPointerUp=()=>{
      if(this.dragging){this.dragging=false;this.releaseTime=performance.now()/1000;}
    };
    this.onClick=event=>{
      if(!this.interactive||event.target.closest(NAV_SELECTOR))return;
      const rect=this.host?.getBoundingClientRect();
      if(rect&&(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom))return;
      this.ndc.set(event.clientX/innerWidth*2-1,-event.clientY/innerHeight*2+1);
      const node=this.pickNode(event);
      if(node)location.href=(document.body.dataset.base||"")+"skills/index.html?category="+encodeURIComponent(node.category.id);
    };
    document.addEventListener("pointerdown",this.onPointerDown,{passive:true});
    document.addEventListener("pointermove",this.onPointerMove,{passive:true});
    document.addEventListener("pointerup",this.onPointerUp,{passive:true});
    document.addEventListener("pointercancel",this.onPointerUp,{passive:true});
    document.addEventListener("click",this.onClick);
    if(this.host)this.host.style.touchAction="pan-y";
  }
  pickNode(event){
    this.raycaster.setFromCamera(this.ndc,this.engine.camera);
    const hits=this.raycaster.intersectObjects(this.hitTargets,true);
    const hit=hits[0]?.object;
    const selected=hit?this.nodes.find(node=>node.mesh===hit||node.mesh.children?.includes(hit)):null;
    this.setHovered(selected||null);
    if(selected)this.showLabel(selected.category.name,event.clientX,event.clientY);
    else this.hideLabel();
    return selected||null;
  }
  highlightCategory(categoryId){
    this.externalHover=Boolean(categoryId);
    const node=categoryId?this.nodes.find(item=>item.category.id===categoryId):null;
    this.setHovered(node||null);
  }
  setHovered(node){
    if(this.hovered===node)return;
    this.hovered=node;
    this.applyHighlights();
    for(let i=0;i<this.nodes.length;i++){
      const item=this.nodes[i];
      if(item===node)this.gsap?.to(item.mesh.scale,{x:1.5,y:1.5,z:1.5,duration:.2,overwrite:true});
      else this.gsap?.to(item.mesh.scale,{x:1,y:1,z:1,duration:.2,overwrite:true});
    }
  }
  applyHighlights(){
    const activeNode=this.hovered;
    for(let i=0;i<this.nodes.length;i++){
      const mesh=this.nodes[i].mesh,active=!activeNode||this.nodes[i]===activeNode;
      if(mesh.material)mesh.material.opacity=(active ? .95 : .22)*this.opacityScale;
      else for(let j=0;j<mesh.children.length;j++){
        const material=mesh.children[j].material;
        if(material)material.opacity=(active ? .95 : .22)*this.opacityScale;
      }
    }
    for(let i=0;i<this.rings.length;i++){
      const active=!activeNode||activeNode.category.ring===i;
      this.rings[i].children[0].material.opacity=(active?(activeNode ? .95 : .55):.12)*this.opacityScale;
    }
  }
  showLabel(name,x,y){
    this.label.textContent=name;this.label.hidden=false;
    this.label.style.left=(x+14)+"px";this.label.style.top=(y+14)+"px";
  }
  hideLabel(){this.label.hidden=true;}
  update(time,delta,scroll){
    if(this.disposed)return;
    if(!this.dragging&&time-this.releaseTime>1.5){
      this.group.rotation.y+=.12*delta+this.angularVelocity;
    }
    this.angularVelocity*=Math.pow(.92,delta*60);
    this.group.rotation.x=THREE.MathUtils.clamp(this.group.rotation.x,-.6,.6);
    this.wire.rotation.y-=.06*delta;
    this.nucleus.scale.setScalar(1+.075*(.5+.5*Math.sin(time*Math.PI*1.6)));
    for(let i=0;i<this.rings.length;i++)this.rings[i].rotation.y+=this.rings[i].userData.speed*delta;

    if(this.interactive){
      const pointerX=(this.ndc.x||0)*.15,pointerY=(this.ndc.y||0)*.15;
      this.group.rotation.x+=(pointerY-this.group.rotation.x)*Math.min(1,delta*1.7);
      this.group.rotation.y+=(pointerX-this.group.rotation.y)*Math.min(1,delta*1.7);
    }
    const scrollDelta=window.scrollY-this.lastScroll;
    if(scrollDelta!==0){this.group.rotation.y+=scrollDelta*.002;this.lastScroll=window.scrollY;}

    this.group.updateMatrixWorld(true);
    const pos=this.links.geometry.attributes.position.array;
    for(let i=0;i<this.nodes.length;i++){
      this.nodes[i].mesh.getWorldPosition(this.tmpWorld);
      this.group.worldToLocal(this.tmpWorld);
      const offset=i*6;
      pos[offset]=0;pos[offset+1]=0;pos[offset+2]=0;
      pos[offset+3]=this.tmpWorld.x;pos[offset+4]=this.tmpWorld.y;pos[offset+5]=this.tmpWorld.z;
    }
    this.links.geometry.attributes.position.needsUpdate=true;

    const packetPos=this.packetCloud.geometry.attributes.position.array;
    for(let index=0;index<this.packets.length;index++){
      const packet=this.packets[index];
      packet.t=(packet.t+delta*packet.speed)%2;
      const node=this.nodes[packet.node];
      node.mesh.getWorldPosition(this.tmpWorld);this.group.worldToLocal(this.tmpWorld);
      const progress=packet.t<=1?packet.t:2-packet.t;
      packetPos[index*3]=this.tmpWorld.x*progress;
      packetPos[index*3+1]=this.tmpWorld.y*progress;
      packetPos[index*3+2]=this.tmpWorld.z*progress+.04;
    }
    this.packetCloud.geometry.attributes.position.needsUpdate=true;
    this.packetCloud.material.uniforms.uPixelRatio.value=this.engine.renderer.getPixelRatio();

    if(this.host){
      if(this.interactive){
        const mobile=matchMedia("(max-width:640px)").matches;
        const hero=this.host.closest(".hero");
        const heroHeight=hero?.getBoundingClientRect().height||innerHeight;
        if(mobile){
          const progress=clamp(window.scrollY/(heroHeight*.6),0,1);
          this.group.visible=progress<1;
          this.group.scale.setScalar(this.scale*.7);
          this.setOpacity(1-progress);
          /* DOM anchor is synchronized by resize/scroll listeners. */
        }else{
          const story=document.querySelector("#about");
          const features=document.querySelector("#skills");
          const showcase=document.querySelector("#projects");
          const storyTop=story?.offsetTop||Infinity,featuresTop=features?.offsetTop||Infinity,showcaseTop=showcase?.offsetTop||Infinity;
          const y=window.scrollY;
          if(y<heroHeight*.72){
            this.group.visible=true;this.group.scale.setScalar(this.scale);this.setOpacity(1);
          }else if(y<featuresTop){
            this.group.visible=true;this.group.scale.setScalar(this.scale*.6);this.group.position.set(-5.2,-3.0,0);this.setOpacity(.35);
          }else if(y<showcaseTop){
            this.group.visible=true;this.group.scale.setScalar(this.scale*.8);this.group.position.set(0,0,0);this.setOpacity(.9);
          }else{this.group.visible=false;}
        }
      }else{}
    }
  }
  setOpacity(value){
    const alpha=THREE.MathUtils.clamp(value,0,1);this.opacityScale=alpha;
    for(let i=0;i<this.layers.length;i++){
      const layer=this.layers[i],material=layer.material;
      if(layer.uniformName&&material.uniforms?.[layer.uniformName])material.uniforms[layer.uniformName].value=layer.baseOpacity*alpha;
      else material.opacity=layer.baseOpacity*alpha;
    }
    if(this.hovered)this.applyHighlights();
  }
  destroy(){
    this.disposed=true;this._removeUpdater?.();
    window.removeEventListener("resize",this.onLayout);
    window.removeEventListener("scroll",this.onLayout);
    if(this.interactive){
      document.removeEventListener("pointerdown",this.onPointerDown);
      document.removeEventListener("pointermove",this.onPointerMove);
      document.removeEventListener("pointerup",this.onPointerUp);
      document.removeEventListener("pointercancel",this.onPointerUp);
      document.removeEventListener("click",this.onClick);
    }
    this.hideLabel();this.label.remove();this.engine.scene.remove(this.group);
    this.group.traverse(object=>{
      object.geometry?.dispose?.();
      if(Array.isArray(object.material))object.material.forEach(material=>material.dispose?.());
      else object.material?.dispose?.();
    });
  }
}
