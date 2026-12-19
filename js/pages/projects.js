export async function initProjects({gsap,projects}) {
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches||document.body.classList.contains("effects-reduced");
  const grid=document.querySelector("#projectGrid");
  if(grid){
    grid.replaceChildren();
    projects.projects.forEach(item=>{
      const card=document.createElement("a");card.className="glass-card project-card";card.dataset.projectCard="true";card.dataset.reveal="true";
      card.href="detail.html?project="+encodeURIComponent(item.slug);
      if(item.image){
        const img=document.createElement("img");img.className="project-image";img.src="../assets/"+item.image;img.alt=item.caption||item.title;img.width=640;img.height=400;img.loading="lazy";img.decoding="async";card.append(img);
      }else{
        const icon=document.createElement("div");icon.className="card-icon";icon.textContent=item.icon==="route"?"⌁":item.icon==="server"?"▤":item.icon==="globe"?"◎":"⬡";card.append(icon);
      }
      const kicker=document.createElement("p");kicker.className="project-number";kicker.textContent="PRJ-"+item.num+" · "+item.status;
      const title=document.createElement("h3");title.textContent=item.title;
      const summary=document.createElement("p");summary.textContent=item.summary;
      const tags=document.createElement("div");tags.className="tech-tags";
      item.tags.slice(0,4).forEach(tag=>{const chip=document.createElement("span");chip.className="tech-chip";chip.textContent=tag;tags.append(chip);});
      card.append(kicker,title,summary,tags);grid.append(card);
    });
  }
  document.querySelectorAll("[data-project-card]").forEach(card=>{
    if(!reduce&&gsap){
      card.addEventListener("pointermove",event=>{
        const r=card.getBoundingClientRect(),x=(event.clientX-r.left)/r.width-.5,y=(event.clientY-r.top)/r.height-.5;
        gsap.to(card,{rotateY:x*8,rotateX:-y*7,transformPerspective:1100,duration:.3,ease:"power2.out"});
        card.style.setProperty("--glare-x",(x+.5)*100+"%");card.style.setProperty("--glare-y",(y+.5)*100+"%");
      });
      card.addEventListener("pointerleave",()=>gsap.to(card,{rotateY:0,rotateX:0,duration:.45,ease:"power3.out"}));
    }
  });
  document.querySelectorAll("[data-copy]").forEach(button=>button.addEventListener("click",async()=>{
    const target=document.querySelector(button.dataset.copy);if(!target)return;
    try{await navigator.clipboard.writeText(target.textContent);button.textContent="Copied";setTimeout(()=>button.textContent="Copy",1300);}
    catch(_){button.textContent="Select and copy";}
  }));
  const slug=new URLSearchParams(location.search).get("project");
  if(!slug)return;
  const item=projects.projects.find(p=>p.slug===slug);
  if(!item){document.querySelector("#projectTitle")?.replaceChildren("Project not found");return;}
  document.title=item.title+" | MD Saydur Rahman";
  const put=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value||"";};
  put("projectTitle",item.title);put("projectSummary",item.summary);put("projectKicker","PRJ-"+item.num+" · "+item.status);put("projectChecks",item.checks);
  const tags=document.querySelector("#projectTags");
  if(tags){tags.innerHTML=item.tags.map(()=>'<span class="tech-chip"></span>').join("");[...tags.children].forEach((el,i)=>el.textContent=item.tags[i]);}
  const points=document.querySelector("#projectPoints");
  if(points){points.innerHTML=item.points.map(()=>"<li></li>").join("");[...points.children].forEach((el,i)=>el.textContent=item.points[i]);}
  const image=document.querySelector("#projectImage");
  if(item.image&&image){image.src="../assets/"+item.image;image.alt=item.caption||item.title;image.width=640;image.height=400;image.loading="lazy";image.decoding="async";image.hidden=false;}
  else if(image)image.hidden=true;
  put("projectEvidence",item.image?"The original topology supplied for this project is shown above.":"This project page documents the lab scope you described. Add your own screenshots or terminal output to strengthen its evidence.");
}
