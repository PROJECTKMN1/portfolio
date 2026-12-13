(() => {
  "use strict";
  const doc=document, root=doc.documentElement, body=doc.body;
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine=window.matchMedia("(pointer: fine)");
  root.classList.add("js-motion");

  // Full-page network constellation with moving packet pulses.
  const canvas=doc.getElementById("mpNetworkCanvas");
  const ctx=canvas ? canvas.getContext("2d",{alpha:true}) : null;
  let W=0,H=0,dpr=1,nodes=[],packets=[],raf=0,last=0,spawn=0,visible=!doc.hidden;
  const pointer={x:-1000,y:-1000};
  const palette={node:[34,211,238],link:[56,137,205],pulse:[87,220,255]};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function seed(){
    const count=clamp(Math.round(W*H/26000),24,74);
    while(nodes.length<count) nodes.push({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.22,vy:(Math.random()-.5)*.22,r:1+Math.random()*1.5});
    nodes.length=count;
  }
  function resize(){
    if(!canvas||!ctx)return;
    W=window.innerWidth; H=window.innerHeight; dpr=clamp(window.devicePixelRatio||1,1,1.7);
    canvas.width=Math.round(W*dpr); canvas.height=Math.round(H*dpr);
    canvas.style.width=W+"px"; canvas.style.height=H+"px";
    ctx.setTransform(dpr,0,0,dpr,0,0); seed(); draw();
  }
  function draw(){
    if(!ctx)return;
    ctx.clearRect(0,0,W,H);
    const link=(W<680?106:144),l2=link*link;
    for(let i=0;i<nodes.length;i++){
      const a=nodes[i];
      for(let j=i+1;j<nodes.length;j++){
        const b=nodes[j],dx=a.x-b.x,dy=a.y-b.y,d=dx*dx+dy*dy;
        if(d<l2){
          const alpha=(1-Math.sqrt(d)/link)*.21;
          ctx.strokeStyle="rgba("+palette.link.join(",")+","+alpha.toFixed(3)+")";
          ctx.lineWidth=.85;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
        }
      }
      const dx=a.x-pointer.x,dy=a.y-pointer.y,d=dx*dx+dy*dy;
      if(d<21000){
        ctx.strokeStyle="rgba(34,211,238,"+((1-Math.sqrt(d)/145)*.19).toFixed(3)+")";
        ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(pointer.x,pointer.y);ctx.stroke();
      }
    }
    for(const a of nodes){
      ctx.fillStyle="rgba(75,211,245,.62)";ctx.beginPath();ctx.arc(a.x,a.y,a.r,0,Math.PI*2);ctx.fill();
    }
    for(const p of packets){
      const x=p.a.x+(p.b.x-p.a.x)*p.t,y=p.a.y+(p.b.y-p.a.y)*p.t;
      ctx.fillStyle="rgba(34,211,238,.12)";ctx.beginPath();ctx.arc(x,y,8,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="rgba(122,235,255,.9)";ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();
    }
  }
  function packet(){
    if(packets.length>5||nodes.length<2)return;
    const a=nodes[(Math.random()*nodes.length)|0];let b=null,best=160*160;
    for(const n of nodes){if(n===a)continue;const d=(n.x-a.x)**2+(n.y-a.y)**2;if(d<best){best=d;b=n;}}
    if(b)packets.push({a,b,t:0,s:.32+Math.random()*.34});
  }
  function tick(ts){
    raf=0;if(!ctx||reduce.matches||!visible)return;
    const dt=last?clamp(ts-last,0,40):16;last=ts;
    for(const n of nodes){n.x+=n.vx*dt/16;n.y+=n.vy*dt/16;if(n.x<-12)n.x=W+12;if(n.x>W+12)n.x=-12;if(n.y<-12)n.y=H+12;if(n.y>H+12)n.y=-12;}
    spawn+=dt;if(spawn>850){spawn=0;packet();}
    for(let i=packets.length-1;i>=0;i--){packets[i].t+=dt/1000*packets[i].s;if(packets[i].t>=1)packets.splice(i,1);}
    draw();raf=requestAnimationFrame(tick);
  }
  function sync(){if(!ctx)return;if(!reduce.matches&&visible){if(!raf){last=0;raf=requestAnimationFrame(tick);}}else if(raf){cancelAnimationFrame(raf);raf=0;draw();}}
  if(ctx){
    resize();window.addEventListener("resize",resize,{passive:true});
    window.addEventListener("pointermove",e=>{if(e.pointerType==="mouse"){pointer.x=e.clientX;pointer.y=e.clientY;}},{passive:true});
    window.addEventListener("pointerleave",()=>{pointer.x=-1000;pointer.y=-1000;},{passive:true});
    doc.addEventListener("visibilitychange",()=>{visible=!doc.hidden;sync();});
    if(reduce.addEventListener)reduce.addEventListener("change",sync);else reduce.addListener(sync);
    sync();
  }

  // Scroll reveal and reading progress.
  const reveal=[...doc.querySelectorAll("[data-reveal]")];
  if(reduce.matches||!("IntersectionObserver" in window)) reveal.forEach(e=>e.classList.add("mp-visible"));
  else {
    const io=new IntersectionObserver(entries=>entries.forEach(en=>{if(en.isIntersecting){en.target.classList.add("mp-visible");io.unobserve(en.target);}}),{threshold:.12,rootMargin:"0px 0px -4% 0px"});
    reveal.forEach((e,i)=>{e.style.setProperty("--reveal-delay",Math.min((i%4)*65,195)+"ms");io.observe(e);});
  }
  const bar=doc.getElementById("mpScrollProgress");let scrollBusy=false;
  function onScroll(){scrollBusy=false;const max=root.scrollHeight-window.innerHeight;bar&&bar.style.setProperty("transform","scaleX("+ (max>0?clamp(window.scrollY/max,0,1):0)+")");}
  window.addEventListener("scroll",()=>{if(!scrollBusy){scrollBusy=true;requestAnimationFrame(onScroll);}},{passive:true});onScroll();

  // Responsive glass navigation.
  const menuBtn=doc.getElementById("mpMenuToggle"),menu=doc.getElementById("mpNavLinks");
  function closeMenu(){if(!menu||!menuBtn)return;menu.classList.remove("is-open");menuBtn.setAttribute("aria-expanded","false");menuBtn.setAttribute("aria-label","Open menu");}
  menuBtn?.addEventListener("click",()=>{const open=menu.classList.toggle("is-open");menuBtn.setAttribute("aria-expanded",String(open));menuBtn.setAttribute("aria-label",open?"Close menu":"Open menu");});
  menu?.addEventListener("click",e=>{if(e.target.closest("a"))closeMenu();});
  doc.addEventListener("click",e=>{if(menu?.classList.contains("is-open")&&!e.target.closest(".mp-nav"))closeMenu();});
  doc.addEventListener("keydown",e=>{if(e.key==="Escape")closeMenu();});

  // Desktop cyber reticle: no custom cursor on touch or reduced-motion setups.
  if(fine.matches&&!reduce.matches){
    const cursor=doc.getElementById("mpCursor");
    if(cursor){
      body.classList.add("has-mp-cursor");cursor.style.opacity="1";
      let x=-100,y=-100,tx=-100,ty=-100;
      const move=()=>{x+=(tx-x)*.34;y+=(ty-y)*.34;cursor.style.transform="translate3d("+(x-17)+"px,"+(y-17)+"px,0)";requestAnimationFrame(move);};requestAnimationFrame(move);
      window.addEventListener("pointermove",e=>{tx=e.clientX;ty=e.clientY;},{passive:true});
      doc.querySelectorAll("a,button,input,textarea,[role=button]").forEach(el=>{
        el.addEventListener("pointerenter",()=>cursor.classList.add("is-hover"));
        el.addEventListener("pointerleave",()=>cursor.classList.remove("is-hover"));
      });
      window.addEventListener("pointerdown",()=>cursor.classList.add("is-down"));
      window.addEventListener("pointerup",()=>cursor.classList.remove("is-down"));
    }
  }

  // Glass-card pointer spotlight.
  doc.querySelectorAll(".mp-card").forEach(card=>card.addEventListener("pointermove",e=>{
    const r=card.getBoundingClientRect();card.style.setProperty("--mp-mx",(e.clientX-r.left)+"px");card.style.setProperty("--mp-my",(e.clientY-r.top)+"px");
  },{passive:true}));

  // Skills directory: compact, native dialog overlays with keyboard support.
  const payload=doc.getElementById("mpSkillData"),dialog=doc.getElementById("mpSkillDialog");
  if(payload&&dialog){
    let skills={};try{skills=JSON.parse(payload.textContent);}catch(e){skills={};}
    const title=doc.getElementById("mpSkillTitle"),kicker=doc.getElementById("mpSkillKicker"),meaning=doc.getElementById("mpSkillMeaning"),why=doc.getElementById("mpSkillWhy"),practice=doc.getElementById("mpSkillPractice"),checks=doc.getElementById("mpSkillChecks"),tags=doc.getElementById("mpSkillTags");
    let opener=null;
    function openSkill(slug,button){
      const s=skills[slug];if(!s)return;opener=button||doc.activeElement;
      title.textContent=s.title;kicker.textContent=s.category+" / technical module";
      meaning.textContent=s.meaning;why.textContent=s.why;practice.textContent=s.practice;checks.textContent=s.checks;
      tags.replaceChildren();
      [s.category,s.title,"Hands-on lab notes"].forEach(t=>{const span=doc.createElement("span");span.textContent=t;tags.appendChild(span);});
      if(!dialog.open)dialog.showModal();
    }
    doc.querySelectorAll("[data-skill]").forEach(btn=>btn.addEventListener("click",()=>openSkill(btn.dataset.skill,btn)));
    dialog.querySelector("[data-skill-close]")?.addEventListener("click",()=>dialog.close());
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();});
    dialog.addEventListener("close",()=>{if(opener&&opener.focus)opener.focus();});
    const search=doc.getElementById("mpSkillSearch"),cards=[...doc.querySelectorAll("[data-skill-card]")],count=doc.getElementById("mpSkillCount"),empty=doc.getElementById("mpSkillEmpty");
    function filter(){
      const q=(search?.value||"").trim().toLowerCase();let n=0;
      cards.forEach(c=>{const match=!q||c.dataset.search.includes(q);c.hidden=!match;if(match)n++;});
      doc.querySelectorAll(".mp-group").forEach(g=>{const has=[...g.querySelectorAll("[data-skill-card]")].some(c=>!c.hidden);g.hidden=!has;});
      if(count)count.textContent=n+" / "+cards.length+" modules";if(empty)empty.style.display=n?"none":"block";
    }
    search?.addEventListener("input",filter);filter();
  }

  // Animated Cisco/MikroTik terminal preview on the home page.
  const term=doc.getElementById("mpTerminalBody");
  if(term){
    const steps=[
      {p:"R1#",c:"show ip ospf neighbor",o:["Neighbor ID     State      Address       Interface","2.2.2.2         FULL/DR    10.0.12.2     Gi0/0"]},
      {p:"R1#",c:"show ip route ospf",o:["O    192.168.20.0/24 [110/20] via 10.0.12.2"]},
      {p:"[admin@MikroTik] >",c:"ip address print",o:["# ADDRESS            NETWORK         INTERFACE","0 192.168.88.1/24    192.168.88.0    bridge1"]},
      {p:"R1#",c:"show ip sla statistics",o:["Latest operation return code: OK","Number of successes: 128"]}
    ];
    if(reduce.matches){
      term.innerHTML=steps.slice(0,2).map(s=>'<div class="mp-terminal-row"><span class="mp-terminal-prompt">'+s.p+'</span> <span class="mp-terminal-cmd">'+s.c+'</span></div>'+s.o.map(o=>'<div class="mp-terminal-row mp-terminal-output">'+o+'</div>').join("")).join("");
    }else{
      let si=0,ci=0,oi=0,mode="command",timer=0;
      const text=(cls,t)=>{const d=doc.createElement("div");d.className="mp-terminal-row "+(cls||"");d.textContent=t;term.appendChild(d);term.scrollTop=term.scrollHeight;return d;};
      function step(){
        const s=steps[si];if(!s){si=0;ci=0;oi=0;mode="clear";timer=setTimeout(step,1200);return;}
        if(mode==="clear"){term.replaceChildren();mode="command";timer=setTimeout(step,300);return;}
        if(mode==="command"){
          let row=term.lastElementChild;
          if(!row||!row.dataset.command){row=doc.createElement("div");row.className="mp-terminal-row";row.dataset.command="1";const p=doc.createElement("span");p.className="mp-terminal-prompt";p.textContent=s.p+" ";const c=doc.createElement("span");c.className="mp-terminal-cmd";c.id="mpTypedCommand";row.append(p,c);term.appendChild(row);}
          const el=doc.getElementById("mpTypedCommand");ci++;el.textContent=s.c.slice(0,ci);
          if(ci<s.c.length)timer=setTimeout(step,22+Math.random()*32);else{mode="output";ci=0;timer=setTimeout(step,380);}
        }else{
          if(oi<s.o.length){text("mp-terminal-output",s.o[oi++]);timer=setTimeout(step,170);}
          else{si++;oi=0;mode="command";timer=setTimeout(step,950);}
        }
      }
      const terminalObserver=("IntersectionObserver" in window)?new IntersectionObserver(entries=>{if(entries[0].isIntersecting&&!timer){timer=setTimeout(step,700);}else if(!entries[0].isIntersecting){clearTimeout(timer);timer=0;}},{threshold:.1}):null;
      if(terminalObserver)terminalObserver.observe(term);else timer=setTimeout(step,700);
      doc.addEventListener("visibilitychange",()=>{if(doc.hidden){clearTimeout(timer);timer=0;}else if(!timer)timer=setTimeout(step,700);});
    }
  }
})();