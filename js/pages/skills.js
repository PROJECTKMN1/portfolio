export async function initSkills({gsap,engine,skills,OrbitControls}) {
  const modules=skills.modules;
  const detailRoot=document.querySelector("#skillDetailPage");

  // Direct module URL remains useful for bookmarks, sharing and WebGL-free devices.
  if(detailRoot){
    const slug=new URLSearchParams(location.search).get("skill");
    const module=modules.find(item=>item.id===slug);
    const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value||"";};
    if(!module){put("skillDetailTitle","Skill not found");return;}
    put("skillDetailTitle",module.title);
    put("skillDetailMeaning",module.meaning);
    put("skillDetailWhy",module.why);
    put("skillDetailPractice",module.practice);
    put("skillDetailChecks",module.checks);
    document.title=module.title+" | MD Saydur Rahman";
    const related=document.querySelector("#skillDetailRelated");
    if(related){
      related.replaceChildren();
      modules.filter(item=>item.categoryId===module.categoryId&&item.id!==module.id).slice(0,6).forEach(item=>{
        const link=document.createElement("a");link.className="tech-chip";link.href="detail.html?skill="+encodeURIComponent(item.id);link.textContent=item.title;related.append(link);
      });
    }
    return;
  }

  const stage=document.querySelector("#skillsUniverse");
  const mobileFallback=engine?.tier==="low"||matchMedia("(max-width:720px)").matches||matchMedia("(pointer:coarse)").matches;
  let universe=null;
  if(engine&&stage&&!mobileFallback){
    try{
      const {SkillsUniverse}=await import("../engine/SkillsUniverse.js");
      universe=new SkillsUniverse({gsap,engine,OrbitControls,modules,categories:skills.categories,stage});
      universe.init();
    }catch(error){
      console.warn("Skills graph fallback:",error);
      document.documentElement.classList.add("static-fallback");
      universe?.destroy?.();universe=null;
    }
  }else{
    document.documentElement.classList.add("static-fallback");
    if(mobileFallback)document.documentElement.classList.add("mobile-skills-list-fallback");
  }

  const panel=document.querySelector("#skillSidePanel");
  let lastOpener=null;
  const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value||"";};
  function showModule(module,opener=null){
    if(!module||!panel)return;
    lastOpener=opener||document.activeElement;
    put("skillPanelCategory",module.category);
    put("skillPanelTitle",module.title);
    put("skillPanelMeaning",module.meaning);
    put("skillPanelWhy",module.why);
    put("skillPanelPractice",module.practice);
    put("skillPanelChecks",module.checks);
    const related=document.querySelector("#skillRelated");
    if(related){
      related.replaceChildren();
      modules.filter(item=>item.categoryId===module.categoryId&&item.id!==module.id).slice(0,5).forEach(item=>{
        const chip=document.createElement("button");
        chip.type="button";chip.className="related-chip";chip.textContent=item.title;
        chip.addEventListener("click",()=>universe?universe.select(item.id):showModule(item,chip));
        related.append(chip);
      });
    }
    panel.classList.add("is-open");panel.setAttribute("aria-hidden","false");
    panel.scrollTop=0;
    panel.querySelector("#skillPanelClose")?.focus({preventScroll:true});
  }
  function closeModule(){
    panel?.classList.remove("is-open");
    panel?.setAttribute("aria-hidden","true");
    universe?.closePanel();
    if(lastOpener?.isConnected)lastOpener.focus({preventScroll:true});
  }
  document.querySelector("#skillPanelClose")?.addEventListener("click",closeModule);
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&panel?.classList.contains("is-open"))closeModule();});
  const openModule=id=>{
    const module=modules.find(item=>item.id===id);
    if(universe)universe.select(id);
    else showModule(module);
  };

  const moduleCards=document.querySelector("#skillModuleCards");
  if(moduleCards){
    moduleCards.replaceChildren();
    skills.categories.forEach(category=>{
      const section=document.createElement("section");section.className="section module-category";section.dataset.category=category.id;
      const head=document.createElement("div");head.className="section-head";
      const label=document.createElement("p");label.className="eyebrow";label.textContent="// subnet · "+category.name;
      const title=document.createElement("h2");title.textContent=category.name;
      head.append(label,title);section.append(head);
      const grid=document.createElement("div");grid.className="grid two";
      modules.filter(item=>item.categoryId===category.id).forEach(module=>{
        const button=document.createElement("button");button.type="button";button.className="glass-card mp-skill-button";
        button.dataset.skill=module.id;button.dataset.skillCard="true";
        button.dataset.category=module.categoryId;
        button.dataset.search=(module.title+" "+module.category+" "+module.meaning+" "+module.why).toLowerCase();
        button.setAttribute("aria-haspopup","true");button.setAttribute("aria-controls","skillSidePanel");
        const icon=document.createElement("span");icon.className="card-icon";
        icon.textContent=module.categoryId==="routing"?"⌁":module.categoryId==="switching"?"▦":module.categoryId==="wan"?"◎":module.categoryId==="windows"?"▤":"⬡";
        const title=document.createElement("strong");title.textContent=module.title;
        const excerpt=document.createElement("p");excerpt.className="card-copy";excerpt.textContent=module.meaning;
        const open=document.createElement("span");open.className="card-link";open.textContent="Open module ↗";
        button.append(icon,title,excerpt,open);
        button.addEventListener("click",()=>openModule(module.id));
        grid.append(button);
      });
      section.append(grid);moduleCards.append(section);
    });
  }

  const accessible=document.querySelector("#accessibleSkillList");
  if(accessible){
    accessible.replaceChildren();
    modules.forEach((module,index)=>{
      const button=document.createElement("button");button.type="button";button.className="accessible-skill";
      button.dataset.accessibleSkill=module.id;button.dataset.category=module.categoryId;
      button.dataset.search=(module.title+" "+module.category+" "+module.meaning).toLowerCase();
      button.setAttribute("aria-label","Open "+module.title+" details");
      const n=document.createElement("span");n.className="skill-index";n.textContent=String(index+1).padStart(2,"0");
      const copy=document.createElement("span");const title=document.createElement("strong");title.textContent=module.title;
      const category=document.createElement("small");category.textContent=module.category;copy.append(title,category);
      const arrow=document.createElement("span");arrow.className="skill-arrow";arrow.textContent="↗";
      button.append(n,copy,arrow);
      button.addEventListener("click",()=>openModule(module.id));
      accessible.append(button);
    });
    accessible.addEventListener("keydown",event=>{
      if(!["ArrowDown","ArrowUp","Home","End"].includes(event.key))return;
      const buttons=[...accessible.querySelectorAll("button")].filter(button=>!button.hidden);
      const index=buttons.indexOf(document.activeElement);
      if(index<0||!buttons.length)return;
      event.preventDefault();
      const next=event.key==="Home"?0:event.key==="End"?buttons.length-1:(index+(event.key==="ArrowDown"?1:-1)+buttons.length)%buttons.length;
      buttons[next].focus();
    });
  }

  const filters=document.querySelector("#clusterFilters");
  const search=document.querySelector("#skillSearch");
  const count=document.querySelector("#skillCount");
  const requestedCategory=new URLSearchParams(location.search).get("category");
  let selectedCategory=skills.categories.some(category=>category.id===requestedCategory)?requestedCategory:"all",query="";
  const skillElements=()=>[...document.querySelectorAll("[data-skill-card],[data-accessible-skill]")];
  function applyFilters(){
    universe?.filter(selectedCategory);
    universe?.search(query);
    let visibleCards=0;
    skillElements().forEach(item=>{
      const categoryMatch=selectedCategory==="all"||item.dataset.category===selectedCategory;
      const queryMatch=!query||(item.dataset.search||"").includes(query);
      item.hidden=!(categoryMatch&&queryMatch);
      if(item.hasAttribute("data-skill-card")&&!item.hidden)visibleCards++;
    });
    document.querySelectorAll(".module-category").forEach(section=>{
      section.hidden=!Array.from(section.querySelectorAll("[data-skill-card]")).some(item=>!item.hidden);
    });
    if(count)count.textContent=visibleCards+" / "+modules.length+" modules";
  }
  if(filters){
    filters.replaceChildren();
    const all=document.createElement("button");all.className="filter-chip is-active";all.type="button";all.dataset.filter="all";all.textContent="All networks";filters.append(all);
    skills.categories.forEach(category=>{
      const button=document.createElement("button");button.className="filter-chip";button.type="button";
      button.dataset.filter=category.id;button.textContent=category.name;filters.append(button);
    });
    filters.querySelectorAll("[data-filter]").forEach(button=>{
      button.classList.toggle("is-active",button.dataset.filter===selectedCategory);
      button.addEventListener("click",()=>{
      filters.querySelectorAll("[data-filter]").forEach(item=>item.classList.toggle("is-active",item===button));
      selectedCategory=button.dataset.filter;
      applyFilters();
      });
    });
  }
  search?.addEventListener("input",()=>{
    query=search.value.trim().toLowerCase();
    applyFilters();
  });
  applyFilters();

  document.querySelectorAll("[data-universe-view]").forEach(button=>button.addEventListener("click",()=>{
    document.querySelectorAll("[data-universe-view]").forEach(item=>item.classList.toggle("is-active",item===button));
    universe?.morph(button.dataset.universeView);
  }));
  document.querySelector("#pingUniverse")?.addEventListener("click",()=>universe?.ping());
  document.querySelector("#resetUniverse")?.addEventListener("click",()=>universe?.resetCamera());
  document.querySelector("#skillPanelClose")?.addEventListener("click",closeModule);
  const status=document.querySelector("#skillUniverseStatus");
  if(status)status.textContent=universe?"3D network online · "+modules.length+" modules":"WebGL unavailable · accessible module index ready";
  window.addEventListener("pagehide",()=>universe?.destroy(),{once:true});
}
