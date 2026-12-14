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

const body=document.body;
const $=selector=>document.querySelector(selector);
const htmlCache=new Map();
let activePage=body.dataset.page||"home";
let activeBase=body.dataset.base||"";
let site=null,skills=null,projects=null,engine=null,lenis=null;
let pageCleanup=null;
let navigationBusy=false;
let prefetchIdleStarted=false;

async function loadJson(path,base=activeBase){
  const response=await fetch(new URL(base+path,location.href),{cache:"force-cache"});
  if(!response.ok)throw new Error("Unable to load "+path);
  return response.json();
}

function setMeta(doc,url){
  document.title=doc.title||document.title;
  const selectors=[
    'meta[name="description"]','meta[name="theme-color"]',
    'meta[property="og:title"]','meta[property="og:description"]',
    'meta[property="og:image"]','meta[property="og:url"]',
    'meta[name="twitter:title"]','meta[name="twitter:description"]',
    'meta[name="twitter:image"]'
  ];
  selectors.forEach(selector=>{
    const next=doc.head.querySelector(selector);
    const current=document.head.querySelector(selector);
    if(next&&current)current.setAttribute("content",selector.includes("og:url")?url.href:next.content);
  });
}

function updateLinkedInAnchors(root=document){
  if(!site?.config?.linkedinUrl)return;
  root.querySelectorAll("[data-linkedin]").forEach(anchor=>{
    anchor.href=site.config.linkedinUrl;
    anchor.target="_blank";
    anchor.rel="noopener noreferrer";
  });
}

function attachPersonSchema(){
  if(!site)return;
  let schema=document.querySelector("#portfolioPersonSchema");
  if(!schema){
    schema=document.createElement("script");
    schema.id="portfolioPersonSchema";
    schema.type="application/ld+json";
    document.head.append(schema);
  }
  schema.textContent=JSON.stringify({
    "@context":"https://schema.org",
    "@type":"Person",
    name:site.config.name,
    jobTitle:site.config.jobTitle,
    sameAs:[site.config.linkedinUrl]
  });
}

function activeNav(page,url){
  const links=document.querySelectorAll(".main-nav a[href]");
  links.forEach(link=>{
    link.removeAttribute("aria-current");
    const href=link.getAttribute("href")||"";
    const resolved=new URL(href,location.href);
    const target=resolved.pathname.replace(/\/$/,"");
    const path=url.pathname.replace(/\/$/,"");
    const isHome=(page==="home"&&(/\/index\.html$/.test(path)||path===""));
    const map={
      about:/\/about\.html$/.test(target),
      skills:/\/skills\/index\.html$/.test(target),
      projects:/\/projects\/index\.html$/.test(target),
      achievements:/\/achievements\/index\.html$/.test(target)
    };
    if((isHome&&/\/index\.html$/.test(target))||map[page]||
      (page==="project-detail"&&/\/projects\/index\.html$/.test(target))||
      (page==="skill-detail"&&/\/skills\/index\.html$/.test(target)))link.setAttribute("aria-current","page");
  });
}

