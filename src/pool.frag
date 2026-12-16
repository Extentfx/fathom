// ai was used (entirely) for this file

#version 300 es
precision highp float;

out vec4 frag;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_sun;
uniform float u_still;

const float DEPTH = 1.35;
const float IOR = 1.333;

float wave(vec2 p, vec2 d, float freq, float t, float amp) {
  return amp * sin(dot(p, normalize(d)) * freq + t);
}

float height(vec2 p) {
  float t = u_time * (1.0 - u_still);
  float h = 0.0;
  h += wave(p, vec2(1.0, 0.32), 2.8, t * 1.15, 0.045);
  h += wave(p, vec2(-0.72, 1.0), 4.6, t * 1.45, 0.022);
  h += wave(p, vec2(0.46, -1.0), 7.4, t * 1.9, 0.011);
  h += wave(p, vec2(-1.0, -0.18), 1.7, t * 0.72, 0.055);
  h += wave(p, vec2(0.2, 0.96), 11.0, t * 2.4, 0.004);
  return h;
}

vec3 normalAt(vec2 p) {
  float e = 0.012;
  float hx = height(p + vec2(e, 0.0)) - height(p - vec2(e, 0.0));
  float hz = height(p + vec2(0.0, e)) - height(p - vec2(0.0, e));
  return normalize(vec3(-hx, 2.0 * e, -hz));
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

vec3 sunDir() {
  vec2 s = u_sun * 2.0 - 1.0;
  return normalize(vec3(s.x * 1.4, 0.42 + 0.35 * (1.0 - length(s) * 0.4), s.y * 1.2 - 0.15));
}

vec3 sky(vec3 rd, vec3 L) {
  float he = rd.y * 0.5 + 0.5;
  vec3 zen = vec3(0.05, 0.08, 0.12);
  vec3 hor = vec3(0.62, 0.48, 0.32);
  vec3 col = mix(hor, zen, smoothstep(0.0, 1.0, he));
  float sun = pow(max(dot(rd, L), 0.0), 180.0);
  float glow = pow(max(dot(rd, L), 0.0), 8.0);
  col += vec3(1.0, 0.86, 0.55) * sun * 3.2;
  col += vec3(1.0, 0.55, 0.22) * glow * 0.35;
  return col;
}

vec3 mosaic(vec2 p) {
  vec2 cell = floor(p * 7.5);
  float n = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
  vec3 a = vec3(0.62, 0.58, 0.5);
  vec3 b = vec3(0.38, 0.44, 0.42);
  vec3 c = vec3(0.72, 0.64, 0.48);
  vec3 tile = n < 0.34 ? a : n < 0.7 ? b : c;
  vec2 f = fract(p * 7.5) - 0.5;
  float grout = smoothstep(0.46, 0.5, max(abs(f.x), abs(f.y)));
  tile = mix(tile, vec3(0.18, 0.2, 0.21), grout);
  float vein = smoothstep(0.02, 0.0, abs(sin(p.x * 3.1 + p.y * 1.4) * 0.08));
  tile += vec3(0.15, 0.12, 0.06) * vein * (1.0 - grout);
  return tile;
}

vec2 floorHit(vec2 xz, vec3 L, float eta) {
  vec3 p = vec3(xz.x, height(xz), xz.y);
  vec3 n = normalAt(xz);
  vec3 rd = refract(-L, n, eta);
  if (rd.y > -0.002) {
    return xz + vec2(4.0);
  }
  float t = (p.y + DEPTH) / max(-rd.y, 0.002);
  return p.xz + rd.xz * t;
}

float caustic(vec2 xz, vec3 L) {
  float e = 0.03;
  vec2 h = floorHit(xz, L, 1.0 / IOR);
  vec2 hx = floorHit(xz + vec2(e, 0.0), L, 1.0 / IOR);
  vec2 hy = floorHit(xz + vec2(0.0, e), L, 1.0 / IOR);
  float area = abs((hx.x - h.x) * (hy.y - h.y) - (hx.y - h.y) * (hy.x - h.x));
  return clamp((e * e) / max(area, 1e-5), 0.0, 14.0);
}

void main() {
  vec2 fragCoord = gl_FragCoord.xy;
  vec2 p = (2.0 * fragCoord - u_res) / u_res.y;
  vec3 ro = vec3(0.0, 2.05, 3.15);
  vec3 ta = vec3(0.0, -0.15, 0.0);
  vec3 ww = normalize(ta - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec3 rd = normalize(p.x * uu + p.y * vv + 1.55 * ww);
  vec3 L = sunDir();

  if (rd.y >= -0.0001) {
    frag = vec4(sky(rd, L), 1.0);
    return;
  }

  float t = -ro.y / rd.y;
  vec3 hit = ro + rd * t;
  vec2 xz = hit.xz;
  float pool = sdRoundBox(xz, vec2(1.72, 1.08), 0.22);
  vec3 n = normalAt(xz);
  vec3 V = normalize(-rd);

  vec3 stone = vec3(0.09, 0.1, 0.11);
  float grain = fract(sin(dot(floor(xz * 40.0), vec2(12.9, 78.2))) * 43758.5);
  stone += 0.03 * grain;

  if (pool > 0.06) {
    float fog = exp(-0.08 * t);
    vec3 col = mix(vec3(0.04, 0.045, 0.05), stone, fog);
    col += sky(rd, L) * 0.04;
    frag = vec4(col, 1.0);
    return;
  }

  vec3 refl = reflect(rd, n);
  vec3 rcol = sky(refl, L);
  float fres = mix(0.04, 1.0, pow(1.0 - max(dot(n, V), 0.0), 5.0));

  vec3 eta = vec3(1.0 / 1.325, 1.0 / 1.333, 1.0 / 1.342);
  vec3 fcol = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    vec3 rfr = refract(rd, n, eta[i]);
    vec3 sampleCol;
    if (rfr.y >= 0.0) {
      sampleCol = rcol;
    } else {
      float tf = -(hit.y + DEPTH) / rfr.y;
      vec2 fz = hit.xz + rfr.xz * tf;
      sampleCol = mosaic(fz * 0.85);
      float cau = caustic(xz, L);
      sampleCol += vec3(1.0, 0.92, 0.7) * cau * 0.12;
      float dist = length(vec3(fz.x, -DEPTH, fz.y) - hit);
      vec3 water = vec3(0.05, 0.22, 0.28);
      sampleCol = mix(sampleCol, water, 1.0 - exp(-0.45 * dist));
    }
    fcol[i] = sampleCol[i];
  }

  float spec = pow(max(dot(n, normalize(L + V)), 0.0), 220.0);
  vec3 col = mix(fcol, rcol, fres);
  col += vec3(1.0, 0.9, 0.7) * spec * 1.4;

  float rim = smoothstep(0.06, 0.0, pool);
  float lip = smoothstep(0.02, 0.0, abs(pool));
  col = mix(stone * 1.4, col, rim);
  col = mix(col, vec3(0.22, 0.2, 0.18), lip * 0.85);

  float vig = 1.0 - 0.22 * dot(p, p);
  col *= vig;
  col = pow(max(col, 0.0), vec3(0.92));
  frag = vec4(col, 1.0);
}