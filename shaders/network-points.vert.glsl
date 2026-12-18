attribute float aSize;
attribute float aSeed;
attribute vec3 aColor;
attribute float aAlpha;
uniform float uTime;
uniform float uPixelRatio;
uniform float uScroll;
uniform float uMouseStrength;
uniform float uShockTime;
uniform float uSpeed;
uniform float uBrightness;
uniform vec3 uMouse;
uniform vec3 uShock;
varying vec3 vColor;
varying float vAlpha;
void main(){
  vec3 p=position;
  float t=uTime*uSpeed;
  p.x+=sin(t*.12+aSeed)*.35;
  p.y+=cos(t*.12+aSeed*1.7)*.35;
  float span=52.5;
  p.y=mod(p.y+uScroll*span+span*.5,span)-span*.5;
  float mouseDistance=distance(p.xy,uMouse.xy);
  float mouseForce=(1.0-smoothstep(0.0,1.6,mouseDistance))*uMouseStrength;
  vec2 mouseDirection=normalize(p.xy-uMouse.xy+vec2(.0001));
  p.xy+=mouseDirection*mouseForce*.6;
  float shockAge=uTime-uShockTime;
  float shockRadius=clamp(shockAge/.9,0.0,1.0)*6.0;
  float shockDistance=distance(p.xy,uShock.xy);
  float shockForce=(shockAge>=0.0&&shockAge<=.9)
    ? 1.0-smoothstep(.15,.65,abs(shockDistance-shockRadius)) : 0.0;
  p.xy+=normalize(p.xy-uShock.xy+vec2(.0001))*shockForce*.8;
  float twinkle=.65+.35*sin(t*1.1+aSeed);
  vColor=aColor;
  vAlpha=aAlpha*twinkle*uBrightness;
  vec4 mvPosition=modelViewMatrix*vec4(p,1.0);
  gl_PointSize=aSize*uPixelRatio;
  gl_Position=projectionMatrix*mvPosition;
}