function setupNavigation(){
  const toggle=$("#menuToggle"),nav=$("#mainNav");
  toggle?.addEventListener("click",()=>{
    const open=nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded",String(open));
    toggle.setAttribute("aria-label",open?"Close menu":"Open menu");
  });
  nav?.addEventListener("click",event=>{
    if(event.target.closest("a")){
      nav.classList.remove("is-open");
      toggle?.setAttribute("aria-expanded","false");
    }
  });
  document.addEventListener("click",event=>{
    if(nav?.classList.contains("is-open")&&!event.target.closest(".site-nav")){
      nav.classList.remove("is-open");
      toggle?.setAttribute("aria-expanded","false");
    }
  });

  window.addEventListener("portfolio:effects",event=>{
    if(event.detail?.reduced){
      gsap.killTweensOf(document.querySelectorAll("#mainContent *"));
      ScrollTrigger.getAll().forEach(trigger=>trigger.disable(false));
      document.querySelectorAll("#mainContent [data-reveal]").forEach(element=>{
        gsap.set(element,{autoAlpha:1,y:0,clearProps:"transform,opacity"});
      });
    }else ScrollTrigger.getAll().forEach(trigger=>trigger.enable());
  });
  const effects=$("#effectsToggle");
  let stored=false;
  try{stored=localStorage.getItem("portfolio-reduce-effects")==="true";}catch(_){}
  const systemReduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const initial=systemReduced||stored;
  body.classList.toggle("effects-reduced",initial);
  if(effects){
    effects.setAttribute("aria-pressed",String(initial));
    effects.textContent=initial?"Effects: reduced":"Reduce effects";
    effects.addEventListener("click",()=>{
      const next=!body.classList.contains("effects-reduced");
      body.classList.toggle("effects-reduced",next);
      try{localStorage.setItem("portfolio-reduce-effects",String(next));}catch(_){}
      effects.setAttribute("aria-pressed",String(next));
      effects.textContent=next?"Effects: reduced":"Reduce effects";
      window.dispatchEvent(new CustomEvent("portfolio:effects",{detail:{reduced:next}}));
    });
  }
}

function setupCursor(){
  const fine=matchMedia("(pointer: fine)").matches;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!fine||reduced)return;
  let cursor=$("#purpleCursor");
  if(!cursor){
    cursor=document.createElement("div");
    cursor.id="purpleCursor";
    cursor.className="purple-cursor";
    cursor.setAttribute("aria-hidden","true");
    cursor.innerHTML='<span class="cursor-dot"></span><span class="cursor-ring"></span>';
    body.append(cursor);
  }
  if(!body.classList.contains("effects-reduced"))body.classList.add("cursor-custom-enabled");
  const dot=cursor.querySelector(".cursor-dot");
  const ring=cursor.querySelector(".cursor-ring");
  let x=-100,y=-100,targetX=-100,targetY=-100,magnetX=0,magnetY=0;
  let raf=0;
  const effectsChanged=event=>{
    const reduced=!!event.detail?.reduced;
    if(reduced){
      body.classList.remove("cursor-custom-enabled");
      cursor.classList.remove("is-active");
      if(raf){cancelAnimationFrame(raf);raf=0;}
    }else{
      body.classList.add("cursor-custom-enabled");
      if(!raf&&!body.classList.contains("cursor-native"))raf=requestAnimationFrame(tick);
    }
  };
  window.addEventListener("portfolio:effects",effectsChanged);
  const tick=()=>{
    x+=(targetX-x)*.18;
    y+=(targetY-y)*.18;
    ring.style.left=(x+magnetX)+"px";
    ring.style.top=(y+magnetY)+"px";
    if(!body.classList.contains("cursor-native"))raf=requestAnimationFrame(tick);
    else raf=0;
  };
  const move=event=>{
    if(body.classList.contains("effects-reduced"))return;
    const navHit=!!event.target.closest?.(".site-header,.main-nav,#menuToggle");
    body.classList.toggle("cursor-native",navHit);
    if(navHit){
      cursor.classList.remove("is-active");
      if(raf){cancelAnimationFrame(raf);raf=0;}
      return;
    }
    targetX=event.clientX;targetY=event.clientY;
    dot.style.left=targetX+"px";dot.style.top=targetY+"px";
    const interactive=event.target.closest?.("a,button,[role=button],.glass-card,[data-magnetic]");
    cursor.classList.toggle("is-active",!!interactive);
    magnetX=0;magnetY=0;
    const magnetic=event.target.closest?.("[data-magnetic]");
    if(magnetic){
      const rect=magnetic.getBoundingClientRect();
      magnetX=Math.max(-10,Math.min(10,(rect.left+rect.width/2-event.clientX)*.12));
      magnetY=Math.max(-10,Math.min(10,(rect.top+rect.height/2-event.clientY)*.12));
    }
    if(!raf&&!body.classList.contains("effects-reduced"))raf=requestAnimationFrame(tick);
  };
  window.addEventListener("pointermove",move,{passive:true});
  window.addEventListener("pointerleave",()=>{
    cursor.style.opacity="0";
  },{passive:true});
  window.addEventListener("pointerenter",()=>{
    cursor.style.opacity="";
  },{passive:true});
  window.addEventListener("pointerdown",()=>cursor.classList.add("is-down"));
  window.addEventListener("pointerup",()=>cursor.classList.remove("is-down"));
}

