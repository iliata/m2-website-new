import { studioMaterials } from "@/lib/visualizer/studio-catalog";

export async function GET(request: Request) {
  const material = new URL(request.url).searchParams.get("material") ?? "";
  const selected = /^item-\d{1,12}$/u.test(material) ? material : undefined;
  return Response.json(await studioMaterials(selected), {
    headers: { "Cache-Control": selected ? "private, max-age=60" : "public, max-age=180, stale-while-revalidate=300" },
  });
}
