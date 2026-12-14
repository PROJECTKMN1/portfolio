attribute float aSize;
attribute float aSeed;
attribute float aAlpha;
attribute vec3 aColor;

uniform float uTime;
uniform float uDpr;
uniform float uScroll;
uniform float uWorldHeight;
uniform float uSpeed;
uniform float uPointerTime;
uniform float uShockTime;
uniform vec2 uMouse;
uniform vec2 uShock;

varying vec3 vColor;
varying float vAlpha;

void main() {
  vec3 p = position;
  float speed = 0.12 + fract(aSeed * 0.17) * 0.03;
  p.x += sin(uTime * speed * uSpeed + aSeed) * 0.35;
  p.y += sin(uTime * speed * 0.8 * uSpeed + aSeed * 1.7) * 0.35;
  float parallax = mix(0.7, 1.3, (p.z + 6.0) / 8.0);
  p.y += uScroll * uWorldHeight * parallax;
  p.y = mod(p.y + uWorldHeight * 0.5, uWorldHeight) - uWorldHeight * 0.5;

  float pointerAge = uTime - uPointerTime;
  float pointerActive = 1.0 - smoothstep(0.0, 1.0, pointerAge);
  vec2 away = p.xy - uMouse;
  float pointerDistance = length(away);
  float pointerForce = (1.0 - smoothstep(0.0, 1.6, pointerDistance)) * 0.6 * pointerActive;
  p.xy += normalize(away + vec2(0.0001)) * pointerForce;

  float shockAge = uTime - uShockTime;
  float shockRadius = clamp(shockAge / 0.9 * 6.0, 0.0, 6.0);
  float shockDistance = length(p.xy - uShock);
  float shock = exp(-pow((shockDistance - shockRadius) * 2.1, 2.0));
  shock *= step(0.0, shockAge) * (1.0 - step(0.9, shockAge));
  p.xy += normalize(p.xy - uShock + vec2(0.0001)) * shock * 0.8;

  vec4 viewPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * viewPosition;
  gl_PointSize = aSize * uDpr;

  vColor = aColor;
  vAlpha = aAlpha * (0.78 + 0.22 * sin(uTime * 0.7 + aSeed)) + shock * 0.24;
}