function setupSmoothScroll(){
  const touch=matchMedia("(pointer: coarse)").matches||innerWidth<=768;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches||body.classList.contains("effects-reduced");
  if(touch||reduced)return null;
  const instance=new Lenis({lerp:.085,smoothWheel:true,syncTouch:false,wheelMultiplier:.92});
  instance.on("scroll",ScrollTrigger.update);
  const ticker=time=>instance.raf(time*1000);
  gsap.ticker.add(ticker);
  gsap.ticker.lagSmoothing(0);
  window.addEventListener("portfolio:effects",event=>{
    if(event.detail.reduced)instance.stop();
    else instance.start();
  });
  return instance;
}

function setupReadingProgress(){
  const bar=$("#scrollProgress");
  if(!bar)return;
  let pending=false;
  const update=()=>{
    pending=false;
    const maximum=document.documentElement.scrollHeight-innerHeight;
    const value=maximum>0?Math.max(0,Math.min(1,scrollY/maximum)):0;
    bar.style.transform="scaleX("+value+")";
  };
  const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(update);}};
  window.addEventListener("scroll",schedule,{passive:true});
  window.addEventListener("resize",schedule,{passive:true});
  update();
}

function setupScrollReveal(){
  const elements=gsap.utils.toArray("#mainContent [data-reveal]");
  if(matchMedia("(prefers-reduced-motion: reduce)").matches||body.classList.contains("effects-reduced")){
    elements.forEach(element=>gsap.set(element,{clearProps:"all",autoAlpha:1,y:0}));
    return;
  }
  elements.forEach((element,index)=>{
    gsap.fromTo(element,{y:22,autoAlpha:0},{
      y:0,autoAlpha:1,duration:.62,delay:(index%6)*.04,ease:"power2.out",
      scrollTrigger:{trigger:element,start:"top 90%",once:true}
    });
  });
  document.querySelectorAll("#mainContent [data-section-tone]").forEach(section=>{
    ScrollTrigger.create({
      trigger:section,start:"top 60%",end:"bottom 42%",
      onEnter:()=>body.dataset.tone=section.dataset.sectionTone,
      onEnterBack:()=>body.dataset.tone=section.dataset.sectionTone
    });
  });
}

function pageInitializer(page){
  return ({
    home:initHome,
    about:initAbout,
    skills:initSkills,
    "skill-detail":initSkills,
    projects:initProjects,
    "project-detail":initProjects,
    achievements:initAchievements
  })[page];
}

async function initActivePage(){
  engine.base=activeBase;
  engine.setPage(activePage);
  activeNav(activePage,new URL(location.href));
  updateLinkedInAnchors();
  const initializer=pageInitializer(activePage);
  if(initializer){
    const cleanup=await initializer({THREE,gsap,ScrollTrigger,OrbitControls,Lenis,engine,site,skills,projects,base:activeBase,lenis});
    pageCleanup=typeof cleanup==="function"?cleanup:null;
  }else pageCleanup=null;
  engine.observeMain();
  setupScrollReveal();
  ScrollTrigger.refresh();
}

function normaliseHref(href){
  return new URL(href,location.href);
}

function eligibleLink(anchor,event){
  if(!anchor||anchor.target==="_blank"||anchor.hasAttribute("download"))return false;
  if(event&&(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0))return false;
  const href=anchor.getAttribute("href");
  if(!href)return false;
  const url=normaliseHref(href);
  if(url.origin!==location.origin)return false;
  if(url.hash&&url.pathname===location.pathname&&url.search===location.search)return false;
  return true;
}

