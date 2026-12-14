import { createNetworkDevice } from "../engine/NetworkEngine.js";
import { getOrCreateNetworkCore } from "../engine/NetworkCore.js";
export async function initAbout({THREE,gsap,engine}){
  if(!engine)return;
  const core=getOrCreateNetworkCore(THREE,engine,gsap);core.mount(".portrait-frame",.5);
  const rig=new THREE.Group();engine.scene.add(rig);
  const models=[
    ["router",0xa78bfa,[-7.5,2.8,-1],.48],["router",0x8b5cf6,[7.2,2.2,-2],.48],
    ["switch",0xd946ef,[-7,-2.5,-2],.52],["switch",0xa78bfa,[7.3,-2.8,-1],.5],
    ["server",0xc4b5fd,[-5.2,0,-2],.36],["router",0xf0abfc,[5.4,-.2,-2],.38]
  ];
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches||document.body.classList.contains("effects-reduced");
  models.forEach(([type,color,pos,scale],i)=>{const model=createNetworkDevice(THREE,type,color);model.position.set(...pos);model.scale.setScalar(scale);model.rotation.y=i%2?.28:-.25;rig.add(model);if(!reduce){gsap.to(model.position,{y:pos[1]+(i%2?.32:-.25),duration:3.4+i*.32,ease:"sine.inOut",repeat:-1,yoyo:true,delay:i*.12});gsap.to(model.rotation,{z:.09,duration:4+i*.3,ease:"sine.inOut",repeat:-1,yoyo:true});}});
  const unregister=engine.addUpdater(({time})=>{if(!reduce&&!document.body.classList.contains("effects-reduced"))rig.rotation.y=Math.sin(time*.12)*.035;});
  return ()=>{
    unregister();
    gsap.killTweensOf(rig);
    rig.traverse(object=>{object.geometry?.dispose?.();if(Array.isArray(object.material))object.material.forEach(material=>material.dispose?.());else object.material?.dispose?.();});
    engine.scene.remove(rig);
    core.setVisible(false);
  };
}
