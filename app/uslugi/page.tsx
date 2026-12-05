import { EditorialPage, editorialMetadata } from "@/components/retail/EditorialPage";

export const metadata = editorialMetadata("uslugi", "/uslugi");

export default function Page() {
  return <EditorialPage slug="uslugi" />;
}
