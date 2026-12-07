/**
 * Рисуването на стаята (WebGL 2, без библиотеки). Снимката е основата; върху нея на слоеве се слагат:
 * подът (дъски от атлас или плочки), стените (плочки или пана), вратата и санитарията (изрязани снимки).
 * Всеки слой се умножава по светлината, взета от самата снимка, и се ограничава с маската на повърхността,
 * така че мебелите остават отпред. Сметките за цвета са в линейно пространство.
 *
 * Дъските: истински размер от данните на продукта; на редове с разминати челни фуги, „рибена кост“ или „шеврон“
 * според продукта; фаска, ако продуктът има; случайно парче от атласа за всяка дъска, обърнато по четири начина.
 * Отраженията от снимката (прозорец върху гладък под) се добавят върху новия под според гланца на продукта.
 * Плочките: истински размер в мм, фуга, всяка втора плочка е завъртяна, за да не се повтаря шарката.
 * Текстурите са с mipmap и анизотропно филтриране: в далечината шарката не трепти.
 */
import { invert, type Mat3 } from "./homography";
import { GLOW_SCALE } from "./image-ops";
import { straightParams, type FloorLaying, type FloorPattern } from "./plank-layout";
import type { FloorPlanks } from "./types";

const VERT = `#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const MAX_PIECES = 64;

const COMMON = `#version 300 es
precision highp float;
uniform vec2 uSize;
out vec4 outColor;
vec3 toLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
vec3 toSrgb(vec3 c) { c = clamp(c, 0.0, 1.0); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
`;

const PHOTO = `${COMMON}
uniform sampler2D uRoom;
void main() {
  vec2 uv = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uSize;
  outColor = vec4(texture(uRoom, uv).rgb, 1.0);
}`;

const SURFACE = `
uniform sampler2D uMask;
uniform vec4 uMaskChan;
uniform sampler2D uLight;
uniform float uLightAlbedo;
uniform mat3 uPxToMm;
uniform sampler2D uGlow;
uniform int uUseGlow;
// повърхността под светлината на мястото; върху нова стена и сиянието на светеща лампа от снимката (image-ops,
// GLOW_SCALE): допълнителна светлина, отразена от новата стена (затова е в нейния цвят). Добавката се свива меко
// към бялото, без рязък ръб при светла стена; при много тъмна стена се брои поне малко отражение в нейния оттенък.
vec3 lit(vec3 albedo, vec3 light, vec2 uv) {
  vec3 base = albedo * light;
  if (uUseGlow == 0) return base;
  vec3 g = texture(uGlow, uv).rgb;
  g = g * g * ${GLOW_SCALE.toFixed(1)};
  float al = dot(albedo, vec3(0.2126, 0.7152, 0.0722));
  vec3 add = albedo * max(1.0, 0.08 / max(al, 1e-3)) * light * g;
  vec3 room = max(vec3(1.0) - base, vec3(1e-3));
  return base + room * (vec3(1.0) - exp(-add / room));
}
uniform float uSeed;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed * 17.13) * 43758.5453); }
`;

const PLANKS = `${COMMON}${SURFACE}
uniform sampler2D uAtlas;
uniform sampler2D uPieces;
uniform vec2 uAtlasSize;
uniform float uW, uL;       // дъската: ширина и (средна) дължина, мм
uniform float uJitter;      // колко „играят“ челните фуги при дъски с различна дължина, мм (0 = еднакви дъски)
uniform float uMmPerPx;
uniform int uCount;
uniform float uPieceLen[${MAX_PIECES}];
uniform int uPattern;       // 0 = редове, 1 = рибена кост, 2 = шеврон
uniform vec2 uBevel;        // фаската: по дългите страни и по челата, мм от ръба (0 = без фаска)
uniform float uGloss;       // колко от отраженията на снимката остават върху новия под

vec4 piece(int i) { return texelFetch(uPieces, ivec2(i, 0), 0); }

vec3 samplePiece(int i, float x, float t, vec2 gx, vec2 gy) {
  vec4 p = piece(i);
  vec2 px = vec2(p.x + clamp(x / uMmPerPx, 0.5, p.z - 0.5), p.y + clamp(t / uW * p.w, 0.5, p.w - 0.5));
  return toLin(textureGrad(uAtlas, px / uAtlasSize, gx, gy).rgb);
}

