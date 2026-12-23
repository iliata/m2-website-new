"use client";
/**
 * Къщата с помещенията (Фаза 5, DECISIONS grill-me Фаза 5 №2–8, 14, 15).
 * Рамката е същата като в макета: снимката на къщата с точките. Когато секцията наближи екрана и устройството
 * може, върху снимката се появява 3D къщата (същият ъгъл): върти се леко, стая се избира с натискане, камерата
 * влиза в нея, подът се сменя с истински подове от визуализатора и картинката се пази в „Моята стая“.
 * Без WebGL, на слабо устройство, с пестене на данни или при грешка остава снимката с точките.
 *
 * mode: "section" — в секцията на началната (размерът идва от снимката); "full" — /pomeshtenia (на цял екран).
 * initialRoom + zoomed — от /pomeshtenia?staya=<стая> („Вижте в 3D“).
 */
import Image from "next/image";
import Link from "next/link";
import { Component, lazy, type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ArrowIcon, CheckIcon } from "@/components/icons";
import { roomsBlock } from "@/content/home";
import { house3dText as t } from "@/content/house3d";
import { mainNav } from "@/content/navigation";
import { placeholderImages } from "@/content/placeholder-images";
import { defaultRoom, roomProductsHref, rooms, type RoomId } from "@/content/rooms";
import { houseFloors } from "@/lib/house3d/floors";
import { FLOOR_CHANGE, LIGHT_SCENE_BELOW } from "@/lib/house3d/scene";
import { canShow3d, prefersReducedMotion } from "@/lib/house3d/support";
import type { HouseFloor } from "@/lib/house3d/types";
import { myRoom } from "@/lib/my-room";
import type { HouseApi } from "./HouseCanvas";

const HouseCanvas = lazy(() => import("./HouseCanvas"));
const BATCH = 14;

/** снимка → зареждане на 3D → 3D; failed = остава снимката */
type Stage = "photo" | "loading" | "3d" | "failed";

class Guard extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function HouseBlock({ mode, initialRoom, zoomed: startZoomed = false }: { mode: "section" | "full"; initialRoom?: RoomId; zoomed?: boolean }) {
  const [selected, setSelected] = useState<RoomId>(initialRoom ?? defaultRoom);
  const [zoomed, setZoomed] = useState(startZoomed && !!initialRoom);
  const [stage, setStage] = useState<Stage>("photo");
  const [setup, setSetup] = useState({ light: false, reducedMotion: false, background: "" });
  const [floors, setFloors] = useState<{ status: "loading" | "ready" | "error"; list: HouseFloor[] }>({ status: "loading", list: [] });
  const [chosen, setChosen] = useState<Partial<Record<RoomId, HouseFloor>>>({});
  const [limit, setLimit] = useState(BATCH);
  const [saved, setSaved] = useState<{ key: string; v: "ok" | "full" } | null>(null);
  const frame = useRef<HTMLDivElement>(null);
  const pins = useRef<Partial<Record<RoomId, HTMLElement | null>>>({});
  const api = useRef<HouseApi | null>(null);

  const room = rooms.find((r) => r.id === selected) ?? rooms[0];
  const house = placeholderImages.dollhouse;
  const live = stage === "3d";
  const inRoom = live && zoomed;
  const floor = chosen[selected];
  const savedKey = `${selected}|${floor?.id ?? ""}`;

  const activate = useCallback(() => {
    const el = frame.current;
    if (!el) return;
    if (!canShow3d()) { setStage("failed"); return; }
    setSetup({
      light: window.innerWidth < LIGHT_SCENE_BELOW,
      reducedMotion: prefersReducedMotion(),
      background: getComputedStyle(el).backgroundColor,
    });
    setStage("loading");
  }, []);
  useEffect(() => {
    if (!startZoomed) return;
    const request = requestAnimationFrame(activate);
    return () => cancelAnimationFrame(request);
  }, [startZoomed, activate]);

  const fetchFloors = useCallback(() => {
    houseFloors().then(
      (list) => setFloors({ status: "ready", list }),
      () => setFloors({ status: "error", list: [] }),
    );
  }, []);

  // подовете идват при първото влизане в стая
  const asked = useRef(false);
  useEffect(() => {
    if (!inRoom || asked.current) return;
    asked.current = true;
    fetchFloors();
  }, [inRoom, fetchFloors]);

