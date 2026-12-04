/**
 * Рисуването на пода (WebGL 2, без библиотеки). Един пълноекранен триъгълник и един шейдър:
 * за всеки пиксел от пода → мм върху пода (обратна хомография) → коя дъска → кое парче от атласа →
 * цветът му × светлината от стаята. Извън пода остава снимката на стаята.
 *
 * Наредба „направо“ (решение 4): ред по ред; всеки ред има свое отместване на челните фуги (златно сечение
 * + случайност, за да не съвпадат фугите на съседни редове); всяка дъска взима случайно парче, случаен откъс
 * от него и понякога е завъртяна на 180°. Ако парчето е по-късо от дъската, дъската се допълва със следващо
 * парче с плавен преход по дължината (без фалшива челна фуга).
 */
import type { FloorPlanks } from "./types";
import type { Mat3 } from "./homography";

const VERT = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const MAX_PIECES = 64;

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uRoom;    // снимката на стаята (sRGB)
uniform sampler2D uMask;    // видимият под
uniform sampler2D uAtlas;   // изрязаните дъски (sRGB)
uniform sampler2D uPieces;  // RGBA32F: x, y, w, h в px на атласа
uniform sampler2D uLight;   // светлината по пода (sRGB); при примерните стаи = uRoom
uniform vec2 uSize;         // размер на стаята в px
uniform vec2 uAtlasSize;
uniform mat3 uPxToMm;       // обратната хомография
uniform float uLightAlbedo; // колко светъл е подът в uLight
uniform float uW, uL;       // ширина и дължина на дъската, мм
uniform float uMmPerPx;     // мм на пиксел от атласа
uniform int uCount;         // брой парчета
uniform float uPieceLen[${MAX_PIECES}]; // дължината на всяко парче, мм
uniform float uAngle;       // 0 или 90 — посока на дъските
uniform float uSeed;
uniform float uShow;        // 1 = новият под, 0 = стаята както е (за „преди / след“)
uniform float uSplit;       // x в px: вляво от него е „преди“ (-1 = без плъзгач)
out vec4 outColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.13) * 43758.5453); }
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }

vec4 piece(int i) { return texelFetch(uPieces, ivec2(i, 0), 0); }

// цвят от парче i: x мм по дължината, t мм напречно (0..uW)
vec3 samplePiece(int i, float x, float t, vec2 gx, vec2 gy) {
  vec4 p = piece(i);
  vec2 px = vec2(p.x + clamp(x / uMmPerPx, 0.5, p.z - 0.5), p.y + clamp(t / uW * p.w, 0.5, p.w - 0.5));
  return toLin(textureGrad(uAtlas, px / uAtlasSize, gx, gy).rgb);
}

void main() {
  vec2 fc = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y); // px, y надолу
  vec2 uv = fc / uSize;
  vec3 room = texture(uRoom, uv).rgb;
  float mask = texture(uMask, uv).r;
  if (mask < 0.002 || uShow < 0.5 || (uSplit >= 0.0 && fc.x < uSplit)) { outColor = vec4(room, 1.0); return; }

  vec3 q = uPxToMm * vec3(fc, 1.0);
  vec2 mm = q.xy / q.z;
  // u по дължината на дъската, t напречно
  vec2 ut = uAngle > 45.0 ? vec2(mm.y, mm.x) : mm;
  float u = ut.x, t = ut.y;

  float row = floor(t / uW);
  float tr = t - row * uW;
  float off = fract(row * 0.618034 + hash(vec2(row, 3.1)) * 0.3) * uL;
  float k = floor((u + off) / uL);
  float ul = u + off - k * uL;           // 0..uL в дъската

  // производни за mipmap: от непрекъснатите мм, не от прекъснатите след случайността
  vec2 dux = dFdx(ut), duy = dFdy(ut);
  vec2 gx = vec2(dux.x / uMmPerPx, dux.y / uW * piece(0).w) / uAtlasSize;
  vec2 gy = vec2(duy.x / uMmPerPx, duy.y / uW * piece(0).w) / uAtlasSize;

  // дъската: верига от парчета; първото с откъс от случайно място
  float h0 = hash(vec2(row, k));
  bool flip = hash(vec2(k, row) + 7.7) > 0.5;
  float x = flip ? uL - ul : ul;
  float tt = flip ? uW - tr : tr;
  int idx = int(floor(h0 * float(uCount))) % uCount;
  float len = uPieceLen[idx];
  float start = hash(vec2(row, k) + 1.3) * max(0.0, len - uL);
  float pos = start + x;
  float remain = uL - x;                 // колко остава до края на дъската
  const float BLEND = 60.0; // мм плавен преход между парчета в една дъска
  vec3 albedo = vec3(0.0);
  for (int s = 0; s < 24; s++) {
    if (pos < len) {
      albedo = samplePiece(idx, pos, tt, gx, gy);
      float left = len - pos;
      // парчето свършва преди дъската → плавно към следващото (без фалшива челна фуга)
      if (left < BLEND && remain > left) {
        int nxt = int(floor(hash(vec2(row, k) + float(s) + 9.1) * float(uCount))) % uCount;
        vec3 b = samplePiece(nxt, BLEND - left, tt, gx, gy);
        albedo = mix(b, albedo, smoothstep(0.0, BLEND, left));
      }
      break;
    }
    pos -= len - BLEND;
    idx = int(floor(hash(vec2(row, k) + float(s) + 9.1) * float(uCount))) % uCount;
    len = uPieceLen[idx];
  }

  // фугите: тънка тъмна линия по ръба на дъската (фаската), изгладена според размера на пиксела в мм
  float fw = max(fwidth(u), fwidth(t)) * 0.75 + 0.35;
  float dSide = min(tr, uW - tr);
  float dEnd = min(ul, uL - ul);
  float seam = (1.0 - smoothstep(0.0, fw, dSide)) * 0.42 + (1.0 - smoothstep(0.0, fw, dEnd)) * 0.42;
  albedo *= 1.0 - clamp(seam, 0.0, 0.55);

  vec3 light = toLin(texture(uLight, uv).rgb) / uLightAlbedo;
  vec3 floorLin = albedo * light;
  vec3 col = mix(toLin(room), floorLin, mask);
  outColor = vec4(toSrgb(col), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
  return s;
}

