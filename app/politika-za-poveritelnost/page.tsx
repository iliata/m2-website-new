import { DocPage, docMetadata } from "@/components/pages/DocPage";
import "@/styles/front.css";
import "@/styles/pages.css";

export const metadata = docMetadata("politika-za-poveritelnost", "/politika-za-poveritelnost");

export default function Page() {
  return <DocPage slug="politika-za-poveritelnost" />;
}
