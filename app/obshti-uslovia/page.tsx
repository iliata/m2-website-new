import { DocPage, docMetadata } from "@/components/pages/DocPage";
import "@/styles/front.css";
import "@/styles/pages.css";

export const metadata = docMetadata("obshti-uslovia", "/obshti-uslovia");

export default function Page() {
  return <DocPage slug="obshti-uslovia" />;
}
