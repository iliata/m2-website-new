"use client";

/**
 * Изборът на стая в „Помещения“ (полиране, шести кръг): раздели със снимка и име, а под тях избраната стая:
 * голяма снимка, какво ѝ подхожда (групите с по няколко истински продукта) и следващите стъпки.
 * Без JavaScript разделите са обикновени връзки (?staya=…) и страницата идва готова от сървъра.
 */
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowIcon } from "@/components/icons";
import { roomPageText, roomsIndex } from "@/content/room-pages";
import { actions } from "@/content/site";
import type { PickerRoom } from "@/lib/rooms/picker";

/** Снимките от каталога минават през оптимизатора само от познатите адреси; непознат адрес се показва направо. */
const OPTIMIZED = /^(\/(?!\/)|https:\/\/m2-bg\.com\/img\/)/;

function Thumb({ src }: { src: string }) {
  if (OPTIMIZED.test(src)) return <Image src={src} alt="" fill sizes="96px" quality={60} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" decoding="async" />;
}

export function RoomPicker({ rooms, initial }: { rooms: PickerRoom[]; initial: string }) {
  const [current, setCurrent] = useState(initial);
  // движението при смяна се включва едва след първия избор, за да не бави първата снимка при зареждане
  const [swapped, setSwapped] = useState(false);
  const room = rooms.find((r) => r.id === current) ?? rooms[0];
  if (!room) return null;

  const pick = (e: React.MouseEvent, id: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    setCurrent(id);
    setSwapped(true);
    window.history.replaceState(null, "", `/pomeshtenia?staya=${id}`);
  };

  return (
    <div className="rp">
      <nav className="rp-tabs" aria-label={roomsIndex.pickLabel}>
        {rooms.map((r) => (
          <a key={r.id} href={`/pomeshtenia?staya=${r.id}`} className="rp-tab" aria-current={r.id === room.id ? "true" : undefined} onClick={(e) => pick(e, r.id)}>
            <span className="rp-tab-photo">{r.photo && <Image src={r.photo.tall} alt="" fill sizes="64px" quality={60} />}</span>
            <span className="rp-tab-name">{r.label}</span>
          </a>
        ))}
      </nav>

      <div className={`rp-stage${swapped ? " rp-swap" : ""}`} key={room.id}>
        <Link prefetch={false} href={room.href} className="rp-photo" aria-label={roomsIndex.open(room.the)}>
          {room.photo && <Image src={room.photo.wide} alt={room.photo.alt} fill priority sizes="(max-width: 900px) 100vw, 56vw" quality={65} />}
          <span className="rp-photo-name">{room.label}</span>
        </Link>

        <div className="rp-side">
          <h2 className="rp-title">{roomsIndex.fits(room.the)}</h2>
          {room.groups.length > 0 ? (
            <ul className="rp-groups">
              {room.groups.map((g, gi) => (
                <li key={g.id} className="rp-group" style={{ "--i": gi } as React.CSSProperties}>
                  <Link prefetch={false} href={g.href} className="rp-group-head">
                    <span className="rp-group-name">{g.title}</span>
                    <span className="rp-group-count">{roomsIndex.products(g.total)}</span>
                  </Link>
                  <ul className="rp-thumbs">
                    {g.items.map((it) => (
                      <li key={it.id}>
                        <Link prefetch={false} href={it.href} className="rp-thumb" title={`${it.name} · ${it.price}`} aria-label={`${it.name}, ${it.price}`}>
                          {it.image && <Thumb src={it.image} />}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rp-empty">{roomPageText.empty}</p>
          )}
          <div className="rp-actions">
            <Link prefetch={false} href={room.href} className="fx-btn fx-btn-wine">{roomsIndex.open(room.the)} <ArrowIcon /></Link>
            {room.tryLink && <Link prefetch={false} href={room.tryLink.href} className="fx-btn hc-btn-line">{room.tryLink.label}</Link>}
            <Link prefetch={false} href={actions.inquiry.href} className="fx-link">{roomPageText.offer} <ArrowIcon /></Link>
          </div>
        </div>
      </div>
    </div>
  );
}
