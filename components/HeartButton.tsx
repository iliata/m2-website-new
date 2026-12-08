"use client";
/**
 * Сърце: добавя продукта в „Моят проект“ и пита в коя стая е (етап Б1 на плана за доверието). Същото прозорче
 * мести продукта в друга стая и го маха. На картите е кръгче върху снимката, на страницата на продукта е бутон с
 * надпис, във визуализатора и в помощника е текстова връзка.
 *
 * Достъпност: прозорчето е <dialog> (Esc го затваря, фокусът се връща на бутона), стаите са бутони, а резултатът
 * се съобщава в поле role="status", което екранният четец прочита.
 */
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { HeartIcon } from "@/components/icons";
import { myRoomText as t } from "@/content/my-room";
import { rooms, type RoomId } from "@/content/rooms";
import { mainNav } from "@/content/navigation";
import { myRoom, useMyRoom, type SavedProduct } from "@/lib/my-room";
import { roomLabel } from "@/lib/project/state";

export function HeartButton({ product, variant = "float" }: { product: SavedProduct; variant?: "float" | "button" | "link" }) {
  const { products } = useMyRoom();
  const current = products.find((p) => p.variantId === product.variantId);
  const [open, setOpen] = useState(false);
  const [said, setSaid] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const fullName = [product.name, product.colorName].filter(Boolean).join(", ");
  const roomName = current ? (current.room ? roomLabel(current.room) : t.picker.noRoom) : "";

  useEffect(() => {
    const el = dialog.current;
    if (open && el && !el.open) el.showModal();
  }, [open]);

  const close = () => dialog.current?.close();
  const choose = (room: RoomId | undefined) => {
    const change = myRoom.put(product, room);
    const label = room ? roomLabel(room) : t.picker.noRoom;
    if (change === "added") setSaid(t.said.added(fullName, label));
    else if (change === "moved") setSaid(t.said.moved(fullName, label));
    else if (change === "full" || change === "failed") setSaid(t.said.full);
    close();
  };
  const remove = () => {
    myRoom.removeProduct(product.variantId);
    setSaid(t.said.removed(fullName));
    close();
  };

  const state = current ? t.heart.in(roomName) : t.heart.add;
  const icon = <HeartIcon className={`size-icon flex-none ${current ? "fill-current text-wine" : ""}`} />;
  const common = { type: "button" as const, "aria-haspopup": "dialog" as const, "data-project-add": product.variantId, "data-saved": current ? "" : undefined, onClick: () => setOpen(true) };

  return (
    <>
      {variant === "button" ? (
        <button {...common} className="btn btn-o w-full">
          {icon} {state}
        </button>
      ) : variant === "link" ? (
        <button {...common} className="pj-link" aria-label={`${state}: ${fullName}`}>
          {state}
        </button>
      ) : (
        <button {...common} className="heart" aria-label={`${state}: ${fullName}`} title={state}>
          {icon}
        </button>
      )}
      <span role="status" className="sr-only" data-project-said>
        {said}
      </span>
      {open && (
        <dialog
          ref={dialog}
          className="pj-dialog"
          aria-labelledby={titleId}
          data-project-picker
          onClose={() => setOpen(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <div className="pj-dialog-box">
            <h2 id={titleId} className="pj-dialog-title">
              {t.picker.title}
            </h2>
            <p className="pj-dialog-name">{fullName}</p>
            <p className="pj-dialog-hint">{t.picker.hint}</p>
            <ul className="pj-rooms">
              {[...rooms.map((room) => ({ id: room.id as RoomId | undefined, label: room.label })), { id: undefined, label: t.picker.noRoom }].map((room) => {
                const on = !!current && current.room === room.id;
                return (
                  <li key={room.id ?? "none"}>
                    <button type="button" className="pj-room" aria-pressed={on} data-room={room.id ?? "none"} onClick={() => choose(room.id)}>
                      {room.label}
                      {on && <span className="sr-only">, {t.picker.current}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className="pj-dialog-actions">
              {current && (
                <button type="button" className="pj-link" data-project-remove onClick={remove}>
                  {t.heart.remove}
                </button>
              )}
              {current && (
                <Link href={mainNav.myRoom.href} className="pj-link" prefetch={false}>
                  {t.picker.open}
                </Link>
              )}
              <button type="button" className="btn btn-o" onClick={close}>
                {t.picker.close}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}

/** Сърцето в горната лента с броя на нещата в проекта */
export function MyRoomCount() {
  const { products, pictures } = useMyRoom();
  const n = products.length + pictures.length;
  if (!n) return null;
  return <span className="count-dot">{n > 99 ? "99+" : n}</span>;
}
