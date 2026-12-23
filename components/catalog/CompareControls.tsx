"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import type { DiscoveryKind } from "@/lib/catalog/discovery";

interface CompareItem {
  id: string;
  kind: DiscoveryKind;
}

const key = "m2-comparison";
const empty: CompareItem[] = [];
let lastJSON: string | null = null;
let lastValue = empty;
const snapshot = () => {
  try {
    const current = localStorage.getItem(key);
    if (current !== lastJSON) {
      const parsed = JSON.parse(current ?? "[]") as unknown;
      lastValue = Array.isArray(parsed) ? parsed.filter((item): item is CompareItem => !!item && typeof item.id === "string" && typeof item.kind === "string").slice(0, 3) : empty;
      lastJSON = current;
    }
  } catch {
    return empty;
  }
  return lastValue;
};

function subscribe(callback: () => void) {
  window.addEventListener(key, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(key, callback);
    window.removeEventListener("storage", callback);
  };
}

function save(items: CompareItem[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
    window.dispatchEvent(new Event(key));
    return true;
  } catch {
    return false;
  }
}

export function CompareButton({ id, kind, name }: CompareItem & { name: string }) {
  const selected = useSyncExternalStore(subscribe, snapshot, () => empty);
  const [message, setMessage] = useState("");
  const active = selected.some((item) => item.id === id);
  const [replace, setReplace] = useState(false);

  function choose() {
    const now = snapshot();
    if (active) {
      setMessage(save(now.filter((item) => item.id !== id)) ? "" : "Браузърът не запази промяната.");
      return;
    }
    if (now.length && now[0].kind !== kind) {
      setMessage("В списъка има друг вид продукти.");
      setReplace(true);
      return;
    }
    if (now.length >= 3) {
      setMessage("Избрани са 3 продукта. Премахнете един, за да добавите друг.");
      return;
    }
    setMessage(save([...now, { id, kind }]) ? "" : "Браузърът не запази избора.");
    setReplace(false);
  }

  return <div className="discovery-compare-control">
    <button className="discovery-compare-button" type="button" onClick={choose} aria-pressed={active} aria-label={`Сравни ${name}`}>
      <span aria-hidden="true">{active ? "✓" : "+"}</span>{active ? "В сравнение" : "Сравни"}
    </button>
    {message && <p className="discovery-compare-message" role="status">{message}</p>}
    {replace && <button className="discovery-replace-button" type="button" onClick={() => {
      if (save([{ id, kind }])) { setReplace(false); setMessage(""); }
      else setMessage("Браузърът не запази избора.");
    }}>Започнете ново сравнение</button>}
  </div>;
}

export function RemoveCompareItem({ id, name, href }: { id: string; name: string; href: string }) {
  return <Link prefetch={false} className="discovery-remove" href={href} aria-label={`Премахнете ${name} от сравнението`} onClick={() => {
    const current = snapshot();
    if (current.some((item) => item.id === id)) save(current.filter((item) => item.id !== id));
  }}>Премахнете</Link>;
}

export function CompareTray({ returnTo }: { returnTo?: string } = {}) {
  const selected = useSyncExternalStore(subscribe, snapshot, () => empty);
  if (!selected.length) return null;
  const params = new URLSearchParams({ artikuli: selected.map(({ id }) => id).join(",") });
  if (returnTo) params.set("obratno", returnTo);
  const href = `/sravnenie?${params}`;
  return <aside className="discovery-tray" data-bar-hide aria-label="Избрани за сравнение">
    <p role="status">{selected.length} от 3 избрани<span className="discovery-tray-hint">{selected.length === 1 ? " · Добавете още един" : ""}</span></p>
    <div><button type="button" onClick={() => save([])}>Изчистете</button>
    {selected.length > 1 && <Link prefetch={false} href={href}>Сравнете продуктите <span aria-hidden="true">→</span></Link>}</div>
  </aside>;
}