// Каква част от пиксела (широк fw мм) попада в ивицата ±w около фугата, на разстояние d от нея
float band(float d, float w, float fw) { return max(0.0, min(w, d + 0.5 * fw) - max(-w, d - 0.5 * fw)) / max(fw, 1e-4); }

void main() {
  vec2 fc = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 uv = fc / uSize;
  vec3 q = uPxToMm * vec3(fc, 1.0);
  vec2 mm = q.xy / q.z;
  vec2 dux = dFdx(mm), duy = dFdy(mm);
  float mask = dot(texture(uMask, uv), uMaskChan);
  if (mask < 0.004 || q.z <= 1e-9) { outColor = vec4(0.0); return; }

  // коя дъска: id (ред, номер, вид), място по дължината и напречно, дължина, разстояние до челната фуга;
  // A обръща мм върху пода в (по дължината, напречно) на дъската — за филтрирането на текстурата
  // (същите сметки: lib/visualizer/plank-layout.ts)
  vec3 id; float along, across, len, dEnd; mat2 A = mat2(1.0);
  if (uPattern == 1) {
    const float S = 0.70710678;
    vec2 p = vec2((mm.x - mm.y) * S, (mm.x + mm.y) * S);
    mat2 R = mat2(S, S, -S, S);
    float j0 = floor((p.x - p.y) / (2.0 * uL));
    id = vec3(0.0); along = 0.0; across = 0.0;
    for (int dj = -1; dj <= 1; dj++) {
      float j = j0 + float(dj);
      float i = floor((p.y + j * uL) / uW);
      vec2 c = vec2(p.x - i * uW - j * uL, p.y - i * uW + j * uL);
      if (c.x >= 0.0 && c.x < uL && c.y >= 0.0 && c.y < uW) { id = vec3(i, j, 0.0); along = c.x; across = c.y; A = R; break; }
      float k = floor((p.x - j * uL - uL) / uW);
      c = vec2(p.x - k * uW - j * uL, p.y - k * uW + j * uL);
      if (c.x >= uL && c.x < uL + uW && c.y >= uW - uL && c.y < uW) { id = vec3(k, j, 1.0); along = c.y - (uW - uL); across = c.x - uL; A = mat2(0.0, 1.0, 1.0, 0.0) * R; break; }
    }
    len = uL;
    dEnd = min(along, uL - along);
  } else if (uPattern == 2) {
    const float CA = 0.70710678, SA = 0.70710678;
    float column = uL * CA, pitch = uW / CA;
    float col = floor(mm.x / column);
    float xl = mm.x - col * column;
    bool odd = mod(col, 2.0) > 0.5;
    float xm = odd ? column - xl : xl;
    float t = mm.y - xm * (SA / CA);
    float row = floor(t / pitch);
    id = vec3(row, col, 0.0);
    along = xm / CA + (t - row * pitch) * SA;
    across = (t - row * pitch) * CA;
    len = uL + uW;
    dEnd = min(xl, column - xl);
    float sx = odd ? -1.0 : 1.0;
    A = mat2(sx * CA, -sx * SA, SA, CA);
  } else {
    float row = floor(mm.y / uW);
    float u = mm.x + fract(row * 0.618034 + hash(vec2(row, 3.1)) * 0.2) * uL;
    float k = floor(u / uL);
    float e0 = k * uL + (hash(vec2(row, k + 0.5)) - 0.5) * 2.0 * uJitter;
    float e1 = (k + 1.0) * uL + (hash(vec2(row, k + 1.5)) - 0.5) * 2.0 * uJitter;
    if (u < e0) { k -= 1.0; e1 = e0; e0 = k * uL + (hash(vec2(row, k + 0.5)) - 0.5) * 2.0 * uJitter; }
    else if (u >= e1) { k += 1.0; e0 = e1; e1 = (k + 1.0) * uL + (hash(vec2(row, k + 1.5)) - 0.5) * 2.0 * uJitter; }
    id = vec3(row, k, 0.0);
    along = u - e0;
    across = mm.y - row * uW;
    len = e1 - e0;
    dEnd = min(along, len - along);
  }
  vec2 la = A * dux, lb = A * duy;
  float rowScale = piece(0).w / uW;
  vec2 gx = vec2(la.x / uMmPerPx, la.y * rowScale) / uAtlasSize;
  vec2 gy = vec2(lb.x / uMmPerPx, lb.y * rowScale) / uAtlasSize;
  // колко мм от пода покрива пикселът: по дължината на дъската и напречно
  float fwAlong = abs(la.x) + abs(lb.x), fwAcross = abs(la.y) + abs(lb.y);

  // всяка дъска взима случайно парче от мострата, от случайно място, обърнато по дължина и/или напречно:
  // от едно парче излизат четири различни дъски и две еднакви една до друга почти не се срещат
  vec2 key = id.xy + id.z * 37.0;
  bool flipL = hash(key + 7.7) > 0.5, flipW = hash(key + 13.9) > 0.5;
  float x = flipL ? len - along : along;
  float tt = flipW ? uW - across : across;
  int idx = int(floor(hash(key) * float(uCount))) % uCount;
  float plen = uPieceLen[idx];
  float start = hash(key + 1.3) * max(0.0, plen - len);
  float pos = start + x;
  float remain = len - x;
  const float BLEND = 60.0;
  vec3 albedo = vec3(0.0);
  for (int s = 0; s < 24; s++) {
    if (pos < plen) {
      albedo = samplePiece(idx, pos, tt, gx, gy);
      float left = plen - pos;
      if (left < BLEND && remain > left) {
        int nxt = int(floor(hash(key + float(s) + 9.1) * float(uCount))) % uCount;
        vec3 b = samplePiece(nxt, BLEND - left, tt, gx, gy);
        albedo = mix(b, albedo, smoothstep(0.0, BLEND, left));
      }
      break;
    }
    pos -= plen - BLEND;
    idx = int(floor(hash(key + float(s) + 9.1) * float(uCount))) % uCount;
    plen = uPieceLen[idx];
  }
  // истинските дъски се различават леко по тон една от друга
  albedo *= 0.97 + 0.06 * hash(key + 21.3);

  // фугите. Самата фуга е тънка тъмна линия; при фаска (V) от двете ѝ страни има скосена ивица: едната страна е
  // в сянка, другата хваща светлина. В далечината, където фугата е по-тънка от пиксел, се смята каква част от
  // пиксела заема, затова избледнява плавно вместо да трепти.
  float dSide = min(across, uW - across);
  float lower = step(across, uW * 0.5);
  float fwS = max(fwAcross, 0.05), fwE = max(fwAlong, 0.05);
  float coreS = band(dSide, 0.35, fwS), coreE = band(dEnd, 0.35, fwE);
  float core = max(coreS, coreE);
  float bevS = uBevel.x > 0.0 ? band(dSide, uBevel.x, fwS) : 0.0;
  float bevE = uBevel.y > 0.0 ? band(dEnd, uBevel.y, fwE) : 0.0;
  float bevelled = step(0.001, uBevel.x + uBevel.y);
  float shade = max(bevS * mix(0.10, 0.30, lower), bevE * 0.2);
  float catchLight = bevS * (1.0 - lower) * 0.06;
  albedo *= (1.0 - core * mix(0.30, 0.55, bevelled)) * (1.0 - shade) * (1.0 + catchLight);

  vec4 lightTex = texture(uLight, uv);
  vec3 light = toLin(lightTex.rgb) / uLightAlbedo;
  // отраженията от старата снимка (прозорец върху гладък под): добавят се отгоре, без да се оцветяват от пода
  float spec = (1.0 - lightTex.a) * (1.0 - lightTex.a) * uGloss;
  outColor = vec4(toSrgb(lit(albedo, light, uv) + vec3(spec)), mask);
}`;

const TILES = `${COMMON}${SURFACE}
uniform sampler2D uTile;
uniform vec2 uTileMm;
uniform float uGrout;
uniform vec3 uGroutColor;
uniform float uOffset;
uniform vec2 uTexMm;
uniform float uSample;
uniform float uGloss;