function prefetch(url){
  const key=url.href;
  if(htmlCache.has(key))return htmlCache.get(key);
  const promise=fetch(key,{headers:{Accept:"text/html"},cache:"force-cache"})
    .then(response=>{
      if(!response.ok)throw new Error("Navigation fetch failed: "+response.status);
      return response.text();
    });
  htmlCache.set(key,promise);
  promise.catch(()=>htmlCache.delete(key));
  return promise;
}

function updateHeadFromDocument(nextDoc,url){
  setMeta(nextDoc,url);
  const pageTheme=nextDoc.head.querySelector('meta[name="theme-color"]');
  if(pageTheme){
    let current=document.head.querySelector('meta[name="theme-color"]');
    if(!current){current=document.createElement("meta");current.name="theme-color";document.head.append(current);}
    current.content=pageTheme.content;
  }
}

function routePageFromBody(nextBody){
  return nextBody.dataset.page||"home";
}

async function swapDocument(html,url,{push=true,hash=false}={}){
  const nextDoc=new DOMParser().parseFromString(html,"text/html");
  const nextMain=nextDoc.querySelector("main#mainContent,main");
  const currentMain=$("#mainContent");
  if(!nextMain||!currentMain)throw new Error("Navigation response has no main region");

  if(pageCleanup){pageCleanup();pageCleanup=null;}
  ScrollTrigger.getAll().forEach(trigger=>trigger.kill());
  gsap.killTweensOf(currentMain);
  const previousShell=currentMain;
  nextMain.id="mainContent";
  previousShell.replaceWith(nextMain);

  activePage=routePageFromBody(nextDoc.body);
  activeBase=nextDoc.body.dataset.base||"";
  body.dataset.page=activePage;
  body.dataset.base=activeBase;
  body.classList.remove("static-fallback","mobile-skills-list-fallback");
  updateHeadFromDocument(nextDoc,url);
  // Keep the shared header, but refresh its relative hrefs for the new route depth.
  const nextHeaderLinks=[...nextDoc.querySelectorAll(".main-nav a[href]")];
  const currentHeaderLinks=[...document.querySelectorAll(".main-nav a[href]")];
  currentHeaderLinks.forEach((link,index)=>{
    const nextLink=nextHeaderLinks[index];
    if(nextLink)link.setAttribute("href",nextLink.getAttribute("href"));
  });
  activeNav(activePage,url);
  if(push)history.pushState({portfolio:true},"",url.href);

  if(lenis)lenis.scrollTo(0,{immediate:true});
  else window.scrollTo(0,0);
  const progressBar=$("#scrollProgress");
  if(progressBar)progressBar.style.transform="scaleX(0)";

  if(hash&&url.hash){
    const target=document.querySelector(url.hash);
    target?.scrollIntoView({behavior:"instant",block:"start"});
  }

  await initActivePage();
  nextMain.setAttribute("tabindex","-1");
  nextMain.focus({preventScroll:true});
  gsap.fromTo(nextMain,{opacity:0,y:16},{opacity:1,y:0,duration:.32,ease:"power2.out",clearProps:"transform,opacity"});
  return true;
}

async function navigate(url,{push=true,hash=false}={}){
  if(navigationBusy)return;
  navigationBusy=true;
  const main=$("#mainContent");
  if(!main){location.href=url.href;return;}
  const fetchPromise=prefetch(url);
  engine?.warp();

  try{
    // Start the visual exit immediately; the fetch races it in parallel.
    const exitTween=gsap.to(main,{opacity:0,y:-12,duration:.18,ease:"power1.out"});
    const fast=await Promise.race([
      fetchPromise.then(html=>({html})),
      new Promise(resolve=>setTimeout(()=>resolve({slow:true}),250))
    ]);
    if(fast.slow){
      await exitTween;
      // The response is still loading: restore the current page without a loader.
      gsap.set(main,{opacity:1,y:0});
      const html=await fetchPromise;
      engine?.warp();
      await gsap.to(main,{opacity:0,y:-12,duration:.18,ease:"power1.out"});
      await swapDocument(html,url,{push,hash});
    }else{
      await exitTween;
      await swapDocument(fast.html,url,{push,hash});
    }
  }catch(error){
    console.warn("Soft navigation fallback:",error);
    location.href=url.href;
  }finally{
    navigationBusy=false;
  }
}

