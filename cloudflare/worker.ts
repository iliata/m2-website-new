/**
 * Входният файл на Worker-а пред сайта (wrangler.jsonc → main). Прави три неща преди Next:
 *
 * 1. Крие вътрешните файлове: `/_data/*` (парчетата на каталога) и `/_html/*` (готовите страници) са статични
 *    файлове, но отвън отговорът е 404. Сайтът ги чете през връзката ASSETS.
 * 2. Подава готовите страници направо от статичните файлове. При сборката всяка публична страница е записана под
 *    `/_html/<път>.html` (scripts/cf-build.mjs, lib/routing/snapshots.ts). За тях Next не се вика изобщо:
 *    безплатният план дава 10 ms процесорно време на заявка и рисуването на страница не се побира в тях. Заявките
 *    на Next за преход между страници (заглавие RSC) и адресите с параметри (филтри) отиват при Next.
    Същото важи за `robots.txt`: записан е при сборката като `/_html/robots.txt`.
 * 3. Слага `X-Robots-Tag: noindex, nofollow` на всеки отговор, докато сайтът е пробен (`M2_NOINDEX=1`).
 *
 * Тук няма тайни и нищо не се пише в журнала.
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore файлът се създава при сборката (opennextjs-cloudflare build)
import handler from "../.open-next/worker.js";
import { snapshotFile, snapshotKey } from "../lib/routing/snapshots";

interface Env {
  ASSETS: { fetch(request: Request | string): Promise<Response> };
  M2_NOINDEX?: string;
}

const next = handler as { fetch(request: Request, env: Env, ctx: unknown): Promise<Response> };

const HIDDEN = /^\/(?:_data|_html)(?:\/|$)/;
/** заглавията, по които един и същ адрес дава страница или данни за преход */
const VARY = "RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch, Accept-Encoding";

function finish(response: Response, env: Env, page = false): Response {
  if (env.M2_NOINDEX !== "1" && !page) return response;
  const headers = new Headers(response.headers);
  if (env.M2_NOINDEX === "1") headers.set("X-Robots-Tag", "noindex, nofollow");
  if (page) {
    headers.set("Vary", VARY);
    headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** Пътят на готовата страница сред статичните файлове или null, когато заявката е за Next */
export function staticPagePath(request: Request, url: URL): string | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  // преход между страници, предварително зареждане и действия: отговорът не е HTML
  if (request.headers.has("rsc") || request.headers.has("next-action") || url.searchParams.has("_rsc")) return null;
  // с параметри: само продукт с избран цвят има готова страница; филтрите и търсенето са за Next
  const key = snapshotKey(url.pathname, url.searchParams);
  return key ? snapshotFile(key) : null;
}

const worker = {
  async fetch(request: Request, env: Env, ctx: unknown): Promise<Response> {
    const url = new URL(request.url);
    if (HIDDEN.test(url.pathname)) return finish(new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } }), env);

    if (url.pathname === "/robots.txt" && (request.method === "GET" || request.method === "HEAD")) {
      const found = await env.ASSETS.fetch(new Request(new URL("/_html/robots.txt", url.origin), { method: request.method }));
      if (found.status === 200) return finish(found, env);
    }

    const page = staticPagePath(request, url);
    if (page) {
      const headers = new Headers();
      for (const name of ["if-none-match", "if-modified-since", "accept-encoding"]) {
        const value = request.headers.get(name);
        if (value) headers.set(name, value);
      }
      const found = await env.ASSETS.fetch(new Request(new URL(page, url.origin), { method: request.method, headers }));
      if (found.status === 200 || found.status === 304) return finish(found, env, true);
    }
    return finish(await next.fetch(request, env, ctx), env);
  },
};

export default worker;