void main() {
  vec2 fc = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 uv = fc / uSize;
  vec3 q = uPxToMm * vec3(fc, 1.0);
  vec2 mm = q.xy / q.z;
  vec2 dx = dFdx(mm) / uTileMm, dy = dFdy(mm) / uTileMm;
  float fw = max(fwidth(mm.x), fwidth(mm.y)) * 0.75;
  float mask = dot(texture(uMask, uv), uMaskChan);
  if (mask < 0.004 || q.z <= 1e-9) { outColor = vec4(0.0); return; }
  vec2 cell = uTileMm + uGrout;
  float row = floor(mm.y / cell.y);
  float x = mm.x + fract(row * uOffset) * cell.x;
  vec2 id = vec2(floor(x / cell.x), row);
  vec2 local = vec2(x - id.x * cell.x, mm.y - row * cell.y);
  vec2 t = (local - uGrout * 0.5) / uTileMm;
  if (hash(id) > 0.5) t = 1.0 - t;
  // снимката покрива uTexMm; когато е мостра (не цяла плочка), тя е по-голяма от плочката и всяка плочка
  // взима различно място от нея (ако все пак излезе извън края, мострата се повтаря огледално, без шев)
  vec2 k = uTileMm / uTexMm;
  vec2 s = clamp(t, 0.003, 0.997) * k + uSample * max(1.0 - k, 0.0) * vec2(hash(id + 11.3), hash(id + 27.9));
  vec2 m = 1.0 - abs(fract(s * 0.5) * 2.0 - 1.0);
  vec3 albedo = toLin(textureGrad(uTile, m, dx * k, dy * k).rgb);
  albedo *= 0.975 + 0.05 * hash(id + 3.7);
  vec2 d = min(local, cell - local) - uGrout * 0.5;
  float g = 1.0 - smoothstep(-fw, fw, min(d.x, d.y));
  float thin = clamp(uGrout / max(fw * 2.0, uGrout), 0.0, 1.0);
  albedo = mix(albedo, uGroutColor, g * thin);
  vec4 lightTex = texture(uLight, uv);
  vec3 light = toLin(lightTex.rgb) / uLightAlbedo;
  float spec = (1.0 - lightTex.a) * (1.0 - lightTex.a) * uGloss;
  outColor = vec4(toSrgb(lit(albedo, light, uv) + vec3(spec)), mask);
}`;

const CUTOUT = `${COMMON}
uniform mat3 uPxToUnit;
uniform sampler2D uTex;
uniform float uPad;
uniform sampler2D uMask;
uniform vec4 uMaskChan;
uniform int uMaskMode;     // 0 = без, 1 = само вътре в маската, 2 = само извън нея (мебелите отпред)
uniform sampler2D uLight;
uniform float uLightAlbedo;
uniform int uUseLight;     // 0 = само uGain, 1 = картата на светлината, 2 = uGain × яркостта от картата (своя снимка)
uniform vec3 uGain;
uniform float uShadow;     // > 0: рисува се само меката сянка
uniform vec2 uShadowShift;
uniform float uGround;     // > 0: петно сянка на пода под предмета
uniform float uTight;      // каква част от сянката е плътно до ръба (вградена врата) вместо разлята
uniform mat3 uUnitToPx;    // обратното на uPxToUnit: от точка на предмета към пиксел от снимката
uniform float uExposure;   // своя снимка: колко от светлината на стената взима предметът (1 = като новата стена)
uniform float uContact;    // > 0: тъмното там, където предметът опира в стената или пода
uniform float uStands;     // 1 = стои на пода (опира долу), 0 = окачен на стената

