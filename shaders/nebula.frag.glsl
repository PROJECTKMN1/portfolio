precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uPointer;
uniform float uPointerActive;
uniform float uScroll;
uniform float uOctaves;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),f.x),
             mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),f.x),f.y);
}
float fbm(vec2 p){
  float value=0.0,amplitude=.5;
  for(int i=0;i<3;i++){
    if(float(i)>=uOctaves)break;
    value+=noise(p)*amplitude;p*=2.03;amplitude*=.5;
  }
  return value;
}
void main(){
  vec2 uv=vUv;uv.y+=uScroll*.3;
  vec3 color=mix(vec3(.027,.016,.059),vec3(.071,.031,.165),smoothstep(0.0,1.0,uv.y));
  if(uOctaves>0.0){
    float n=fbm(uv*3.0+vec2(uTime*.02,0.0));
    float blobA=exp(-distance(uv,vec2(.25+sin(uTime*.02)*.025,.68))*4.2);
    float blobB=exp(-distance(uv,vec2(.76,.27+cos(uTime*.02)*.02))*5.0);
    color+=vec3(.357,.129,.714)*blobA*.25*n;
    color+=vec3(.851,.275,.937)*blobB*.12*n;
  }
  float cursorGlow=exp(-pow(distance(uv,uPointer)/.35,2.0)*4.0);
  color+=vec3(.545,.361,.965)*cursorGlow*uPointerActive*.18;
  gl_FragColor=vec4(color,1.0);
}