function setupSoftNavigation(){
  document.addEventListener("pointerover",event=>{
    const anchor=event.target.closest?.("a[href]");
    if(anchor&&eligibleLink(anchor,null))prefetch(normaliseHref(anchor.href)).catch(()=>{});
  },{passive:true});
  document.addEventListener("focusin",event=>{
    const anchor=event.target.closest?.("a[href]");
    if(anchor&&eligibleLink(anchor,null))prefetch(normaliseHref(anchor.href)).catch(()=>{});
  });
  document.addEventListener("touchstart",event=>{
    const anchor=event.target.closest?.("a[href]");
    if(anchor&&eligibleLink(anchor,null))prefetch(normaliseHref(anchor.href)).catch(()=>{});
  },{passive:true});
  document.addEventListener("click",event=>{
    const anchor=event.target.closest?.("a[href]");
    if(!eligibleLink(anchor,event))return;
    const url=normaliseHref(anchor.href);
    const hash=!!url.hash;
    event.preventDefault();
    navigate(url,{push:true,hash});
  });

  window.addEventListener("popstate",()=>{
    const url=new URL(location.href);
    navigate(url,{push:false,hash:!!url.hash});
  });

  const idle=window.requestIdleCallback||((fn)=>setTimeout(fn,400));
  if(!prefetchIdleStarted){
    prefetchIdleStarted=true;
    idle(()=>{
      document.querySelectorAll(".main-nav a[href],#mainContent a[href]").forEach(anchor=>{
        if(eligibleLink(anchor,null))prefetch(normaliseHref(anchor.href)).catch(()=>{});
      });
    },{timeout:1500});
  }
}

async function boot(){
  setupNavigation();
  setupCursor();
  setupSoftNavigation();
  setupReadingProgress();

  try{
    [site,skills,projects]=await Promise.all([
      loadJson("data/site.json"),
      loadJson("data/skills.json"),
      loadJson("data/projects.json")
    ]);
  }catch(error){
    console.error(error);
    document.documentElement.classList.add("static-fallback");
    return;
  }

  updateLinkedInAnchors();
  attachPersonSchema();

  try{
    engine=new NetworkEngine({canvas:$("#mpNetworkCanvas"),page:activePage,reducedMotion:matchMedia("(prefers-reduced-motion: reduce)").matches||body.classList.contains("effects-reduced"),gsap});
    await engine.init();
  }catch(error){
    console.warn("WebGL fallback:",error.message);
    engine=null;
    document.documentElement.classList.add("static-fallback");
    if($("#mpNetworkCanvas"))$("#mpNetworkCanvas").hidden=true;
  }

  lenis=setupSmoothScroll();
  if(engine){
    window.addEventListener("portfolio:effects",event=>{
      engine.reducedMotion=!!event.detail.reduced;
      engine.sync();
    });
  }
  if(engine)await initActivePage();
  else{
    const initializer=pageInitializer(activePage);
    if(initializer)await initializer({THREE,gsap,ScrollTrigger,OrbitControls,Lenis,engine:null,site,skills,projects,base:activeBase,lenis:null});
    setupScrollReveal();
  }
  const idle=window.requestIdleCallback||((fn)=>setTimeout(fn,400));
  idle(()=>ScrollTrigger.refresh(),{timeout:1200});
}

window.portfolioNavigate=href=>{
  const url=normaliseHref(href);
  if(url.origin===location.origin)navigate(url,{push:true,hash:!!url.hash});
  else location.href=url.href;
};

boot();
