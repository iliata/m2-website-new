/**
 * Може ли това устройство да покаже 3D къщата (DECISIONS Фаза 5 №7). Ако не — остава снимката с точките.
 * Не: без WebGL 2, с включено пестене на данни, слабо устройство (малко памет или ядра), много бавна мрежа.
 */
interface Nav extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
}

export function canShow3d(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Nav;
  if (nav.connection?.saveData) return false;
  if (nav.connection?.effectiveType && /(^|-)2g$/.test(nav.connection.effectiveType)) return false;
  if (typeof nav.deviceMemory === "number" && nav.deviceMemory < 4) return false;
  if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency < 4) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    return false;
  }
  return true;
}

export const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
