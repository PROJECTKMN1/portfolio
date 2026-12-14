varying vec3 vColor;
varying float vAlpha;
varying float vShock;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  float glow = exp(-d * 15.0);
  float core = 1.0 - smoothstep(0.09, 0.16, d);
  float halo = exp(-max(0.0, d - 0.13) * 22.0) * 0.18;
  float alpha = (glow * 0.18 + halo + core * 0.54) * vAlpha;
  gl_FragColor = vec4(vColor * (0.92 + vShock * 0.4), alpha);
}