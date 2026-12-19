import { initHome } from "./pages/home.js";
import { initSkills } from "./pages/skills.js";
import { initProjects } from "./pages/projects.js";
import { initAbout } from "./pages/about.js";
import { initAchievements } from "./pages/achievements.js";

const body=document.body,base=body.dataset.base||"",page=body.dataset.page||"home";
const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $=selector=>document.querySelector(selector);

async function json(path){
  const response=await fetch(new URL(base+path,location.href),{cache:"default"});
  if(!response.ok)throw new Error("Unable to load "+path);
  return response.json();
}
function attachLinkedIn(site){
  const url=site.config.linkedinUrl;
  document.querySelectorAll("[data-linkedin]").forEach(a=>{
    a.href=url;a.target="_blank";a.rel="noopener noreferrer";
  });
  const schema=document.createElement("script");
  schema.type="application/ld+json";
  schema.textContent=JSON.stringify({
    "@context":"https://schema.org",
    "@type":"Person",
    name:site.config.name,
    jobTitle:site.config.jobTitle,
    sameAs:[url]
  });
  document.head.appendChild(schema);
}
function setupNavigation(){
  const toggle=$("#menuToggle"),nav=$("#mainNav");
  if(toggle&&nav){
    toggle.addEventListener("click",()=>{
      const open=nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded",String(open));
      toggle.setAttribute("aria-label",open?"Close menu":"Open menu");
    });
    nav.addEventListener("click",e=>{
      if(e.target.closest("a")){nav.classList.remove("is-open");toggle.setAttribute("aria-expanded","false");}
    });
    document.addEventListener("click",e=>{if(nav.classList.contains("is-open")&&!e.target.closest(".site-nav")){nav.classList.remove("is-open");toggle.setAttribute("aria-expanded","false");}});
  }
  const effects=$("#effectsToggle");
  let stored=false;try{stored=localStorage.getItem("portfolio-reduce-effects")==="true";}catch(_){}
  const initial=reducedMotion||stored;
  body.classList.toggle("effects-reduced",initial);
  if(effects){
    effects.setAttribute("aria-pressed",String(initial));effects.textContent=initial?"Effects: reduced":"Reduce effects";
    effects.addEventListener("click",()=>{
      const next=!body.classList.contains("effects-reduced");
      body.classList.toggle("effects-reduced",next);
      try{localStorage.setItem("portfolio-reduce-effects",String(next));}catch(_){}
      effects.setAttribute("aria-pressed",String(next));effects.textContent=next?"Effects: reduced":"Reduce effects";
      window.dispatchEvent(new CustomEvent("portfolio:effects",{detail:{reduced:next}}));
    });
  }
}
function setupSmoothScroll(gsap,ScrollTrigger,Lenis){
  if(!gsap||!ScrollTrigger||!Lenis||reducedMotion||body.classList.contains("effects-reduced"))return null;
  if(matchMedia("(pointer:coarse)").matches||innerWidth<=900)return null;
  const lenis=new Lenis({lerp:.085,smoothWheel:true,syncTouch:false,wheelMultiplier:.92});
  lenis.on("scroll",ScrollTrigger.update);
  gsap.ticker.add(time=>lenis.raf(time*1000));gsap.ticker.lagSmoothing(0);
  window.addEventListener("pagehide",()=>lenis.destroy(),{once:true});
  return lenis;
}
function setupReadingProgress(){
  const bar=$("#scrollProgress");
  if(!bar)return;
  let pending=false;
  const update=()=>{
    pending=false;
    const maximum=document.documentElement.scrollHeight-window.innerHeight;
    const value=maximum>0?Math.max(0,Math.min(1,window.scrollY/maximum)):0;
    bar.style.transform="scaleX("+value+")";
  };
  const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(update);}};
  window.addEventListener("scroll",schedule,{passive:true});
  window.addEventListener("resize",schedule,{passive:true});
  update();
}
function setupScrollReveal(gsap,ScrollTrigger){
  if(!gsap||!ScrollTrigger||reducedMotion||body.classList.contains("effects-reduced")){
    document.querySelectorAll("[data-reveal]").forEach(el=>el.classList.add("is-revealed"));return;
  }
  gsap.utils.toArray("[data-reveal]").forEach((element,index)=>{
    gsap.fromTo(element,{y:26,autoAlpha:0,rotateX:-2},{
      y:0,autoAlpha:1,rotateX:0,duration:.78,delay:(index%4)*.045,ease:"power3.out",
      scrollTrigger:{trigger:element,start:"top 88%",once:true}
    });
  });
  document.querySelectorAll("[data-section-tone]").forEach(section=>{
    ScrollTrigger.create({trigger:section,start:"top 58%",end:"bottom 42%",onEnter:()=>body.dataset.tone=section.dataset.sectionTone,onEnterBack:()=>body.dataset.tone=section.dataset.sectionTone});
  });
}
function prefetchPages(){
  const cache=new Map();
  const prefetch=link=>{
    if(!link||link.target==="_blank"||link.hasAttribute("download"))return;
    const href=link.getAttribute("href");
    if(!href||href.startsWith("#"))return;
    const url=new URL(href,location.href);
    if(url.origin!==location.origin||!url.pathname.endsWith(".html"))return;
    const key=url.href;
    if(cache.has(key))return;
    cache.set(key,fetch(key,{cache:"force-cache"}).then(response=>response.ok?response.text():null).catch(()=>null));
  };
  document.addEventListener("pointerover",event=>prefetch(event.target.closest("a[href]")),{passive:true});
  document.addEventListener("focusin",event=>prefetch(event.target.closest("a[href]")));
  if(!matchMedia("(pointer:coarse)").matches&&!navigator.connection?.saveData){
    document.addEventListener("pointerover",event=>prefetch(event.target.closest("a[href]")),{passive:true});
  }
}
function canUseDesktopEffects(){
  const coarse=matchMedia("(pointer:coarse)").matches;
  const narrow=matchMedia("(max-width:900px)").matches;
  const saveData=!!navigator.connection?.saveData||matchMedia("(prefers-reduced-data: reduce)").matches;
  const cpu=navigator.hardwareConcurrency||8;
  const memory=navigator.deviceMemory||8;
  return !reducedMotion&&!body.classList.contains("effects-reduced")&&!coarse&&!narrow&&!saveData&&cpu>=6&&memory>=6&&!!window.WebGLRenderingContext;
}
async function boot(){
  setupNavigation();prefetchPages();
  let site,skills,projects;
  const needSkills=page==="skills"||page==="skill-detail";
  const needProjects=page==="projects"||page==="project-detail";
  const requests=[json("data/site.json")];
  if(needSkills)requests.push(json("data/skills.json"));
  if(needProjects)requests.push(json("data/projects.json"));
  try{
    const data=await Promise.all(requests);
    site=data[0];
    if(needSkills)skills=data[1];
    if(needProjects)projects=data[needSkills?2:1];
  }catch(error){
    console.error(error);document.documentElement.classList.add("static-fallback");
    if(page==="skills"||page==="skill-detail")skills={categories:[],modules:[]};
    if(page==="projects"||page==="project-detail")projects={projects:[]};
  }
  if(site)attachLinkedIn(site);
  const canvas=$("#mpNetworkCanvas");
  let engine=null,THREE=null,gsap=null,ScrollTrigger=null,Lenis=null,OrbitControls=null;
  if(canvas&&canUseDesktopEffects()){
    try{
      const [threeModule,gsapModule,scrollModule,lenisModule,engineModule]=await Promise.all([
        import("three"),import("gsap"),import("gsap/ScrollTrigger"),import("lenis"),import("./engine/NetworkEngine.js")
      ]);
      THREE=threeModule;
      gsap=gsapModule.gsap||gsapModule.default;
      ScrollTrigger=scrollModule.ScrollTrigger||scrollModule.default;
      Lenis=lenisModule.default||lenisModule.Lenis;
      gsap.registerPlugin(ScrollTrigger);
      const NetworkEngine=engineModule.NetworkEngine;
      engine=new NetworkEngine({canvas,page,reducedMotion:false});
      await engine.init();
      document.documentElement.classList.add("webgl-ready");
      if(page==="skills"){
        const controlsModule=await import("three/addons/controls/OrbitControls.js");
        OrbitControls=controlsModule.OrbitControls;
      }
    }catch(error){
      console.warn("Desktop enhancement fallback:",error.message);
      engine?.destroy?.();engine=null;
      document.documentElement.classList.add("static-fallback");
      if(canvas)canvas.hidden=true;
    }
  }else{
    document.documentElement.classList.add("static-fallback");
    if(canvas)canvas.hidden=true;
  }
  const lenis=setupSmoothScroll(gsap,ScrollTrigger,Lenis);
  window.addEventListener("portfolio:effects",event=>{
    if(!lenis)return;
    if(event.detail.reduced)lenis.stop();else lenis.start();
  });
  setupScrollReveal(gsap,ScrollTrigger);
  setupReadingProgress();
  const common={THREE,gsap,ScrollTrigger,OrbitControls,Lenis,engine,site,skills,projects,base,lenis};
  const initializer=({home:initHome,about:initAbout,skills:initSkills,"skill-detail":initSkills,projects:initProjects,"project-detail":initProjects,achievements:initAchievements})[page];
  if(initializer)await initializer(common);
  if(engine)window.addEventListener("pagehide",()=>engine?.destroy(),{once:true});
}
boot();
