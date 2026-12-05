import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { InteriorPage } from "@/components/retail/InteriorPage";
import { ArrowIcon } from "@/components/icons";
import { posts } from "@/lib/retail-content";

export const metadata: Metadata = {
  title: "Блог за ремонта | М2 Флорингс",
  description: "Практични идеи за избор на настилки, плочки, облицовки и врати.",
  alternates: { canonical: "/blog" },
};

export default function BlogPage() {
  return <InteriorPage title="Идеи за ремонта" eyebrow="Блог">
    <div className="m2-story-grid">
      {posts.map((post) => <Link className="m2-story" key={post.slug} href={`/blog/${post.slug}`}>
        {post.image && <span className="m2-story-image"><Image fill src={post.image} alt="" sizes="(max-width: 700px) 95vw, 33vw" /></span>}
        <strong>{post.title}</strong><ArrowIcon />
      </Link>)}
    </div>
  </InteriorPage>;
}