float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
/** Светлината на стената (линейно, с цвета ѝ) до предмета: точка в неговите части (0..1 по ширина и височина) */
vec3 lightAt(vec2 unit) {
  vec3 q = uUnitToPx * vec3(unit, 1.0);
  vec2 uv = clamp(q.xy / max(q.z, 1e-9) / uSize, 0.0, 1.0);
  return toLin(texture(uLight, uv).rgb) / uLightAlbedo;
}

void main() {
  vec2 fc = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  vec2 uv = fc / uSize;
  vec3 q = uPxToUnit * vec3(fc, 1.0);
  if (q.z <= 1e-9) { outColor = vec4(0.0); return; }
  vec2 p = q.xy / q.z;
  vec2 t = p * (1.0 - 2.0 * uPad) + uPad;
  float keep = 1.0;
  if (uMaskMode == 1) keep = dot(texture(uMask, uv), uMaskChan);
  if (uMaskMode == 2) keep = 1.0 - dot(texture(uMask, uv), uMaskChan);
  // своя снимка: светлината на стената зад предмета → средна светлина (с цвета ѝ) и посока
  vec3 around = vec3(1.0);
  float gx = 0.0, gy = 0.0;
  if (uUseLight == 2) {
    // точките са върху стената точно зад предмета: там пада светлината, която би го осветила
    vec3 L = lightAt(vec2(0.15, 0.5)), R = lightAt(vec2(0.85, 0.5)), T = lightAt(vec2(0.5, 0.15)), B = lightAt(vec2(0.5, 0.85)), C = lightAt(vec2(0.5, 0.5));
    around = (L + R + T + B + 2.0 * C) / 6.0;
    float a = max(lum(around), 1e-4);
    gx = clamp((lum(R) - lum(L)) / a / 0.7, -0.9, 0.9);
    gy = clamp((lum(B) - lum(T)) / a / 0.7, -0.6, 0.6);
  }
  if (uShadow > 0.0) {
    // сянката пада встрани от по-светлата страна
    vec2 shift = uShadowShift - vec2(gx * 0.05, 0.0);
    vec2 s = t - shift * (1.0 - 2.0 * uPad);
    if (any(lessThan(s, vec2(-0.2))) || any(greaterThan(s, vec2(1.2)))) { outColor = vec4(0.0); return; }
    float inside = step(0.0, s.x) * step(s.x, 1.0) * step(0.0, s.y) * step(s.y, 1.0);
    float soft = textureLod(uTex, clamp(s, 0.0, 1.0), 4.5).a * inside;
    float tight = textureLod(uTex, clamp(s, 0.0, 1.0), 2.5).a * inside;
    // по-плътна до пода (долу), по-лека нагоре
    float low = smoothstep(0.35, 1.0, p.y);
    float alpha = uShadow * mix((soft * 0.55 + tight * 0.45 * low) * mix(0.4, 1.0, low), tight * 0.8 + soft * 0.2, uTight);
    if (uGround > 0.0) {
      vec2 e = vec2((p.x - 0.5) / 0.6, (p.y - 1.0) / 0.085);
      alpha = max(alpha, uGround * (1.0 - smoothstep(0.15, 1.0, dot(e, e))));
    }
    if (uContact > 0.0) {
      // там, където предметът опира: точно по контура (окачен) или под долния ръб (стои на пода)
      float inT = step(0.0, t.x) * step(t.x, 1.0) * step(0.0, t.y) * step(t.y, 1.0);
      float ao = textureLod(uTex, clamp(t, 0.0, 1.0), 2.0).a * inT;
      if (uStands > 0.5) {
        float foot = textureLod(uTex, vec2(clamp(t.x, 0.0, 1.0), 1.0 - uPad - 0.012), 2.5).a;
        float band = exp(-pow((p.y - 1.0) / 0.028, 2.0));
        alpha = max(alpha, uContact * foot * band);
        alpha = max(alpha, uContact * 0.55 * ao * smoothstep(0.72, 1.0, p.y));
      } else alpha = max(alpha, uContact * ao);
    }
    outColor = vec4(0.0, 0.0, 0.0, alpha * keep);
    return;
  }
  if (any(lessThan(t, vec2(0.0))) || any(greaterThan(t, vec2(1.0)))) { outColor = vec4(0.0); return; }
  vec4 c = texture(uTex, t);
  if (c.a < 0.004) { outColor = vec4(0.0); return; }
  vec3 rgb = toLin(c.rgb / c.a);
  vec3 light = uGain;
  if (uUseLight == 1) light = toLin(texture(uLight, uv).rgb) / uLightAlbedo;
  // своя снимка: предметът взима светлината на стената около себе си (яркост и цвят) и посоката ѝ:
  // страната към по-светлото е по-светла
  if (uUseLight == 2) light = around * uExposure * max(0.3, 1.0 + gx * (p.x - 0.5) * 1.3 + gy * (p.y - 0.5) * 0.45);
  outColor = vec4(toSrgb(rgb * light), c.a * keep);
}`;

export type MaskData = { width: number; height: number; data: Uint8Array | Uint8ClampedArray };
export type TextureSource = TexImageSource | MaskData;

export interface GLPlane {
  mask: TextureSource;
  light: TextureSource;
  lightAlbedo: number;
}

export interface GLScene {
  size: [number, number];
  photo: TexImageSource;
  /** „floor“, „wall0“, „wall1“…, „door“ */
  planes: Record<string, GLPlane>;
  /** мебелите и другото, което стои отпред (само при своя снимка) */
  front?: MaskData;
  /** стаята „преди“, когато се различава от основата, върху която се рисува (банята: с и без санитарията) */
  before?: TexImageSource;
  /** своя снимка: сиянието на светеща лампа (RGBA, image-ops GLOW_SCALE), добавя се към светлината на новите стени */
  glow?: MaskData;
}

export type DrawItem =
  | {
      type: "planks"; plane: string; pxToMm: Mat3; planks: FloorPlanks; atlas: TexImageSource; seed: number;
      /** размерите, фаската и гланцът от данните на продукта и избраната подредба (lib/visualizer/plank-layout.ts) */
      laying?: FloorLaying; pattern?: FloorPattern;
    }
  | {
      type: "tile"; plane: string; pxToMm: Mat3; image: TexImageSource; widthMm: number; heightMm: number;
      /** колко мм покрива снимката; различно от размера на плочката, когато снимката е мостра */
      texMm: [number, number]; sample: boolean;
      /** фугата: цвят (линеен) и ширина в мм */
      grout: [number, number, number]; groutMm: number; seed: number;
      /** колко от отраженията на снимката остават (само върху пода) */
      gloss?: number;
    }
  | {
      type: "cutout"; pxToUnit: Mat3; image: TexImageSource; pad: number; plane?: string; behindFront?: boolean; gain: [number, number, number]; shadow?: number;
      /** своя снимка: повърхността, от чиято карта на светлината предметът взима местната яркост */
      lightFrom?: string;
      /** сянката: отместване (части от предмета), петно на пода под него, плътно до ръба (вградена врата) */
      shadowShift?: [number, number]; ground?: number; tight?: number;
      /** своя снимка: колко от светлината на стената (1 = като новата стена); тъмното при допира; стои ли на пода */
      exposure?: number; contact?: number; stands?: boolean;
    };

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
  return s;
}

/** Обратното на матрицата „пиксел → предмет“ (изроден четириъгълник: без светлина около предмета) */
function unitToPx(m: Mat3): Mat3 {
  try {
    return invert(m);
  } catch {
    return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  }
}

const isData = (s: TextureSource): s is MaskData => "data" in s && !(typeof ImageData !== "undefined" && s instanceof ImageData);

export class StudioRenderer {
  private gl: WebGL2RenderingContext;
  private programs: Record<"photo" | "planks" | "tiles" | "cutout", WebGLProgram>;
  private sceneTex = new Map<string, WebGLTexture>();
  private itemTex = new Map<TexImageSource, { texture: WebGLTexture; extra?: WebGLTexture }>();
  private scene: GLScene | null = null;
  private blank: WebGLTexture;
  readonly anisotropy: number;

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) throw new Error("WebGL 2 не се поддържа");
    this.gl = gl;
    const make = (frag: string) => {
      const p = gl.createProgram()!;
      gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VERT));
      gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, frag));
      gl.bindAttribLocation(p, 0, "a");
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
      return p;
    };
    this.programs = { photo: make(PHOTO), planks: make(PLANKS), tiles: make(TILES), cutout: make(CUTOUT) };
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ext = gl.getExtension("EXT_texture_filter_anisotropic");
    this.anisotropy = ext ? Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1;
    this.blank = this.upload({ width: 1, height: 1, data: new Uint8Array([255]) });
  }

  /** Най-голямата страна на текстура, която устройството приема */
  get maxSize(): number {
    return this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number;
  }

  private upload(src: TextureSource, opts: { mip?: boolean; premultiply?: boolean } = {}) {
    const gl = this.gl;
    const t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!opts.premultiply);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (isData(src)) {
      const rgba = src.data.length === src.width * src.height * 4;
      const data = src.data instanceof Uint8Array ? src.data : new Uint8Array(src.data.buffer, src.data.byteOffset, src.data.length);
      if (rgba) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, src.width, src.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, src.width, src.height, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    if (opts.mip) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const ext = gl.getExtension("EXT_texture_filter_anisotropic");
      if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, this.anisotropy);
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  setScene(scene: GLScene) {
    const gl = this.gl;
    for (const t of this.sceneTex.values()) gl.deleteTexture(t);
    this.sceneTex.clear();
    this.scene = scene;
    this.canvas.width = scene.size[0];
    this.canvas.height = scene.size[1];
    this.sceneTex.set("photo", this.upload(scene.photo));
    const shared = new Map<TextureSource, WebGLTexture>();
    const once = (src: TextureSource) => {
      let t = shared.get(src);
      if (!t) shared.set(src, (t = this.upload(src)));
      return t;
    };
    for (const [key, plane] of Object.entries(scene.planes)) {
      this.sceneTex.set(`mask:${key}`, once(plane.mask));
      this.sceneTex.set(`light:${key}`, once(plane.light));
    }
    if (scene.front) this.sceneTex.set("front", this.upload(scene.front));
    if (scene.before) this.sceneTex.set("before", this.upload(scene.before));
    if (scene.glow) this.sceneTex.set("glow", this.upload(scene.glow));
  }

  /** Смяна само на маската или светлината на една повърхност (четката, намиране наново) */
  updatePlane(key: string, plane: GLPlane) {
    if (!this.scene) return;
    const gl = this.gl;
    for (const [name, src] of [[`mask:${key}`, plane.mask], [`light:${key}`, plane.light]] as const) {
      const old = this.sceneTex.get(name);
      if (old && [...this.sceneTex.values()].filter((t) => t === old).length === 1) gl.deleteTexture(old);
      this.sceneTex.set(name, this.upload(src));
    }
    this.scene.planes[key] = plane;
  }

  private itemTexture(item: DrawItem) {
    const gl = this.gl;
    const source = item.type === "planks" ? item.atlas : item.image;
    let entry = this.itemTex.get(source);
    if (entry) return entry;
    if (this.itemTex.size >= 24) {
      const [first, value] = this.itemTex.entries().next().value!;
      gl.deleteTexture(value.texture);
      if (value.extra) gl.deleteTexture(value.extra);
      this.itemTex.delete(first);
    }
    entry = { texture: this.upload(source, { mip: true, premultiply: item.type === "cutout" }) };
    if (item.type === "planks") {
      const n = Math.min(MAX_PIECES, item.planks.pieces.length);
      const data = new Float32Array(n * 4);
      item.planks.pieces.slice(0, n).forEach((p, i) => data.set([p.x, p.y, p.w, p.h], i * 4));
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 1, 0, gl.RGBA, gl.FLOAT, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      entry.extra = t;
    }
    this.itemTex.set(source, entry);
    return entry;
  }

  /** split: x в px, вляво от който остава снимката „преди“ (−1 = без); show = false → само снимката */
  draw(items: DrawItem[], opts: { split?: number; show?: boolean } = {}) {
    const { gl, scene } = this;
    if (!scene) return;
    const [W, H] = scene.size;
    gl.viewport(0, 0, W, H);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
    let program = this.programs.photo;
    const u = (n: string) => gl.getUniformLocation(program, n);
    const bind = (name: string, unit: number, t: WebGLTexture | undefined) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t ?? this.blank);
      gl.uniform1i(u(name), unit);
    };
    const pick = (p: WebGLProgram) => {
      program = p;
      gl.useProgram(p);
      gl.uniform2f(u("uSize"), W, H);
    };
    const mat = (name: string, m: Mat3) => gl.uniformMatrix3fv(u(name), false, [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
    pick(this.programs.photo);
    const before = this.sceneTex.get("before");
    bind("uRoom", 0, before ?? this.sceneTex.get("photo"));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (opts.show === false) return;
    const split = opts.split ?? -1;
    if (split >= W) return;
    if (split > 0) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(Math.round(split), 0, W - Math.round(split), H);
    }
    if (before) {
      bind("uRoom", 0, this.sceneTex.get("photo"));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    for (const item of items) {
      const tex = this.itemTexture(item);
      if (item.type === "cutout") {
        pick(this.programs.cutout);
        mat("uPxToUnit", item.pxToUnit);
        mat("uUnitToPx", unitToPx(item.pxToUnit));
        gl.uniform1f(u("uExposure"), item.exposure ?? 1);
        gl.uniform1f(u("uContact"), item.contact ?? 0);
        gl.uniform1f(u("uStands"), item.stands ? 1 : 0);
        bind("uTex", 0, tex.texture);
        gl.uniform1f(u("uPad"), item.pad);
        const plane = item.plane ? scene.planes[item.plane] : undefined;
        if (plane) {
          bind("uMask", 1, this.sceneTex.get(`mask:${item.plane}`));
          gl.uniform1i(u("uMaskMode"), 1);
        } else if (item.behindFront && scene.front) {
          bind("uMask", 1, this.sceneTex.get("front"));
          gl.uniform1i(u("uMaskMode"), 2);
        } else {
          bind("uMask", 1, this.blank);
          gl.uniform1i(u("uMaskMode"), 0);
        }
        gl.uniform4f(u("uMaskChan"), 1, 0, 0, 0);
        const local = !plane && item.lightFrom ? scene.planes[item.lightFrom] : undefined;
        bind("uLight", 2, plane ? this.sceneTex.get(`light:${item.plane}`) : local ? this.sceneTex.get(`light:${item.lightFrom}`) : this.blank);
        gl.uniform1i(u("uUseLight"), plane ? 1 : local ? 2 : 0);
        gl.uniform1f(u("uLightAlbedo"), plane?.lightAlbedo ?? local?.lightAlbedo ?? 1);
        gl.uniform3f(u("uGain"), ...item.gain);
        if (item.shadow) {
          gl.uniform1f(u("uShadow"), item.shadow);
          gl.uniform2f(u("uShadowShift"), ...(item.shadowShift ?? [0.035, 0.02]));
          gl.uniform1f(u("uGround"), item.ground ?? 0);
          gl.uniform1f(u("uTight"), item.tight ?? 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        gl.uniform1f(u("uShadow"), 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        continue;
      }
      const plane = scene.planes[item.plane];
      if (!plane) continue;
      pick(item.type === "planks" ? this.programs.planks : this.programs.tiles);
      bind("uMask", 0, this.sceneTex.get(`mask:${item.plane}`));
      gl.uniform4f(u("uMaskChan"), 1, 0, 0, 0);
      bind("uLight", 1, this.sceneTex.get(`light:${item.plane}`));
      gl.uniform1f(u("uLightAlbedo"), plane.lightAlbedo);
      const glow = item.plane.startsWith("wall") ? this.sceneTex.get("glow") : undefined;
      bind("uGlow", 4, glow);
      gl.uniform1i(u("uUseGlow"), glow ? 1 : 0);
      mat("uPxToMm", item.pxToMm);
      gl.uniform1f(u("uSeed"), item.seed);
      if (item.type === "planks") {
        const f = item.planks;
        bind("uAtlas", 2, tex.texture);
        bind("uPieces", 3, tex.extra);
        gl.uniform2f(u("uAtlasSize"), f.atlasSize[0], f.atlasSize[1]);
        // размерите са тези от данните на продукта; ако ги няма, остават измерените от мострата
        const laying = item.laying;
        const pattern = item.pattern ?? laying?.patterns[0] ?? "straight";
        const { cell, jitter } = straightParams(laying ?? f);
        gl.uniform1f(u("uW"), laying?.widthMm ?? f.widthMm);
        gl.uniform1f(u("uL"), pattern === "straight" ? cell : laying?.lengthMm ?? f.lengthMm);
        gl.uniform1f(u("uJitter"), pattern === "straight" ? jitter : 0);
        gl.uniform1i(u("uPattern"), pattern === "herringbone" ? 1 : pattern === "chevron" ? 2 : 0);
        const bevel = laying?.bevel ?? { sides: 0, mm: 0 };
        gl.uniform2f(u("uBevel"), bevel.sides ? bevel.mm : 0, bevel.sides === 4 ? bevel.mm : 0);
        gl.uniform1f(u("uGloss"), item.plane === "floor" ? laying?.gloss ?? 0 : 0);
        gl.uniform1f(u("uMmPerPx"), f.mmPerPx);
        const n = Math.min(MAX_PIECES, f.pieces.length);
        gl.uniform1i(u("uCount"), n);
        const lens = new Float32Array(MAX_PIECES);
        f.pieces.slice(0, n).forEach((p, i) => (lens[i] = p.lengthMm));
        gl.uniform1fv(u("uPieceLen"), lens);
      } else {
        bind("uTile", 2, tex.texture);
        gl.uniform2f(u("uTileMm"), item.widthMm, item.heightMm);
        gl.uniform2f(u("uTexMm"), item.texMm[0], item.texMm[1]);
        gl.uniform1f(u("uSample"), item.sample ? 1 : 0);
        gl.uniform1f(u("uGloss"), item.plane === "floor" ? item.gloss ?? 0 : 0);
        gl.uniform1f(u("uGrout"), item.groutMm);
        gl.uniform3f(u("uGroutColor"), ...item.grout);
        // дълги плочки (като дъски) се редят с разместване на една трета, другите — в права мрежа
        gl.uniform1f(u("uOffset"), item.widthMm / item.heightMm >= 2.8 ? 1 / 3 : 0);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.BLEND);
  }

  dispose() {
    const gl = this.gl;
    for (const t of this.sceneTex.values()) gl.deleteTexture(t);
    for (const { texture, extra } of this.itemTex.values()) {
      gl.deleteTexture(texture);
      if (extra) gl.deleteTexture(extra);
    }
    this.sceneTex.clear();
    this.itemTex.clear();
    this.scene = null;
  }
}
