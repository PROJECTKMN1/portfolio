import { createNetworkDevice } from "../engine/NetworkEngine.js";

export async function initHome({THREE,gsap,engine}) {
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches||document.body.classList.contains("effects-reduced");
  if(engine){
    const deviceLayer=new THREE.Group();deviceLayer.position.set(7.3,-2.55,-2);engine.scene.add(deviceLayer);
    const router=createNetworkDevice(THREE,"router",0x22d3ee);router.scale.setScalar(.72);router.rotation.set(.2,-.35,.12);deviceLayer.add(router);
    const switcher=createNetworkDevice(THREE,"switch",0x4b8dff);switcher.scale.setScalar(.58);switcher.position.set(-1.25,-1.4,-.8);switcher.rotation.y=-.18;deviceLayer.add(switcher);
    const led=new THREE.PointLight(0x22d3ee,2.6,7);led.position.set(0,1.2,1.3);deviceLayer.add(led);
    if(!reduce){gsap.to(deviceLayer.rotation,{y:"+=.34",x:"+=.08",duration:7,ease:"sine.inOut",yoyo:true,repeat:-1});gsap.to(deviceLayer.position,{y:"+=.45",duration:4.5,ease:"sine.inOut",yoyo:true,repeat:-1});}
    engine.addUpdater(({time})=>{
      led.intensity=2.1+Math.sin(time*3.2)*.55;
      const pointerX=(window.__portfolioPointerX??innerWidth/2)/innerWidth-.5;
      deviceLayer.rotation.y+=(pointerX*.24-deviceLayer.rotation.y)*.003;
    });

    // Five miniature subnet clusters preview the full Skills Universe on the landing page.
    const teaser3D=new THREE.Group();teaser3D.position.set(-.4,-6.2,-3.4);engine.scene.add(teaser3D);
    const clusterColors=[0x23d9ee,0x488dff,0x9676ff,0x43dfb0,0xffbd63];
    const hubs=[];
    clusterColors.forEach((color,index)=>{
      const angle=Math.PI*2*index/clusterColors.length-Math.PI/2;
      const center=new THREE.Vector3(Math.cos(angle)*2.15,Math.sin(angle)*.75,Math.sin(angle*.9)*.35);
      const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.24,1),new THREE.MeshStandardMaterial({color:0x102b40,emissive:color,emissiveIntensity:1.55,metalness:.55,roughness:.22}));
      core.position.copy(center);teaser3D.add(core);hubs.push(center);
      for(let n=0;n<3;n++){
        const orbit=n*Math.PI*2/3+.35;
        const point=center.clone().add(new THREE.Vector3(Math.cos(orbit)*.5,Math.sin(orbit)*.35,.12*(n-1)));
        const node=new THREE.Mesh(new THREE.SphereGeometry(.075,10,10),new THREE.MeshBasicMaterial({color}));
        node.position.copy(point);teaser3D.add(node);
        const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([center,point]),new THREE.LineBasicMaterial({color,transparent:true,opacity:.54}));
        teaser3D.add(line);
      }
    });
    for(let i=0;i<hubs.length;i++){
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([hubs[i],hubs[(i+1)%hubs.length]]),new THREE.LineBasicMaterial({color:0x4eaee8,transparent:true,opacity:.3}));
      teaser3D.add(line);
    }
    if(!reduce)gsap.to(teaser3D.rotation,{y:Math.PI*2,duration:32,ease:"none",repeat:-1});
    engine.addUpdater(({time})=>{if(!reduce)teaser3D.position.y=-6.2+Math.sin(time*.45)*.12;});

    // Holographic portrait surface: the original HTML image remains the accessible fallback.
    const portraitFrame=document.querySelector(".portrait-frame");
    const portraitImage=portraitFrame?.querySelector("img");
    if(portraitFrame&&portraitImage){
      const imageUrl=new URL((document.body.dataset.base||"")+"assets/saydur-profile-cyber.webp",location.href).href;
      const loader=new THREE.TextureLoader();
      loader.load(imageUrl,texture=>{
        texture.colorSpace=THREE.SRGBColorSpace;
        texture.anisotropy=engine.renderer.capabilities.getMaxAnisotropy();
        const uniforms={
          uMap:{value:texture},
          uTime:{value:0},
          uMouse:{value:new THREE.Vector2(-2,-2)},
          uStrength:{value:reduce?0:.8}
        };
        const material=new THREE.ShaderMaterial({
          uniforms,
          vertexShader:`varying vec2 vUv;
            void main(){
              vUv=uv;
              gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
            }`,
          fragmentShader:`uniform sampler2D uMap;
            uniform float uTime;
            uniform vec2 uMouse;
            uniform float uStrength;
            varying vec2 vUv;
            void main(){
              vec2 uv=vUv;
              float d=distance(vUv,uMouse);
              float influence=exp(-d*18.0);
              float wave=sin(vUv.y*150.0-uTime*3.2)*0.0016;
              uv.x+=(vUv.x-.5)*influence*uStrength*.025;
              uv.y+=wave+influence*sin(vUv.x*24.0+uTime*2.0)*uStrength*.008;
              vec4 photo=texture2D(uMap,clamp(uv,vec2(.002),vec2(.998)));
              float scan=.975+.025*sin(uv.y*760.0+uTime*4.0);
              vec3 cyan=vec3(.025,.68,.92)*(.025+influence*.17);
              gl_FragColor=vec4(photo.rgb*scan+cyan,photo.a);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
          transparent:false,
          depthTest:false,
          depthWrite:false
        });
        const plane=new THREE.Mesh(new THREE.PlaneGeometry(1,1),material);
        plane.renderOrder=40;
        engine.scene.add(plane);
        portraitFrame.classList.add("portrait-shader-active");
        const syncPortrait=()=>{
          const rect=portraitImage.getBoundingClientRect();
          if(!rect.width||!rect.height){plane.visible=false;return;}
          plane.visible=rect.bottom>0&&rect.top<innerHeight;
          const z=6.5;
          const camera=engine.camera;
          const ndc=new THREE.Vector3((rect.left+rect.width/2)/innerWidth*2-1,1-(rect.top+rect.height/2)/innerHeight*2,.5);
          const ray=ndc.unproject(camera).sub(camera.position).normalize();
          const distance=(z-camera.position.z)/ray.z;
          plane.position.copy(camera.position).addScaledVector(ray,distance);
          const viewHeight=2*Math.abs(distance)*Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
          const viewWidth=viewHeight*camera.aspect;
          plane.scale.set(rect.width/innerWidth*viewWidth,rect.height/innerHeight*viewHeight,1);
          plane.quaternion.copy(camera.quaternion);
        };
        const onPortraitMove=event=>{
          const rect=portraitImage.getBoundingClientRect();
          uniforms.uMouse.value.set((event.clientX-rect.left)/rect.width,1-(event.clientY-rect.top)/rect.height);
        };
        const onPortraitLeave=()=>uniforms.uMouse.value.set(-2,-2);
        portraitFrame.addEventListener("pointermove",onPortraitMove,{passive:true});
        portraitFrame.addEventListener("pointerleave",onPortraitLeave,{passive:true});
        const onEffects=event=>{uniforms.uStrength.value=event.detail?.reduced?0:.8;};
        window.addEventListener("portfolio:effects",onEffects);
        const stopUpdating=engine.addUpdater(({time})=>{uniforms.uTime.value=time;syncPortrait();});
        syncPortrait();
        window.addEventListener("pagehide",()=>{
          stopUpdating();
          portraitFrame.removeEventListener("pointermove",onPortraitMove);
          portraitFrame.removeEventListener("pointerleave",onPortraitLeave);
          window.removeEventListener("portfolio:effects",onEffects);
          portraitFrame.classList.remove("portrait-shader-active");
          engine.scene.remove(plane);
          plane.geometry.dispose();material.dispose();texture.dispose();
        },{once:true});
      },undefined,error=>{
        console.warn("Portrait shader texture fallback:",error);
      });
    }
  }
  const terminal=document.querySelector("#terminalOutput"),commandEl=document.querySelector("#terminalCommand");
  const steps=[
    {prompt:"R1#",command:"show ip ospf neighbor",output:["OSPF adjacency and route checks appear here."]},
    {prompt:"SW1#",command:"show vlan brief",output:["10  IT       active","20  HR       active","30  ACC      active","40  SALES    active","50  SERVERS  active"]},
    {prompt:"[admin@MikroTik] >",command:"ip firewall nat print",output:["chain=srcnat action=masquerade out-interface-list=WAN"]}
  ];
  if(terminal&&commandEl&&!reduce){
    let index=0,timer=0,char=0,state="typing";
    const run=()=>{
      const item=steps[index];
      if(state==="typing"){commandEl.textContent=item.prompt+" "+item.command.slice(0,++char);if(char<item.command.length)timer=setTimeout(run,30);else{state="output";timer=setTimeout(run,350);}}
      else if(state==="output"){terminal.textContent=item.output.join("\\n");state="pause";timer=setTimeout(run,2200);}
      else{index=(index+1)%steps.length;char=0;terminal.textContent="";commandEl.textContent="";state="typing";timer=setTimeout(run,240);}
    };
    timer=setTimeout(run,900);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)clearTimeout(timer);});
  }
  if(!reduce){
    const heading=document.querySelector("[data-hero-title]");
    if(heading){gsap.from(heading.querySelectorAll("[data-hero-letter]"),{yPercent:110,rotateX:-65,opacity:0,stagger:.045,duration:1.05,ease:"power4.out",delay:.35});}
    gsap.from("[data-hero-reveal]",{y:22,opacity:0,stagger:.1,duration:.8,ease:"power3.out",delay:.6});
    document.querySelectorAll("[data-stat-count]").forEach(el=>{
      const target=Number(el.dataset.statCount),pad=el.dataset.pad||"";
      const counter={value:0};
      gsap.to(counter,{value:target,duration:1.8,delay:.85,ease:"power2.out",onUpdate:()=>el.textContent=String(Math.round(counter.value)).padStart(Number(pad), "0")});
    });
    const portrait=document.querySelector(".portrait-frame");
    portrait?.addEventListener("pointermove",event=>{
      const r=portrait.getBoundingClientRect();
      portrait.style.setProperty("--mx",((event.clientX-r.left)/r.width*100)+"%");
      portrait.style.setProperty("--my",((event.clientY-r.top)/r.height*100)+"%");
      portrait.style.setProperty("--rx",((event.clientY-r.top)/r.height-.5)*-5+"deg");
      portrait.style.setProperty("--ry",((event.clientX-r.left)/r.width-.5)*5+"deg");
    },{passive:true});
    portrait?.addEventListener("pointerleave",()=>{portrait.style.setProperty("--rx","0deg");portrait.style.setProperty("--ry","0deg");});
    document.querySelectorAll("[data-tilt-card]").forEach(card=>{
      card.addEventListener("pointermove",event=>{
        const r=card.getBoundingClientRect(),x=(event.clientX-r.left)/r.width-.5,y=(event.clientY-r.top)/r.height-.5;
        gsap.to(card,{rotateX:-y*7,rotateY:x*8,transformPerspective:900,duration:.25,ease:"power2.out"});
        card.style.setProperty("--glare-x",(x+.5)*100+"%");card.style.setProperty("--glare-y",(y+.5)*100+"%");
      });
      card.addEventListener("pointerleave",()=>gsap.to(card,{rotateX:0,rotateY:0,duration:.45,ease:"power3.out"}));
    });
    const magnetic=document.querySelector("[data-magnetic]");
    magnetic?.addEventListener("pointermove",event=>{const r=magnetic.getBoundingClientRect();gsap.to(magnetic,{x:(event.clientX-r.left-r.width/2)*.16,y:(event.clientY-r.top-r.height/2)*.16,duration:.25});});
    magnetic?.addEventListener("pointerleave",()=>gsap.to(magnetic,{x:0,y:0,duration:.5,ease:"elastic.out(1,.45)"}));
    magnetic?.addEventListener("pointerenter",()=>{
      for(let i=0;i<12;i++){
        const particle=document.createElement("span");
        particle.className="linkedin-particle";
        magnetic.appendChild(particle);
        const angle=Math.PI*2*i/12;
        gsap.fromTo(particle,{x:0,y:0,scale:1,opacity:1},{x:Math.cos(angle)*42,y:Math.sin(angle)*42,scale:0,opacity:0,duration:.7,ease:"power2.out",onComplete:()=>particle.remove()});
      }
    });
  }
  const teaser=document.querySelector("#skillsTeaser");
  if(teaser&&!reduce)teaser.querySelectorAll(".teaser-node").forEach((node,i)=>gsap.to(node,{y:i%2?-10:10,duration:2.4+i*.18,repeat:-1,yoyo:true,ease:"sine.inOut",delay:i*.13}));
}
