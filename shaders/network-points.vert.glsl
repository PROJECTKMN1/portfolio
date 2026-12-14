attribute float aSize;
attribute float aSeed;
attribute vec3 aColor;
uniform float uTime;
uniform float uPixelRatio;
uniform vec3 uTint;
uniform vec3 uShock;
uniform float uShockTime;
varying vec3 vColor;
varying float vAlpha;
varying float vShock;
void main() {
  vec3 p = position;
  float pulse = 0.78 + 0.22 * sin(uTime * 1.8 + aSeed);
  float shockAge = uTime - uShockTime;
  float shockDistance = distance(p.xy, uShock.xy);
  float wave = 1.0 - smoothstep(0.0, 0.75, abs(shockDistance - shockAge * 7.0));
  vShock = (shockAge > 0.0 && shockAge < 2.5) ? wave : 0.0;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  vColor = mix(mix(aColor, uTint, 0.22), vec3(0.43, 0.95, 1.0), vShock * 0.9);
  vAlpha = 0.26 + pulse * 0.14 + vShock * 0.12;
  gl_PointSize = min(2.8 * uPixelRatio, aSize * uPixelRatio * (72.0 / max(3.0, -mvPosition.z)) * (pulse + vShock * 0.25));
  gl_Position = projectionMatrix * mvPosition;
}