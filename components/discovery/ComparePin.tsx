"use client";

/**
 * Тънката лента с продуктите от сравнението: появява се горе, щом редът със снимките излезе от екрана,
 * и остава, докато таблицата е видима. Колоните ѝ следват колоните на таблицата (и плъзгането настрани на телефон).
 * Само за окото: таблицата има свой заглавен ред, затова лентата е скрита от екранните четци.
 */
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export interface PinItem { id: string; name: string; image?: string }

export function ComparePin({ target, label, items, contain }: { target: string; label: string; items: PinItem[]; contain?: boolean }) {
  const bar = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const region = document.getElementById(target);
    const head = region?.querySelector("thead");
    if (!region || !head || !bar.current || !view.current || !track.current) return;
    const el = bar.current;
    const box = view.current;
    const row = track.current;
    let frame = 0;
    const update = () => {
      frame = 0;
      const header = document.querySelector<HTMLElement>(".hx:not([data-hidden])");
      const top = header ? header.getBoundingClientRect().bottom : 0;
      const area = region.getBoundingClientRect();
      setShown(head.getBoundingClientRect().bottom < top && area.bottom > top + el.offsetHeight + 48);
      // Колоните на лентата: същите ширини и същото отместване като таблицата.
      const cells = [...head.querySelectorAll("th")].map((th) => `${th.getBoundingClientRect().width}px`);
      el.style.setProperty("--dv-pin-left", `${area.left + region.clientLeft}px`);
      el.style.setProperty("--dv-pin-width", `${region.clientWidth}px`);
      row.style.setProperty("--dv-pin-cols", cells.join(" "));
      box.scrollLeft = region.scrollLeft;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    region.addEventListener("scroll", schedule, { passive: true });
    const header = document.querySelector(".hx");
    const watch = header ? new MutationObserver(schedule) : undefined;
    if (header) watch?.observe(header, { attributes: true, attributeFilter: ["data-hidden"] });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      region.removeEventListener("scroll", schedule);
      watch?.disconnect();
    };
  }, [target]);

  return (
    <div ref={bar} className="dv-pin" data-shown={shown ? "" : undefined} data-contain={contain ? "" : undefined} aria-hidden="true" inert>
      <div ref={view} className="dv-pin-view">
        <div ref={track} className="dv-pin-row">
          <span className="dv-pin-label">{label}</span>
          {items.map((item) => (
            <span key={item.id} className="dv-pin-item">
              <span className="dv-pin-thumb">{item.image && <Image fill src={item.image} alt="" sizes="48px" />}</span>
              <span className="dv-pin-name">{item.name}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
