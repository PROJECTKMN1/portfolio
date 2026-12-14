precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uScroll;
uniform vec2 uPointer;
uniform vec3 uPageTint;
uniform float uOctaves;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 3; i++) {
    if (float(i) >= uOctaves) break;
    value += amplitude * noise(p);
    p *= 2.03;
    amplitude *= 0.5;
  }
  return value;
}
void main() {
  vec2 uv = vUv;
  uv.y += uScroll * 0.3;
  float animTime = uOctaves > 0.5 ? uTime : 0.0;
  float n = fbm(uv * 3.2 + vec2(animTime * 0.02, -animTime * 0.013));

  vec2 c1 = vec2(0.25 + sin(animTime * 0.02) * 0.06, 0.68 + cos(animTime * 0.02) * 0.04);
  vec2 c2 = vec2(0.78 + cos(animTime * 0.02) * 0.05, 0.28 + sin(animTime * 0.02) * 0.06);
  float blobOne = exp(-dot((uv - c1) * vec2(1.1, 1.6), (uv - c1) * vec2(1.1, 1.6)) * 8.0);
  float blobTwo = exp(-dot((uv - c2) * vec2(1.4, 1.0), (uv - c2) * vec2(1.4, 1.0)) * 9.0);

  vec3 color = mix(vec3(0.027, 0.016, 0.059), vec3(0.071, 0.031, 0.165), smoothstep(0.0, 1.0, uv.y));
  color += vec3(0.357, 0.129, 0.714) * blobOne * 0.25;
  color += vec3(0.851, 0.275, 0.937) * blobTwo * 0.12;
  color += vec3(0.18, 0.11, 0.35) * n * 0.055;
  float cursorGlow = 1.0 - smoothstep(0.0, 0.35, distance(uv, uPointer));
  color += vec3(0.545, 0.361, 0.965) * cursorGlow * 0.18;
  color += uPageTint * n * 0.018;
  gl_FragColor = vec4(color, 1.0);
}
