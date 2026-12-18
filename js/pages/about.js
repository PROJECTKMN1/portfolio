import { NetworkCore } from "../engine/NetworkCore.js";

export async function initAbout({engine,gsap}){
  if(!engine)return;
  const core=new NetworkCore({
    engine,gsap,host:document.querySelector(".hero-portrait"),
    scale:.5,interactive:false
  });
  core.init();
}
