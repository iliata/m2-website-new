/**
 * Хомография „под в мм → пиксел“ (и обратно). Подът е равнина, затова 4 точки стигат — и за примерните стаи
 * (точките идват от Blender), и за качената снимка (4-те ъгъла, които посетителят мести).
 */
export type Mat3 = [number, number, number, number, number, number, number, number, number];
export type Pt = [number, number];

/** Решава A·x = b (Гаус с избор на главен елемент) */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-12) throw new Error("точките са на една линия");
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

/** H такава, че dst ≈ H·src (h33 = 1). При повече от 4 точки — най-малки квадрати. */
export function homography(src: Pt[], dst: Pt[]): Mat3 {
  if (src.length < 4 || src.length !== dst.length) throw new Error("трябват поне 4 двойки точки");
  // нормализация за по-добра точност (мм и px са в различен мащаб)
  const norm = (pts: Pt[]) => {
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const d = pts.reduce((a, p) => a + Math.hypot(p[0] - cx, p[1] - cy), 0) / pts.length || 1;
    const s = Math.SQRT2 / d;
    const T: Mat3 = [s, 0, -s * cx, 0, s, -s * cy, 0, 0, 1];
    return { T, pts: pts.map(([x, y]) => [s * (x - cx), s * (y - cy)] as Pt) };
  };
  const a = norm(src);
  const b = norm(dst);
  const rows: number[][] = [];
  const rhs: number[] = [];
  a.pts.forEach(([x, y], i) => {
    const [u, v] = b.pts[i];
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    rhs.push(u);
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    rhs.push(v);
  });
  // нормални уравнения: (AᵀA) h = Aᵀ b
  const AtA = Array.from({ length: 8 }, (_, i) => Array.from({ length: 8 }, (_, j) => rows.reduce((s, r) => s + r[i] * r[j], 0)));
  const Atb = Array.from({ length: 8 }, (_, i) => rows.reduce((s, r, k) => s + r[i] * rhs[k], 0));
  const h = solve(AtA, Atb);
  const Hn: Mat3 = [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  // H = Tb⁻¹ · Hn · Ta
  const H = mul(invert(b.T), mul(Hn, a.T));
  return scale(H, 1 / H[8]);
}

export function mul(A: Mat3, B: Mat3): Mat3 {
  const r = new Array(9).fill(0) as Mat3;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) r[i * 3 + j] += A[i * 3 + k] * B[k * 3 + j];
  return r;
}

const scale = (A: Mat3, s: number) => A.map((x) => x * s) as Mat3;

export function invert(m: Mat3): Mat3 {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-18) throw new Error("матрицата не се обръща");
  return scale([A, -(b * i - c * h), b * f - c * e, B, a * i - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d], 1 / det);
}

export function apply(H: Mat3, [x, y]: Pt): Pt {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}
