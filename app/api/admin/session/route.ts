/**
 * Кой съм в панела (етап П1, docs/plans/admin-production-plan.md § 5). Отговаря само ако входът е настроен:
 * 404 без доставчик, 403 за пропуск без служител (непознат, спрян, служебен токен, грешен пропуск), иначе ролята.
 * Не ползва хранилището на панела, затова работи и преди етап П2.
 */
import { getAuthProvider } from "@/lib/admin/auth";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "no-store" };

export async function GET(): Promise<Response> {
  const auth = getAuthProvider();
  if (!auth) return new Response("Not Found", { status: 404, headers: noStore });
  const user = await auth.currentUser();
  if (!user) return new Response("Forbidden", { status: 403, headers: noStore });
  return Response.json({ auth: auth.kind, role: user.role, name: user.name }, { headers: noStore });
}