  function retryFloors() {
    setFloors({ status: "loading", list: [] });
    fetchFloors();
  }

  const onReady = useCallback(() => setStage((s) => (s === "loading" ? "3d" : s)), []);
  const onFail = useCallback(() => setStage("failed"), []);

  function pick(id: RoomId) {
    setSelected(id);
    if (live) setZoomed(true);
  }

  function save() {
    if (!floor) return;
    const src = api.current?.snapshot();
    if (!src) return;
    const ok = myRoom.addPicture({ src, floor: [floor.name, floor.colorName].filter(Boolean).join(", "), floorHref: floor.href, room: t.pictureRoom(room.label) });
    setSaved({ key: savedKey, v: ok ? "ok" : "full" });
  }

  const savedNow = saved?.key === savedKey ? saved.v : null;
  const full = mode === "full";

  return (
    <>
      <div
        ref={frame}
        role="group"
        aria-label={live ? t.sceneLabel : house.alt}
        className={`relative overflow-hidden rounded-hero bg-house-bg ${full ? "h-(--m2-house-full-h)" : ""}`}
      >
        {full ? (
          <Image src={house.src} alt={live ? "" : house.alt} fill sizes="100vw" className="object-contain" />
        ) : (
          <Image src={house.src} alt={live ? "" : house.alt} width={house.width} height={house.height} sizes="(min-width: 1352px) 1264px, 100vw" className="block h-auto w-full" />
        )}

        {(stage === "loading" || stage === "3d") && (
          <div aria-hidden="true" className={`absolute inset-0 transition-opacity duration-(--m2-house-fade) ${live ? "opacity-100" : "pointer-events-none opacity-0"}`}>
            <Guard onError={onFail}>
              <Suspense fallback={null}>
                <HouseCanvas
                  room={selected}
                  zoomed={zoomed}
                  floors={chosen}
                  light={setup.light}
                  reducedMotion={setup.reducedMotion}
                  background={setup.background}
                  pins={pins}
                  api={api}
                  onPick={pick}
                  onReady={onReady}
                  onFail={onFail}
                />
              </Suspense>
            </Guard>
          </div>
        )}

        {/* Точките: върху снимката стоят на местата от макета; върху 3D къщата ги мести сцената. Те са и списъкът на помещенията за клавиатура и екранен четец. */}
        <ul aria-label={t.roomsLabel} className={`pointer-events-none absolute inset-0 ${inRoom ? "hidden" : ""} ${full && !live ? "hidden" : ""}`}>
          {rooms.map((r) => {
            const on = r.id === selected;
            return (
              <li key={r.id} className="contents">
                <button
                  ref={(el) => {
                    pins.current[r.id] = el;
                  }}
                  type="button"
                  aria-pressed={on}
                  aria-label={r.label}
                  onClick={() => pick(r.id)}
                  style={{ left: r.pin.x, top: r.pin.y }}
                  className={`pin pointer-events-auto absolute inline-flex min-h-control min-w-control -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-2 rounded-pill border-0 pl-3 pr-3.5 text-small font-medium transition-colors duration-(--m2-fast) max-sm:px-0 ${
                    on ? "sm:bg-wine sm:text-on-dark" : "sm:bg-surface sm:text-fg sm:hover:bg-wine-soft"
                  }`}
                >
                  <span aria-hidden="true" className={`pin-dot ${on ? "bg-on-dark" : "bg-wine"}`} />
                  <span aria-hidden="true" className="max-sm:hidden">
                    {r.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {inRoom && (
          <button type="button" className="btn btn-w absolute left-4 top-4 max-sm:left-3 max-sm:top-3" onClick={() => setZoomed(false)}>
            <span aria-hidden="true" className="rotate-180">
              <ArrowIcon />
            </span>
            {t.back}
          </button>
        )}
        {live && (
          <p className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-pill bg-glass px-4 py-2 text-small text-fg-secondary max-sm:hidden">
            {inRoom ? t.hintZoomed : t.hint}
          </p>
        )}
        {stage === "photo" && <button type="button" className="btn btn-p absolute left-4 bottom-4" onClick={activate}>Отворете 3D къщата</button>}
        {stage === "loading" && <p className="sr-only" role="status">{t.loading}</p>}
      </div>

      {full && !live && (
        <ul aria-label={t.roomsLabel} className="chip-row mt-5 gap-2">
          {rooms.map((r) => (
            <li key={r.id}>
              <button type="button" className="chip" aria-pressed={r.id === selected} onClick={() => pick(r.id)}>
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      )}

      {inRoom && (
        <section aria-labelledby="house-floor" className="mt-5 rounded-card bg-surface px-7 py-6 max-sm:px-5">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div>
              <h3 id="house-floor" className="lbl">
                {t.floor.title}
              </h3>
              <p className="text-fg-secondary">{FLOOR_CHANGE[selected] ? t.floor.lead : t.floor.later}</p>
            </div>
            {floor && (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div>
                  <p className="font-medium">{[floor.name, floor.colorName].filter(Boolean).join(", ")}</p>
                  <p className="text-small text-fg-secondary">{floor.price ?? t.floor.noPrice}</p>
                </div>
                <Link prefetch={false} href={floor.href} className="btn btn-o">
                  {t.floor.toProduct} <ArrowIcon />
                </Link>
                <button type="button" className="btn btn-p" onClick={save}>
                  {t.save}
                </button>
              </div>
            )}
          </div>

          {FLOOR_CHANGE[selected] && (
            <>
              {floors.status === "loading" && <p className="mt-5 text-fg-secondary" role="status">{t.floor.loading}</p>}
              {floors.status === "error" && (
                <p className="mt-5 flex flex-wrap items-center gap-4 text-fg-secondary" role="status">
                  {t.floor.error}
                  <button type="button" className="btn btn-o" onClick={retryFloors}>
                    {t.floor.retry}
                  </button>
                </p>
              )}
              {floors.status === "ready" && (
                <ul className="mt-5 flex flex-wrap gap-3">
                  <li>
                    <button
                      type="button"
                      className="chip h-(--m2-house-floor-thumb)"
                      aria-pressed={!floor}
                      onClick={() => setChosen((c) => ({ ...c, [selected]: undefined }))}
                    >
                      {t.floor.original}
                    </button>
                  </li>
                  {floors.list.slice(0, limit).map((f) => {
                    const name = [f.name, f.colorName].filter(Boolean).join(", ");
                    return (
                      <li key={f.id}>
                        <button
                          type="button"
                          title={name}
                          aria-label={t.floor.pick(name)}
                          aria-pressed={floor?.id === f.id}
                          onClick={() => setChosen((c) => ({ ...c, [selected]: f }))}
                          className="relative block size-(--m2-house-floor-thumb) overflow-hidden rounded-thumb bg-bg outline-2 outline-offset-2 outline-transparent aria-pressed:outline-fg"
                        >
                          {f.image && <Image src={f.image} alt="" fill sizes="80px" className="object-cover" />}
                        </button>
                      </li>
                    );
                  })}
                  {floors.list.length > limit && (
                    <li>
                      <button type="button" className="chip h-(--m2-house-floor-thumb)" onClick={() => setLimit((n) => n + BATCH)}>
                        {t.floor.more}
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </>
          )}

          <p aria-live="polite" className="mt-4 text-small text-fg-secondary empty:hidden">
            {savedNow === "ok" && (
              <>
                {t.saved}{" "}
                <Link prefetch={false} href={mainNav.myRoom.href} className="underline">
                  {t.savedLink}
                </Link>
              </>
            )}
            {savedNow === "full" && t.full}
          </p>
        </section>
      )}
      <div aria-live="polite" className="mt-5 flex flex-wrap items-center justify-between gap-x-10 gap-y-5 rounded-card bg-surface px-7 py-6 max-sm:px-5">
        <div>
          <p className="lbl">{roomsBlock.selected}</p>
          <p className="text-panel">{room.label}</p>
        </div>
        <ul className="flex flex-wrap gap-2">
          {room.suits.map((s) => (
            <li key={s} className="inline-flex min-h-10 items-center gap-2 rounded-pill bg-bg px-4 text-chip">
              <span className="text-wine">
                <CheckIcon />
              </span>
              {s}
            </li>
          ))}
        </ul>
        <Link prefetch={false} href={roomProductsHref(room.id)} className="btn btn-o max-sm:w-full">
          {roomsBlock.cta} <ArrowIcon />
        </Link>
      </div>

    </>
  );
}
