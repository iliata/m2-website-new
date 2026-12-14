import { CollectionPage, collectionMetadata } from "@/components/catalog/collection-route";

type Props = { params: Promise<{ section: string; category: string; collection: string }> };
const pathOf = (p: Awaited<Props["params"]>) => `/${p.section}/${p.category}/kolektsiya/${p.collection}`;

export const generateMetadata = async ({ params }: Props) => collectionMetadata(pathOf(await params));

/** Колекция в категория от първо ниво (плочките; DECISIONS.md № 139) */
export default async function Page({ params }: Props) {
  return <CollectionPage path={pathOf(await params)} />;
}
