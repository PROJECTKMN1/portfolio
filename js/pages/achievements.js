export async function initAchievements({gsap}){
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches||document.body.classList.contains("effects-reduced");if(reduce||!gsap)return;
  document.querySelectorAll("[data-achievement-card]").forEach(card=>{
    card.addEventListener("pointermove",event=>{const r=card.getBoundingClientRect(),x=(event.clientX-r.left)/r.width-.5,y=(event.clientY-r.top)/r.height-.5;gsap.to(card,{rotateY:x*7,rotateX:-y*6,transformPerspective:1000,duration:.28,ease:"power2.out"});});
    card.addEventListener("pointerleave",()=>gsap.to(card,{rotateY:0,rotateX:0,duration:.42,ease:"power3.out"}));
  });
}
