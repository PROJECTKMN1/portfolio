varying vec3 vColor;
varying float vAlpha;
varying float vShock;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  float glow = exp(-d * 11.0);
  float core = 1.0 - smoothstep(0.07, 0.19, d);
  float halo = exp(-max(0.0, d - 0.13) * 16.0) * 0.44;
  float alpha = (glow * 0.38 + halo + core * 0.82) * vAlpha;
  gl_FragColor = vec4(vColor * (1.0 + vShock * 1.3), alpha);
}