import { SkillsUniverse } from "../engine/SkillsUniverse.js";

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
  let universe=null;
  if(engine&&stage){
    try{
      universe=new SkillsUniverse({gsap,engine,OrbitControls,modules,categories:skills.categories,stage});
      universe.init();
    }catch(error){
      console.warn("Skills graph fallback:",error);
      document.documentElement.classList.add("static-fallback");
      universe?.destroy?.();universe=null;
    }
  }else{
    document.documentElement.classList.add("static-fallback");
  }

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
        button.setAttribute("aria-haspopup","true");
        const icon=document.createElement("span");icon.className="card-icon";
        icon.textContent=module.categoryId==="routing"?"⌁":module.categoryId==="switching"?"▦":module.categoryId==="wan"?"◎":module.categoryId==="windows"?"▤":"⬡";
        const title=document.createElement("strong");title.textContent=module.title;
        const excerpt=document.createElement("p");excerpt.className="card-copy";excerpt.textContent=module.meaning;
        const open=document.createElement("span");open.className="card-link";open.textContent="Open module ↗";
        button.append(icon,title,excerpt,open);
        button.addEventListener("click",()=>universe?universe.select(module.id):(location.href="detail.html?skill="+encodeURIComponent(module.id)));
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
      button.addEventListener("click",()=>universe?universe.select(module.id):(location.href="detail.html?skill="+encodeURIComponent(module.id)));
      accessible.append(button);
    });
    accessible.addEventListener("keydown",event=>{
      if(!["ArrowDown","ArrowUp"].includes(event.key))return;
      const buttons=[...accessible.querySelectorAll("button")],index=buttons.indexOf(document.activeElement);
      if(index<0)return;
      event.preventDefault();buttons[(index+(event.key==="ArrowDown"?1:-1)+buttons.length)%buttons.length].focus();
    });
  }

  const filters=document.querySelector("#clusterFilters");
  if(filters){
    filters.replaceChildren();
    const all=document.createElement("button");all.className="filter-chip is-active";all.type="button";all.dataset.filter="all";all.textContent="All networks";filters.append(all);
    skills.categories.forEach(category=>{
      const button=document.createElement("button");button.className="filter-chip";button.type="button";
      button.dataset.filter=category.id;button.textContent=category.name;filters.append(button);
    });
    filters.querySelectorAll("[data-filter]").forEach(button=>button.addEventListener("click",()=>{
      filters.querySelectorAll("[data-filter]").forEach(item=>item.classList.toggle("is-active",item===button));
      const selected=button.dataset.filter;
      universe?.filter(selected);
      document.querySelectorAll("[data-skill-card],[data-accessible-skill]").forEach(item=>{
        item.hidden=selected!=="all"&&item.dataset.category!==selected;
      });
      document.querySelectorAll(".module-category").forEach(section=>{
        section.hidden=selected!=="all"&&section.dataset.category!==selected;
      });
    }));
  }

  const search=document.querySelector("#skillSearch");
  const count=document.querySelector("#skillCount");
  search?.addEventListener("input",()=>{
    const query=search.value.trim().toLowerCase();
    universe?.search(query);
    let visible=0;
    document.querySelectorAll("[data-skill-card],[data-accessible-skill]").forEach(item=>{
      const matches=!query||item.dataset.search?.includes(query);
      item.hidden=!matches; if(matches&&item.hasAttribute("data-skill-card"))visible++;
    });
    document.querySelectorAll(".module-category").forEach(section=>{
      section.hidden=!Array.from(section.querySelectorAll("[data-skill-card]")).some(item=>!item.hidden);
    });
    if(count)count.textContent=(query?visible:modules.length)+" / "+modules.length+" modules";
  });

  document.querySelectorAll("[data-universe-view]").forEach(button=>button.addEventListener("click",()=>{
    document.querySelectorAll("[data-universe-view]").forEach(item=>item.classList.toggle("is-active",item===button));
    universe?.morph(button.dataset.universeView);
  }));
  document.querySelector("#pingUniverse")?.addEventListener("click",()=>universe?.ping());
  document.querySelector("#resetUniverse")?.addEventListener("click",()=>universe?.resetCamera());
  document.querySelector("#skillPanelClose")?.addEventListener("click",()=>universe?.closePanel());
  const status=document.querySelector("#skillUniverseStatus");
  if(status)status.textContent=universe?"3D network online · "+modules.length+" modules":"WebGL unavailable · accessible module index ready";
  window.addEventListener("pagehide",()=>universe?.destroy(),{once:true});
}