function texture(gl: WebGL2RenderingContext, img: TexImageSource, opts: { mip?: boolean; srgb?: boolean } = {}) {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img);
  if (opts.mip) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const ext = gl.getExtension("EXT_texture_filter_anisotropic");
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export interface Scene {
  room: TexImageSource;
  mask: TexImageSource;
  light: TexImageSource;
  lightAlbedo: number;
  size: [number, number];
  pxToMm: Mat3;
}

export class FloorRenderer {
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private tex: Record<string, WebGLTexture> = {};
  private floor: FloorPlanks | null = null;
  private scene: Scene | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false });
    if (!gl) throw new Error("WebGL 2 не се поддържа");
    this.gl = gl;
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
    this.prog = p;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  }

  setScene(s: Scene) {
    const gl = this.gl;
    this.scene = s;
    this.canvas.width = s.size[0];
    this.canvas.height = s.size[1];
    for (const k of ["room", "mask", "light"] as const) {
      if (this.tex[k]) gl.deleteTexture(this.tex[k]);
      this.tex[k] = texture(gl, s[k]);
    }
  }

  /** Само маската (четката при своя снимка) — без да се качват наново снимката и светлината */
  updateMask(mask: TexImageSource) {
    const gl = this.gl;
    if (!this.tex.mask) return;
    gl.bindTexture(gl.TEXTURE_2D, this.tex.mask);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, mask);
  }

  /** Само хомографията (местене на точките при своя снимка) */
  setPxToMm(m: Mat3) {
    if (this.scene) this.scene = { ...this.scene, pxToMm: m };
  }

  setFloor(f: FloorPlanks, atlas: TexImageSource) {
    const gl = this.gl;
    this.floor = f;
    if (this.tex.atlas) gl.deleteTexture(this.tex.atlas);
    this.tex.atlas = texture(gl, atlas, { mip: true });
    if (this.tex.pieces) gl.deleteTexture(this.tex.pieces);
    const n = Math.min(MAX_PIECES, f.pieces.length);
    const data = new Float32Array(n * 4);
    f.pieces.slice(0, n).forEach((p, i) => data.set([p.x, p.y, p.w, p.h], i * 4));
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 1, 0, gl.RGBA, gl.FLOAT, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.tex.pieces = t;
  }

  draw(opts: { angle: 0 | 90; seed: number; show?: boolean; split?: number }) {
    const { gl, scene: s, floor: f } = this;
    if (!s || !f) return;
    gl.viewport(0, 0, s.size[0], s.size[1]);
    gl.useProgram(this.prog);
    const u = (n: string) => gl.getUniformLocation(this.prog, n);
    const bind = (name: string, unit: number, t: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(u(name), unit);
    };
    bind("uRoom", 0, this.tex.room);
    bind("uMask", 1, this.tex.mask);
    bind("uAtlas", 2, this.tex.atlas);
    bind("uPieces", 3, this.tex.pieces);
    bind("uLight", 4, this.tex.light);
    gl.uniform2f(u("uSize"), s.size[0], s.size[1]);
    gl.uniform2f(u("uAtlasSize"), f.atlasSize[0], f.atlasSize[1]);
    // mat3 в GLSL е по колони
    const m = s.pxToMm;
    gl.uniformMatrix3fv(u("uPxToMm"), false, [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
    gl.uniform1f(u("uLightAlbedo"), s.lightAlbedo);
    gl.uniform1f(u("uW"), f.widthMm);
    gl.uniform1f(u("uL"), f.lengthMm);
    gl.uniform1f(u("uMmPerPx"), f.mmPerPx);
    const n = Math.min(MAX_PIECES, f.pieces.length);
    gl.uniform1i(u("uCount"), n);
    const lens = new Float32Array(MAX_PIECES);
    f.pieces.slice(0, n).forEach((p, i) => (lens[i] = p.lengthMm));
    gl.uniform1fv(u("uPieceLen"), lens);
    gl.uniform1f(u("uAngle"), opts.angle);
    gl.uniform1f(u("uSeed"), opts.seed);
    gl.uniform1f(u("uShow"), opts.show === false ? 0 : 1);
    gl.uniform1f(u("uSplit"), opts.split ?? -1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
