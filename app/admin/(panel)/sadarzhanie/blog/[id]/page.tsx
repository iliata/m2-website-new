import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { Denied } from "@/components/admin/Denied";
import { PostEditor, type PostForm } from "@/components/admin/content/Editors";
import { RecordFrame } from "@/components/admin/content/RecordFrame";
import { contentAdminText as t } from "@/content/admin-content";
import { draftPermission, publishPermission } from "@/lib/admin/content/rights";
import { working } from "@/lib/admin/content/view";
import { requirePage } from "@/lib/admin/guard";
import { can } from "@/lib/admin/permissions";
import { isLive } from "@/lib/content";
import { sofiaLocal } from "@/lib/content/hours";
import { keys, type PostDoc } from "@/lib/content/types";
import { sofiaDay } from "@/lib/admin/dates";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: t.blog.editor };

/** Редакторът на статия. „nova“ дава нов номер и празна статия (записва се при първото „Запази“). */
export default async function PostEditorPage({ params }: Props) {
  const { id } = await params;
  const { user, store, denied } = await requirePage("content.read", `content.post ${id}`);
  if (denied) return <Denied />;
  if (id === "nova") {
    if (!can(user.role, "content.edit")) return <Denied />;
    redirect(`/admin/sadarzhanie/blog/n-${randomUUID().slice(0, 8)}`);
  }
  if (!/^[a-z0-9-]{1,40}$/i.test(id)) notFound();
  const key = keys.post(id);
  const w = await working<PostDoc | null>(store, key);
  const today = sofiaDay(new Date());
  const doc: PostDoc = w.doc ?? { id, slug: "", title: "", excerpt: "", body: "", image: null, imageAlt: "", date: today, publishAt: new Date().toISOString(), seoTitle: "", seoDescription: "", order: 0, archived: false };
  const local = sofiaLocal(doc.publishAt);
  const initial: PostForm = { ...doc, publishDate: local.date, publishTime: local.time };
  const canEdit = can(user.role, draftPermission("post"));
  const canPublish = can(user.role, publishPermission("post"));
  const live = w.live && !w.live.archived && isLive(w.live) ? `/blog/${w.live.slug}` : undefined;
  return (
    <RecordFrame store={store} recordKey={key} w={w} title={doc.title || t.blog.newPost} back={{ href: "/admin/sadarzhanie/blog", label: t.blog.title }} onSite={live} canEdit={canEdit} canPublish={canPublish} preview={w.record || w.live ? { src: `/admin/pregled-sadarzhanie?kluch=${encodeURIComponent(key)}`, what: doc.title } : undefined}>
      <PostEditor recordKey={key} version={w.version} initial={initial} canEdit={canEdit} canPublish={canPublish} />
    </RecordFrame>
  );
}
