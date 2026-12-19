import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { NetworkEngine } from "./engine/NetworkEngine.js";
import { initHome } from "./pages/home.js";
import { initSkills } from "./pages/skills.js";
import { initProjects } from "./pages/projects.js";
import { initAbout } from "./pages/about.js";
import { initAchievements } from "./pages/achievements.js";

gsap.registerPlugin(ScrollTrigger);
const body=document.body,base=body.dataset.base||"",page=body.dataset.page||"home";
const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $=selector=>document.querySelector(selector);

async function json(path){
  const response=await fetch(new URL(base+path,location.href),{cache:"no-cache"});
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
function setupSmoothScroll(){
  if(reducedMotion||body.classList.contains("effects-reduced"))return null;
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
function setupScrollReveal(){
  if(reducedMotion||body.classList.contains("effects-reduced")){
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
  document.addEventListener("touchstart",event=>prefetch(event.target.closest("a[href]")),{passive:true});
  if("requestIdleCallback"in window)requestIdleCallback(()=>document.querySelectorAll(".main-nav a[href],main a[href]").forEach(prefetch),{timeout:1800});
}
async function boot(){
  setupNavigation();prefetchPages();
  let site,skills,projects;
  try{[site,skills,projects]=await Promise.all([json("data/site.json"),json("data/skills.json"),json("data/projects.json")]);}
  catch(error){console.error(error);document.documentElement.classList.add("static-fallback");return;}
  attachLinkedIn(site);
  const canvas=$("#mpNetworkCanvas");
  let engine=null;
  try{engine=new NetworkEngine({canvas,page,reducedMotion});await engine.init();document.documentElement.classList.add("webgl-ready");}
  catch(error){console.warn("WebGL fallback:",error.message);engine=null;document.documentElement.classList.add("static-fallback");if(canvas)canvas.hidden=true;}
  const lenis=setupSmoothScroll();
  window.addEventListener("portfolio:effects",event=>{
    if(!lenis)return;
    if(event.detail.reduced)lenis.stop();else lenis.start();
  });
  setupScrollReveal();
  setupReadingProgress();
  const common={THREE,gsap,ScrollTrigger,OrbitControls,Lenis,engine,site,skills,projects,base,lenis};
  const initializer=({home:initHome,about:initAbout,skills:initSkills,"skill-detail":initSkills,projects:initProjects,"project-detail":initProjects,achievements:initAchievements})[page];
  if(initializer)await initializer(common);
  window.addEventListener("pagehide",()=>engine?.destroy(),{once:true});
}
boot();
