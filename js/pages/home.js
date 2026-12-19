export async function initHome({THREE,gsap,engine}) {
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches||document.body.classList.contains("effects-reduced");
  let core=null;
  if(engine){
    const {NetworkCore}=await import("../engine/NetworkCore.js");
    core=new NetworkCore({engine,gsap,host:document.querySelector(".hero-portrait"),interactive:true});
    core.init();
    document.querySelectorAll("[data-core-category]").forEach(card=>{
      const category=card.dataset.coreCategory;
      card.addEventListener("pointerenter",()=>core.highlightCategory(category));
      card.addEventListener("pointerleave",()=>core.highlightCategory(null));
      card.addEventListener("focus",()=>core.highlightCategory(category));
      card.addEventListener("blur",()=>core.highlightCategory(null));
    });
    window.addEventListener("pagehide",()=>core.destroy(),{once:true});
  }
  const terminal=document.querySelector("#terminalOutput"),commandEl=document.querySelector("#terminalCommand");
  const steps=[
    {prompt:"R1#",command:"show ip ospf neighbor",output:["OSPF adjacency and route checks appear here."]},
    {prompt:"SW1#",command:"show vlan brief",output:["10  IT       active","20  HR       active","30  ACC      active","40  SALES    active","50  SERVERS  active"]},
    {prompt:"[admin@MikroTik] >",command:"ip firewall nat print",output:["chain=srcnat action=masquerade out-interface-list=WAN"]}
  ];
  if(terminal&&commandEl&&!reduce&&gsap){
    let index=0,timer=0,char=0,state="typing";
    const run=()=>{
      const item=steps[index];
      if(state==="typing"){commandEl.textContent=item.prompt+" "+item.command.slice(0,++char);if(char<item.command.length)timer=setTimeout(run,38);else{state="output";timer=setTimeout(run,350);}}
      else if(state==="output"){terminal.textContent=item.output.join("\\n");state="pause";timer=setTimeout(run,2200);}
      else{index=(index+1)%steps.length;char=0;terminal.textContent="";commandEl.textContent="";state="typing";timer=setTimeout(run,240);}
    };
    timer=setTimeout(run,900);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)clearTimeout(timer);});
  }
  if(gsap&&!reduce){
    const heading=document.querySelector("[data-hero-title]");
    if(heading){gsap.from(heading.querySelectorAll("[data-hero-letter]"),{yPercent:110,rotateX:-65,opacity:0,stagger:.028,duration:.7,ease:"expo.out",delay:.35});}
    gsap.from("[data-hero-reveal]",{y:22,opacity:0,stagger:.05,duration:.8,ease:"power3.out",delay:.6});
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
    if(magnetic&&matchMedia("(pointer:fine)").matches)magnetic.addEventListener("pointerenter",()=>{
      for(let i=0;i<24;i++){
        const particle=document.createElement("span");
        particle.className="linkedin-particle";
        magnetic.appendChild(particle);
        const angle=Math.PI*2*i/24;
        gsap.fromTo(particle,{x:0,y:0,scale:1,opacity:1},{x:Math.cos(angle)*42,y:Math.sin(angle)*42,scale:0,opacity:0,duration:.6,ease:"power2.out",onComplete:()=>particle.remove()});
      }
    });
  }

  const coverflow=document.querySelector("[data-project-coverflow]");
  if(coverflow){
    const cards=Array.from(coverflow.querySelectorAll("[data-project-card]"));
    let frame=0,dragging=false,startX=0,lastX=0,dragged=false,velocity=0;
    const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
    const updateCoverflow=()=>{
      frame=0;
      const rect=coverflow.getBoundingClientRect(),center=rect.left+rect.width/2;
      for(let i=0;i<cards.length;i++){
        const card=cards[i],cardRect=card.getBoundingClientRect();
        const offset=(cardRect.left+cardRect.width/2-center)/Math.max(1,cardRect.width*.9);
        const side=clamp(offset,-1,1),distance=Math.abs(side);
        card.style.transform=`translateZ(${-distance*120}px) rotateY(${-side*28}deg) scale(${1-distance*.1})`;
        card.style.opacity=String(1-distance*.3);
        card.classList.toggle("is-centre",distance<.25);
      }
    };
    const requestUpdate=()=>{if(!frame)frame=requestAnimationFrame(updateCoverflow);};
    coverflow.addEventListener("scroll",requestUpdate,{passive:true});
    window.addEventListener("resize",requestUpdate,{passive:true});
    coverflow.addEventListener("keydown",event=>{
      if(event.key==="ArrowRight"||event.key==="ArrowLeft"){
        event.preventDefault();
        coverflow.scrollBy({left:(event.key==="ArrowRight"?1:-1)*Math.max(260,coverflow.clientWidth*.72),behavior:reduce?"auto":"smooth"});
      }
    });
    coverflow.addEventListener("wheel",event=>{
      if(Math.abs(event.deltaY)>Math.abs(event.deltaX)&&coverflow.scrollWidth>coverflow.clientWidth){
        event.preventDefault();coverflow.scrollLeft+=event.deltaY;
      }
    },{passive:false});
    coverflow.addEventListener("pointerdown",event=>{
      if(event.pointerType!=="mouse"||event.button!==0)return;
      dragging=true;dragged=false;startX=lastX=event.clientX;velocity=0;
      coverflow.setPointerCapture?.(event.pointerId);
      coverflow.classList.add("is-dragging");
    });
    coverflow.addEventListener("pointermove",event=>{
      if(!dragging)return;
      const delta=event.clientX-startX,step=event.clientX-lastX;
      if(Math.abs(delta)>6)dragged=true;
      if(dragged){coverflow.scrollLeft-=step;velocity=step;lastX=event.clientX;requestUpdate();}
    });
    const stopDrag=()=>{
      if(!dragging)return;
      dragging=false;coverflow.classList.remove("is-dragging");
      if(Math.abs(velocity)>1){
        let momentum=-velocity*1.65;
        const coast=()=>{
          coverflow.scrollLeft+=momentum;momentum*=.92;requestUpdate();
          if(Math.abs(momentum)>.35&&!dragging)requestAnimationFrame(coast);
        };
        requestAnimationFrame(coast);
      }
    };
    coverflow.addEventListener("pointerup",stopDrag);
    coverflow.addEventListener("pointercancel",stopDrag);
    coverflow.addEventListener("click",event=>{
      if(dragged){event.preventDefault();event.stopPropagation();dragged=false;}
    },true);
    if("ResizeObserver"in window){const observer=new ResizeObserver(requestUpdate);observer.observe(coverflow);}
    requestUpdate();
  }
  const teaser=document.querySelector("#skillsTeaser");
  if(teaser&&!reduce&&gsap)teaser.querySelectorAll(".teaser-node").forEach((node,i)=>gsap.to(node,{y:i%2?-10:10,duration:2.4+i*.18,repeat:-1,yoyo:true,ease:"sine.inOut",delay:i*.13}));
}
