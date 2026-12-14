import { getOrCreateNetworkCore } from "../engine/NetworkCore.js";

export async function initHome({THREE,gsap,ScrollTrigger,engine}) {
  const disposers=[];
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches||document.body.classList.contains("effects-reduced");
  if(engine){
    const networkCore=getOrCreateNetworkCore(THREE,engine,gsap);
    networkCore.mount(".portrait-frame",.55);
    if(!reduce){
      // Non-blocking 800ms camera push-in; content is already visible underneath.
      engine.camera.position.set(0,0,8);
      gsap.fromTo(engine.camera.position,{z:8},{z:7,duration:.8,ease:"power2.out"});
      gsap.fromTo(networkCore.group.scale,{x:.46,y:.46,z:.46},{x:.55,y:.55,z:.55,duration:.8,ease:"power2.out"});
    }else engine.camera.position.set(0,0,7);

    // Scroll-driven core choreography: hero -> story -> skills -> project showcase.
    const coreTriggers=[];
    if(ScrollTrigger){
      const navLinks=[...document.querySelectorAll(".main-nav a[href]")];
      const setActiveSection=id=>{
        navLinks.forEach(link=>{
          const label=link.textContent.trim().toLowerCase();
          const isActive=label===(id==="home"?"home":id==="contact"?"connect":id);
          if(isActive)link.setAttribute("aria-current","page");
          else link.removeAttribute("aria-current");
        });
      };
      const sectionTriggers=[
        [".hero","home"],["#about","about"],["#skills","skills"],
        ["#projects","projects"],["#achievements","achievements"],["#contact","contact"]
      ];
      sectionTriggers.forEach(([selector,id])=>{
        const section=document.querySelector(selector);
        if(!section)return;
        coreTriggers.push(ScrollTrigger.create({
          trigger:section,start:"top 55%",end:"bottom 55%",
          onEnter:()=>setActiveSection(id),
          onEnterBack:()=>setActiveSection(id)
        }));
      });
      setActiveSection("home");
      const mobile=matchMedia("(max-width:900px)").matches;
      if(mobile){
        coreTriggers.push(ScrollTrigger.create({
          trigger:".hero",start:"top -60%",
          onEnter:()=>networkCore.setOpacity(0),
          onLeaveBack:()=>networkCore.mount(".portrait-frame",.55)
        }));
      }else{
        const storyAnchor=()=>networkCore.setAnchor(-3.2,-1.7,-1.5,.34,.35);
        const featureAnchor=()=>networkCore.setAnchor(0,0,-1.5,.42,.9);
        coreTriggers.push(ScrollTrigger.create({
          trigger:"#about",start:"top 68%",end:"bottom 40%",
          onEnter:storyAnchor,onEnterBack:storyAnchor,
          onLeaveBack:()=>networkCore.mount(".portrait-frame",.55)
        }));
        coreTriggers.push(ScrollTrigger.create({
          trigger:"#skills",start:"top 65%",end:"bottom 35%",
          onEnter:featureAnchor,onEnterBack:featureAnchor,
          onLeaveBack:storyAnchor
        }));
        coreTriggers.push(ScrollTrigger.create({
          trigger:"#projects",start:"top 70%",
          onEnter:()=>networkCore.setVisible(false),
          onEnterBack:featureAnchor
        }));
      }
    }

    // Five miniature subnet clusters preview the full Skills Universe on the landing page.
    const teaser3D=new THREE.Group();teaser3D.position.set(-.4,-6.2,-3.4);engine.scene.add(teaser3D);
    const clusterColors=[0xa78bfa,0x8b5cf6,0xd946ef,0xc4b5fd,0xf0abfc];
    const hubs=[];
    clusterColors.forEach((color,index)=>{
      const angle=Math.PI*2*index/clusterColors.length-Math.PI/2;
      const center=new THREE.Vector3(Math.cos(angle)*2.15,Math.sin(angle)*.75,Math.sin(angle*.9)*.35);
      const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.24,1),new THREE.MeshStandardMaterial({color:0x1a0b3b,emissive:color,emissiveIntensity:1.55,metalness:.55,roughness:.22}));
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
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([hubs[i],hubs[(i+1)%hubs.length]]),new THREE.LineBasicMaterial({color:0xa78bfa,transparent:true,opacity:.3}));
      teaser3D.add(line);
    }
    if(!reduce)gsap.to(teaser3D.rotation,{y:Math.PI*2,duration:32,ease:"none",repeat:-1});
    disposers.push(engine.addUpdater(({time})=>{if(!reduce)teaser3D.position.y=-6.2+Math.sin(time*.45)*.12;}));

    // Keep the portrait as a native high-resolution image for maximum sharpness; the CSS frame supplies the holographic styling.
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
      if(state==="typing"){commandEl.textContent=item.prompt+" "+item.command.slice(0,++char);if(char<item.command.length)timer=setTimeout(run,38);else{state="output";timer=setTimeout(run,350);}}
      else if(state==="output"){terminal.textContent=item.output.join("\\n");state="pause";timer=setTimeout(run,2200);}
      else{index=(index+1)%steps.length;char=0;terminal.textContent="";commandEl.textContent="";state="typing";timer=setTimeout(run,240);}
    };
    timer=setTimeout(run,900);
    disposers.push(()=>clearTimeout(timer));
    document.addEventListener("visibilitychange",()=>{if(document.hidden)clearTimeout(timer);});
  }
  if(!reduce){
    const heading=document.querySelector("[data-hero-title]");
    if(heading){gsap.from(heading.querySelectorAll("[data-hero-letter]"),{yPercent:110,rotateX:-65,opacity:0,stagger:.028,duration:.7,ease:"expo.out",delay:.08});}
    gsap.from("[data-hero-reveal]",{y:22,opacity:0,stagger:.05,duration:.75,ease:"power3.out",delay:.28});
    document.querySelectorAll("[data-stat-count]").forEach(el=>{
      const target=Number(el.dataset.statCount),pad=el.dataset.pad||"";
      const counter={value:0};
      gsap.to(counter,{value:target,duration:1.2,delay:.85,ease:"power2.out",onUpdate:()=>el.textContent=String(Math.round(counter.value)).padStart(Number(pad), "0")});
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
      for(let i=0;i<24;i++){
        const particle=document.createElement("span");
        particle.className="linkedin-particle";
        magnetic.appendChild(particle);
        const angle=Math.PI*2*i/24;
        gsap.fromTo(particle,{x:0,y:0,scale:1,opacity:1},{x:Math.cos(angle)*42,y:Math.sin(angle)*42,scale:0,opacity:0,duration:.6,ease:"power2.out",onComplete:()=>particle.remove()});
      }
    });
  }
  const teaser=document.querySelector("#skillsTeaser");
  if(teaser&&!reduce)teaser.querySelectorAll(".teaser-node").forEach((node,i)=>gsap.to(node,{y:i%2?-10:10,duration:2.4+i*.18,repeat:-1,yoyo:true,ease:"sine.inOut",delay:i*.13}));

  // Three-card coverflow on the home page; original links and project copy remain intact.
  const gallery=document.querySelector("#homeProjectGallery");
  if(gallery){
    const cards=[...gallery.querySelectorAll("[data-project-card]")];
    let center=Math.min(1,Math.max(0,cards.length-1)),down=false,startX=0,lastX=0,dragged=false;
    const render=()=>cards.forEach((card,index)=>{
      const relative=(index-center+cards.length)%cards.length;
      card.classList.toggle("is-center",relative===0);
      card.classList.toggle("is-right",relative===1);
      card.classList.toggle("is-left",relative===cards.length-1);
      card.setAttribute("aria-label",card.querySelector("h3")?.textContent||"Project card");
    });
    const move=direction=>{center=(center+direction+cards.length)%cards.length;render();};
    const prev=document.querySelector("#projectPrev"),next=document.querySelector("#projectNext");
    prev?.addEventListener("click",()=>move(-1));next?.addEventListener("click",()=>move(1));
    gallery.tabIndex=0;
    gallery.addEventListener("keydown",event=>{
      if(event.key==="ArrowLeft"){event.preventDefault();move(-1);}
      if(event.key==="ArrowRight"){event.preventDefault();move(1);}
    });
    gallery.addEventListener("wheel",event=>{
      if(Math.abs(event.deltaX)>Math.abs(event.deltaY)*.8){event.preventDefault();move(event.deltaX>0?1:-1);}
    },{passive:false});
    gallery.addEventListener("pointerdown",event=>{down=true;dragged=false;startX=lastX=event.clientX;});
    gallery.addEventListener("pointermove",event=>{
      if(!down)return;
      const delta=event.clientX-lastX;lastX=event.clientX;
      if(Math.abs(event.clientX-startX)>8)dragged=true;
      if(dragged&&Math.abs(delta)>7){move(delta<0?1:-1);startX=event.clientX;}
      const card=event.target.closest?.("[data-project-card]");
      if(card&&!matchMedia("(pointer: coarse)").matches){
        const rect=card.getBoundingClientRect(),x=(event.clientX-rect.left)/rect.width-.5,y=(event.clientY-rect.top)/rect.height-.5;
        gsap.to(card,{rotateY:x*8,rotateX:-y*8,duration:.18,ease:"power1.out"});
        card.style.setProperty("--glare-x",(x+.5)*100+"%");card.style.setProperty("--glare-y",(y+.5)*100+"%");
      }
    });
    const endDrag=()=>{down=false;};
    gallery.addEventListener("pointerup",endDrag);gallery.addEventListener("pointercancel",endDrag);
    gallery.addEventListener("click",event=>{if(dragged){event.preventDefault();event.stopPropagation();dragged=false;}},true);
    render();
    disposers.push(()=>{prev?.replaceWith(prev.cloneNode(true));next?.replaceWith(next.cloneNode(true));gsap.killTweensOf(cards);});
  }
  return ()=>{
    disposers.forEach(dispose=>dispose());
    if(engine?.networkCore)engine.networkCore.setVisible(false);
    coreTriggers.forEach(trigger=>trigger.kill());
    gsap.killTweensOf(networkCore.group.position);
    gsap.killTweensOf(networkCore.group.scale);
    gsap.killTweensOf(engine.camera.position);
    engine.camera.position.set(0,0,7);
    gsap.killTweensOf(document.querySelectorAll("[data-hero-title],.teaser-node"));
  };
}
