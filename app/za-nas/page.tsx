import { EditorialPage, editorialMetadata } from "@/components/retail/EditorialPage";

export const metadata = editorialMetadata("za-nas", "/za-nas");

export default function Page() {
  return <EditorialPage slug="za-nas" />;
}
