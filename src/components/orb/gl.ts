import type { OrbFrame } from './renderer';

/**
 * WebGL-рендер кулі. Один спільний контекст на всю сторінку: кожна куля малює себе
 * в нього й одразу копіює кадр у свій 2D-canvas. Так десятки куль-аватарів у чаті
 * не впираються в ліміт WebGL-контекстів браузера (~16).
 */

type Rgb = [number, number, number];

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uAngle;
uniform float uEnergy;
uniform float uLevel;
uniform float uSeed;
uniform float uPx;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}

mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  vec2 p = vUv;
  float r = length(p);
  float aa = 3.0 / uPx;
  float alpha = 1.0 - smoothstep(1.0 - aa, 1.0, r);
  if (alpha <= 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float t = uTime;
  float e = uEnergy;
  // «лінза»: візерунок стискається до краю, як на поверхні кулі
  float z = sqrt(max(0.0, 1.0 - r * r));
  vec2 sp = p * (1.2 - 0.3 * z);

  // м'яке перетікання — сильніше, коли звучить голос
  vec2 n = vec2(
    fbm(sp * 0.9 + vec2(t * 0.12, uSeed)),
    fbm(sp * 0.9 + vec2(uSeed + 3.7, -t * 0.1))
  );
  vec2 w = sp + (n - 0.5) * (0.5 + 0.5 * e);

  // основа: плавний перелив двох кольорів, що повільно обертається
  vec2 bp = rot(uAngle * 0.35 + 0.6) * w;
  vec3 col = mix(uC1, uC2, smoothstep(-1.1, 0.7, bp.x + 0.35 * bp.y));

  // «пелюстки»: м'які овали, що кружляють навколо центру в різні боки
  float silk = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float dir = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
    float a = fi * 1.2566 + uAngle * (0.55 + 0.12 * fi) * dir + 0.35 * sin(t * 0.37 + fi * 2.1);
    vec2 q = rot(a) * w;
    vec2 c = vec2(0.42 + 0.1 * sin(t * 0.55 + fi * 1.7), 0.0);
    vec2 rad = vec2(0.66, 0.24 + 0.05 * sin(t * 0.8 + fi) + 0.08 * e);
    float d = length((q - c) / rad);
    float m = 1.0 - smoothstep(0.55, 1.15, d);
    vec3 pc = i == 1 || i == 3 ? uC3 : (i == 2 ? uC1 : uC2);
    col = mix(col, pc, m * 0.6);
    // світла «шовкова» лінія по краю пелюстки
    silk += exp(-pow((d - 0.9) * 2.6, 2.0)) * (0.5 + 0.5 * sin(t * 0.9 + fi * 1.3));
  }
  col += silk * (0.035 + 0.09 * e);

  // промені від центру — проступають, коли куля «говорить»
  float ang = atan(w.y, w.x);
  float rays = pow(0.5 + 0.5 * sin(ang * 3.0 + uAngle * 1.6 + n.x * 2.0), 4.0);
  col += rays * smoothstep(1.0, 0.1, r) * (0.02 + 0.14 * uLevel);

  // серце світлішає з енергією
  col = mix(col, vec3(1.0), smoothstep(0.8, 0.0, r) * (0.03 + 0.22 * e));

  // об'єм: відблиск зліва вгорі, м'яка тінь знизу, світлий обідок
  float spec = smoothstep(0.6, 0.0, length(p - vec2(-0.4, 0.45)));
  col += spec * spec * 0.16;
  // низ кулі — глибший відтінок насиченого кольору, а не сірий
  col = mix(col, uC2 * 0.9, (1.0 - smoothstep(-1.0, 0.3, p.y + 0.2 * p.x)) * 0.35);
  col += pow(1.0 - z, 4.0) * 0.14;

  // ледь помітне зерно
  col += (hash(gl_FragCoord.xy + fract(t * 7.0) * 61.0) - 0.5) * 0.03;

  col = clamp(col, 0.0, 1.0);
  gl_FragColor = vec4(col * alpha, alpha);
}`;

interface Shared {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  u: Record<string, WebGLUniformLocation | null>;
  size: number;
}

let shared: Shared | null = null;
let broken = false;

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
  return s;
}

function init(): Shared | null {
  if (broken || typeof document === 'undefined') return null;
  if (shared) return shared;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const gl = canvas.getContext('webgl', {
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      antialias: false,
      alpha: true,
    }) as WebGLRenderingContext | null;
    if (!gl) throw new Error('no webgl');

    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || 'link');
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

    const u: Shared['u'] = {};
    ['uTime', 'uAngle', 'uEnergy', 'uLevel', 'uSeed', 'uPx', 'uC1', 'uC2', 'uC3'].forEach(
      k => (u[k] = gl.getUniformLocation(prog, k)),
    );

    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      shared = null; // наступний кадр створить контекст заново
    });

    shared = { canvas, gl, u, size: 256 };
    return shared;
  } catch {
    broken = true; // WebGL недоступний — VOrb малює через Canvas 2D
    return null;
  }
}

export function hexToRgb01(hex: string): Rgb {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const n = parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(n)) return [0.18, 0.61, 0.86];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Малює кадр кулі в target (px×px). false — WebGL недоступний */
export function drawOrbGL(
  target: CanvasRenderingContext2D,
  px: number,
  colors: Rgb[],
  f: OrbFrame,
  seed: number,
): boolean {
  const s = init();
  if (!s) return false;
  const { gl, u, canvas } = s;
  if (gl.isContextLost()) return false;

  if (px > s.size) {
    s.size = Math.min(2048, Math.ceil(px / 128) * 128);
    canvas.width = canvas.height = s.size;
  }

  const [c1, c2 = c1, c3 = c2] = colors;
  gl.viewport(0, 0, px, px);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform1f(u.uTime, f.time);
  gl.uniform1f(u.uAngle, f.angle);
  gl.uniform1f(u.uEnergy, f.energy);
  gl.uniform1f(u.uLevel, f.level);
  gl.uniform1f(u.uSeed, seed);
  gl.uniform1f(u.uPx, px);
  gl.uniform3fv(u.uC1, c1);
  gl.uniform3fv(u.uC2, c2);
  gl.uniform3fv(u.uC3, c3);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  target.setTransform(1, 0, 0, 1, 0, 0);
  target.clearRect(0, 0, px, px);
  // WebGL малює від лівого нижнього кута — беремо нижній лівий квадрат px×px
  target.drawImage(canvas, 0, s.size - px, px, px, 0, 0, px, px);
  return true;
}
