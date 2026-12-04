"use client";
/**
 * Визуализаторът (Фаза 4): примерна стая или своя снимка + избраният под.
 * Решения 2, 3, 5, 7: три примерни стаи; своя снимка (подът се намира в браузъра, 4 точки, четка с отмяна);
 * посоката се върти на 90°; „преди / след“, сваляне, запазване в „Моята стая“.
 * Снимката на посетителя не излиза от устройството (решение 10).
 */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { HeartButton } from "@/components/HeartButton";
import { ArrowIcon, CheckIcon, UploadIcon } from "@/components/icons";
import { catalogText } from "@/content/catalog";
import { myRoomText } from "@/content/my-room";
import { mainNav } from "@/content/navigation";
import { visualizerText as t } from "@/content/visualizer";
import { myRoom } from "@/lib/my-room";
import { homography, invert, type Mat3, type Pt } from "@/lib/visualizer/homography";
import { MASK_OFF, MASK_ON, MAX_SIDE, autoFloorMask, defaultPoints, lightDivisor, lightMap, maskCoverage, maskHint, rectMm } from "@/lib/visualizer/own-photo";
import { FloorRenderer } from "@/lib/visualizer/renderer";
import type { SampleRoom } from "@/lib/visualizer/types";
import { FloorPicker } from "./FloorPicker";
import type { VizFloor } from "./types";

const OWN = "own";
const UNDO_MAX = 20;

const load = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(src));
    img.src = src;
  });

interface Own {
  photo: HTMLCanvasElement;
  size: [number, number];
  mask: HTMLCanvasElement;
  light: HTMLCanvasElement;
  albedo: number;
  /** каква част от снимката е под — за подсказката (преглед В7) */
  coverage: number;
  /** брои се смените на снимката/маската, за да се качат наново в WebGL */
  version: number;
}

type Tool = "view" | "points" | "add" | "remove";

function canvasOf(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Маската и светлината от снимката и точките */
function detect(photo: HTMLCanvasElement, points: Pt[], pxToMm: Mat3, mask: HTMLCanvasElement) {
  const ctx = photo.getContext("2d", { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, photo.width, photo.height);
  const m = autoFloorMask(img, points, pxToMm);
  const md = new ImageData(photo.width, photo.height);
  for (let i = 0; i < m.length; i++) {
    md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = m[i];
    md.data[i * 4 + 3] = 255;
  }
  mask.getContext("2d", { willReadFrequently: true })!.putImageData(md, 0, 0);
  return relight(photo, mask);
}

/** Светлината по пода според текущата маска */
function relight(photo: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const img = photo.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, photo.width, photo.height);
  const md = mask.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, mask.width, mask.height).data;
  const m = new Uint8ClampedArray(mask.width * mask.height);
  for (let i = 0; i < m.length; i++) m[i] = md[i * 4];
  const { data, albedo } = lightMap(img, m);
  const coverage = maskCoverage(m);
  const small = canvasOf(data.width, data.height);
  small.getContext("2d")!.putImageData(new ImageData(data.data, data.width, data.height), 0, 0);
  // плавно увеличаване до размера на снимката (браузърът го размазва)
  const light = canvasOf(photo.width, photo.height);
  const lc = light.getContext("2d")!;
  lc.imageSmoothingEnabled = true;
  lc.imageSmoothingQuality = "high";
  lc.drawImage(small, 0, 0, photo.width, photo.height);
  return { light, albedo, coverage };
}

export function Visualizer({
  rooms,
  floors,
  initial,
  kindLabels,
  toneLabels,
}: {
  rooms: SampleRoom[];
  floors: VizFloor[];
  initial: { room?: string; floor?: string; angle?: 0 | 90; seed?: number };
  kindLabels: Record<string, string>;
  toneLabels: Record<string, string>;
}) {
  const [roomId, setRoomId] = useState(rooms.find((r) => r.id === initial.room)?.id ?? rooms[0]?.id);
  const [floorId, setFloorId] = useState(floors.find((f) => f.id === initial.floor)?.id ?? floors[0]?.id);
  const [angle, setAngle] = useState<0 | 90 | undefined>(initial.angle);
  const [seed, setSeed] = useState(initial.seed ?? 1);
  const [compare, setCompare] = useState(false);
  const [split, setSplit] = useState(0.5);
  const [own, setOwn] = useState<Own | null>(null);
  const [points, setPoints] = useState<Pt[]>([]);
  const [dims, setDims] = useState({ w: 3, d: 3 });
  const [tool, setTool] = useState<Tool>("view");
  const [fixOpen, setFixOpen] = useState(false);
  const [brush, setBrush] = useState(0.04);
  const [undoCount, setUndoCount] = useState(0);
  // „Запазено“ важи само за текущия избор (стая, под, посока, подредба)
  const selection = `${roomId}|${floorId}|${angle}|${seed}`;
  const [savedFor, setSavedFor] = useState<{ key: string; v: "ok" | "full" } | null>(null);
  const saved = savedFor?.key === selection ? savedFor.v : null;
  const [error, setError] = useState<string | null>(null);
  const [sceneKey, setSceneKey] = useState("");
  const [floorKey, setFloorKey] = useState("");

  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<FloorRenderer | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const undo = useRef<ImageData[]>([]);
  const painting = useRef<{ last: Pt } | null>(null);

  const room = rooms.find((r) => r.id === roomId);
  const floor = floors.find((f) => f.id === floorId);
  const isOwn = roomId === OWN && !!own;
  const size: [number, number] = isOwn ? own.size : (room?.size ?? [1600, 1000]);
  const width = size[0];
  const baseAngle: 0 | 90 = isOwn ? 90 : (room?.plankAngle ?? 90);
  const currentAngle = angle ?? baseAngle;
  const roomName = isOwn ? t.own : (room?.name ?? "");

  const ownPxToMm = useMemo(() => {
    if (!isOwn || points.length !== 4) return null;
    try {
      return invert(homography(rectMm(dims.w, dims.d), points));
    } catch {
      return null;
    }
  }, [isOwn, points, dims]);

  // WebGL се пуска, когато платното се появи (преди ефектите, които рисуват); без WebGL → съобщение
  const attachCanvas = useCallback((el: HTMLCanvasElement | null) => {
    canvas.current = el;
    if (!el || renderer.current) return;
    try {
      renderer.current = new FloorRenderer(el);
    } catch {
      setError(t.noWebgl);
    }
  }, []);
  const r = useCallback(() => renderer.current, []);

  // адресът следи избора (за споделяне и за „назад“)
  useEffect(() => {
    const q = new URLSearchParams();
    if (roomId && roomId !== OWN) q.set("staya", roomId);
    if (floorId) q.set("pod", floorId);
    if (angle !== undefined) q.set("posoka", String(angle));
    window.history.replaceState(null, "", `${window.location.pathname}?${q}`);
  }, [roomId, floorId, angle]);

  // сцената: примерна стая
  useEffect(() => {
    if (roomId === OWN || !room) return;
    let alive = true;
    (async () => {
      try {
        const [beauty, mask] = await Promise.all([load(room.beauty), load(room.floorMask)]);
        if (!alive) return;
        const H = homography(
          room.floorPoints.map((p) => p.mm as Pt),
          room.floorPoints.map((p) => p.px as Pt),
        );
        r()?.setScene({ room: beauty, mask, light: beauty, lightAlbedo: room.lightAlbedo, size: room.size, pxToMm: invert(H) });
        setSceneKey(room.id);
      } catch (e) {
        if (alive) setError((e as Error).message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [roomId, room, r]);

  // сцената: своя снимка (нова снимка или нова маска)
  useEffect(() => {
    if (roomId !== OWN || !own || !ownPxToMm) return;
    // сцената се слага веднага (без чакане), затова „готово“ за своя снимка се смята от own, без отделно състояние
    r()?.setScene({ room: own.photo, mask: own.mask, light: own.light, lightAlbedo: lightDivisor(own.albedo), size: own.size, pxToMm: ownPxToMm });
    // ownPxToMm се подава отделно (setPxToMm), за да не се качва снимката при всяко преместване на точка
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, own, r]);

  useEffect(() => {
    if (ownPxToMm && roomId === OWN) renderer.current?.setPxToMm(ownPxToMm);
  }, [ownPxToMm, roomId]);

  // подът
  useEffect(() => {
    if (!floor) return;
    let alive = true;
    load(floor.planks.atlas)
      .then((atlas) => {
        if (!alive) return;
        r()?.setFloor(floor.planks, atlas);
        setFloorKey(floor.id);
      })
      .catch((e) => alive && setError((e as Error).message));
    return () => {
      alive = false;
    };
  }, [floor, r]);

  const ready = !!floorKey && floorKey === floorId && (roomId === OWN ? !!own && !!ownPxToMm : sceneKey === roomId);

  function draw(opts?: { noSplit?: boolean }) {
    if (!ready) return;
    renderer.current?.draw({ angle: currentAngle, seed, split: compare && !opts?.noSplit ? split * width : -1 });
  }

  // всяка нова сцена или под (и всяко местене на точка) → прерисуване
  useEffect(() => {
    if (ready) renderer.current?.draw({ angle: currentAngle, seed, split: compare ? split * width : -1 });
  }, [ready, currentAngle, seed, compare, split, width, ownPxToMm, sceneKey, floorKey, own]);

  // ---------- своя снимка ----------
  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const url = URL.createObjectURL(file);
      const img = await load(url);
      URL.revokeObjectURL(url);
      const s = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * s);
      const h = Math.round(img.naturalHeight * s);
      const photo = canvasOf(w, h);
      photo.getContext("2d", { willReadFrequently: true })!.drawImage(img, 0, 0, w, h);
      const pts = defaultPoints(w, h);
      const mask = canvasOf(w, h);
      const { light, albedo, coverage } = detect(photo, pts, invert(homography(rectMm(dims.w, dims.d), pts)), mask);
      undo.current = [];
      setUndoCount(0);
      setPoints(pts);
      setOwn({ photo, size: [w, h], mask, light, albedo, coverage, version: (own?.version ?? 0) + 1 });
      setRoomId(OWN);
      setAngle(undefined);
      setCompare(false);
      setTool("points");
      setFixOpen(true);
    } catch {
      setError(t.errors.file);
    }
  }

  function pushUndo() {
    if (!own) return;
    undo.current.push(own.mask.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, own.size[0], own.size[1]));
    if (undo.current.length > UNDO_MAX) undo.current.shift();
    setUndoCount(undo.current.length);
  }

  /** „Намерете пода наново“ е стъпка за отмяна; „Готово“ след точките — не (преглед Д4) */
  function redetect(record = true) {
    if (!own || !ownPxToMm) return;
    if (record) pushUndo();
    const { light, albedo, coverage } = detect(own.photo, points, ownPxToMm, own.mask);
    setOwn({ ...own, light, albedo, coverage, version: own.version + 1 });
  }

  function doUndo() {
    if (!own) return;
    const last = undo.current.pop();
    setUndoCount(undo.current.length);
    if (!last) return;
    own.mask.getContext("2d")!.putImageData(last, 0, 0);
    const { light, albedo, coverage } = relight(own.photo, own.mask);
    setOwn({ ...own, light, albedo, coverage, version: own.version + 1 });
  }

  /** пиксел от снимката под показалеца */
  function toImage(e: { clientX: number; clientY: number }): Pt {
    const rect = canvas.current!.getBoundingClientRect();
    return [((e.clientX - rect.left) / rect.width) * size[0], ((e.clientY - rect.top) / rect.height) * size[1]];
  }

  function paint(from: Pt, to: Pt) {
    if (!own) return;
    const ctx = own.mask.getContext("2d", { willReadFrequently: true })!;
    ctx.strokeStyle = ctx.fillStyle = tool === "add" ? MASK_ON : MASK_OFF;
    ctx.lineWidth = brush * size[0];
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(from[0], from[1]);
    ctx.lineTo(to[0], to[1]);
    ctx.stroke();
    renderer.current?.updateMask(own.mask);
    draw();
  }

  function onBrushDown(e: ReactPointerEvent) {
    if (tool !== "add" && tool !== "remove") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pushUndo();
    const p = toImage(e);
    painting.current = { last: p };
    paint(p, p);
  }
  function onBrushMove(e: ReactPointerEvent) {
    if (!painting.current) return;
    const p = toImage(e);
    paint(painting.current.last, p);
    painting.current.last = p;
  }
  function onBrushUp() {
    if (!painting.current || !own) return;
    painting.current = null;
    // светлината следва новата маска
    const { light, albedo, coverage } = relight(own.photo, own.mask);
    setOwn({ ...own, light, albedo, coverage, version: own.version + 1 });
  }

  function movePoint(i: number, p: Pt) {
    setPoints((ps) => ps.map((q, j) => (j === i ? [Math.min(size[0], Math.max(0, p[0])), Math.min(size[1], Math.max(0, p[1]))] : q)));
  }

  function pointsDone() {
    redetect(false);
    setTool("view");
  }

  // ---------- резултатът ----------
  function download() {
    if (!canvas.current) return;
    draw({ noSplit: true });
    canvas.current.toBlob(
      (blob) => {
        draw();
        if (!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = t.downloadName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      },
      "image/jpeg",
      0.92,
    );
  }

  function save() {
    if (!canvas.current || !floor) return;
    draw({ noSplit: true });
    const w = Math.min(1200, size[0]);
    const small = canvasOf(w, Math.round((size[1] * w) / size[0]));
    small.getContext("2d")!.drawImage(canvas.current, 0, 0, small.width, small.height);
    draw();
    const ok = myRoom.addPicture({
      src: small.toDataURL("image/jpeg", 0.82),
      floor: [floor.name, floor.colorName].filter(Boolean).join(", "),
      floorHref: floor.href,
      room: roomName,
    });
    setSavedFor({ key: selection, v: ok ? "ok" : "full" });
  }


  if (!floor || !rooms.length) return <p className="mt-10 text-fg-secondary">{t.empty}</p>;

  const editing = isOwn && fixOpen;
  const hint = isOwn ? maskHint(own.coverage) : null;
  const pct = (p: Pt) => ({ left: `${(p[0] / size[0]) * 100}%`, top: `${(p[1] / size[1]) * 100}%` });

  return (
    <>
      <div className="mt-10 flex flex-wrap items-center gap-2" role="group" aria-label={t.room}>
        {rooms.map((x) => (
          <button key={x.id} type="button" className="chip" aria-pressed={roomId === x.id} onClick={() => { setRoomId(x.id); setAngle(undefined); setFixOpen(false); setTool("view"); }}>
            {x.name}
          </button>
        ))}
        {own && (
          <button type="button" className="chip" aria-pressed={roomId === OWN} onClick={() => { setRoomId(OWN); setAngle(undefined); }}>
            {t.own}
          </button>
        )}
        <button type="button" className="btn btn-o min-h-11 px-5 text-chip" onClick={() => fileInput.current?.click()}>
          <UploadIcon /> {own ? t.uploadAgain : t.upload}
        </button>
        <input ref={fileInput} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        <p className="basis-full text-small text-fg-secondary">{t.privacy}</p>
      </div>

      <div className="mt-6 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <div className="relative overflow-hidden rounded-card bg-surface">
            <canvas
              ref={attachCanvas}
              width={size[0]}
              height={size[1]}
              role="img"
              aria-label={t.alt(`${floor.name}${floor.colorName ? `, ${floor.colorName}` : ""}`, roomName)}
              className="block h-auto w-full"
              data-ready={ready ? "1" : "0"}
            />
            {!ready && !error && <p className="absolute inset-0 flex items-center justify-center text-small text-fg-secondary">{t.loading}</p>}
            {error && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-small text-fg-secondary">{error}</p>}

            {/* „преди / след“ */}
            {compare && ready && tool === "view" && (
              <>
                <div className="viz-split" style={{ left: `${split * 100}%` }}>
                  <span className="viz-split-knob">
                    <ArrowIcon className="size-icon-sm rotate-180" />
                    <ArrowIcon className="size-icon-sm" />
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1000}
                  value={Math.round(split * 1000)}
                  onChange={(e) => setSplit(Number(e.target.value) / 1000)}
                  aria-label={t.compare.label}
                  className="absolute inset-0 size-full cursor-ew-resize opacity-0"
                />
              </>
            )}

            {/* четката */}
            {isOwn && (tool === "add" || tool === "remove") && (
              <div
                className="absolute inset-0 cursor-crosshair touch-none"
                onPointerDown={onBrushDown}
                onPointerMove={onBrushMove}
                onPointerUp={onBrushUp}
                onPointerCancel={onBrushUp}
              />
            )}

            {/* четирите точки */}
            {isOwn && tool === "points" && points.length === 4 && (
              <>
                <svg viewBox={`0 0 ${size[0]} ${size[1]}`} className="pointer-events-none absolute inset-0 size-full text-on-dark" aria-hidden="true">
                  <polygon points={points.map((p) => p.join(",")).join(" ")} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray="6 5" />
                </svg>
                {points.map((p, i) => (
                  <button
                    key={i}
                    type="button"
                    className="viz-handle"
                    style={pct(p)}
                    aria-label={`${t.ownSteps.points.title}: ${i + 1}`}
                    onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
                    onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && movePoint(i, toImage(e))}
                    onKeyDown={(e) => {
                      const step = size[0] * 0.01;
                      const d: Record<string, Pt> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
                      if (!d[e.key]) return;
                      e.preventDefault();
                      movePoint(i, [p[0] + d[e.key][0], p[1] + d[e.key][1]]);
                    }}
                  />
                ))}
              </>
            )}
          </div>

          {/* стъпките при своя снимка */}
          {editing && tool === "points" && (
            <div className="mt-4 flex flex-col gap-4 rounded-card bg-wine-soft p-6">
              <div>
                <p className="font-medium">{t.ownSteps.points.title}</p>
                <p className="mt-1 text-small text-fg-secondary">{t.ownSteps.points.text}</p>
              </div>
              <div className="flex flex-wrap items-end gap-4">
                <label className="flex w-36 flex-col gap-1.5 text-chip">
                  {t.ownSteps.points.width}
                  <input className="field" type="number" min={0.5} max={30} step={0.1} value={dims.w} onChange={(e) => setDims({ ...dims, w: Math.max(0.5, Number(e.target.value) || 0.5) })} />
                </label>
                <label className="flex w-36 flex-col gap-1.5 text-chip">
                  {t.ownSteps.points.depth}
                  <input className="field" type="number" min={0.5} max={30} step={0.1} value={dims.d} onChange={(e) => setDims({ ...dims, d: Math.max(0.5, Number(e.target.value) || 0.5) })} />
                </label>
                <button type="button" className="btn btn-p" onClick={pointsDone}>
                  <CheckIcon className="size-icon-sm" /> {t.ownSteps.points.done}
                </button>
              </div>
            </div>
          )}
          {editing && tool !== "points" && (
            <div className="mt-4 flex flex-col gap-4 rounded-card bg-wine-soft p-6">
              <div>
                <p className="font-medium">{t.ownSteps.fix.title}</p>
                <p className="mt-1 text-small text-fg-secondary">{t.ownSteps.fix.text}</p>
              </div>
              {hint && (
                <p role="status" className="rounded-card bg-bg px-4 py-3 text-small">
                  {t.ownSteps.fix.hint[hint]}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="chip" aria-pressed={tool === "add"} onClick={() => setTool(tool === "add" ? "view" : "add")}>
                  {t.ownSteps.fix.add}
                </button>
                <button type="button" className="chip" aria-pressed={tool === "remove"} onClick={() => setTool(tool === "remove" ? "view" : "remove")}>
                  {t.ownSteps.fix.remove}
                </button>
                <label className="ml-2 flex items-center gap-2 text-chip">
                  {t.ownSteps.fix.size}
                  <input type="range" min={10} max={120} value={Math.round(brush * 1000)} onChange={(e) => setBrush(Number(e.target.value) / 1000)} className="accent-wine" />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-o min-h-11 px-5 text-chip" onClick={doUndo} disabled={!undoCount}>
                  {t.ownSteps.fix.undo}
                </button>
                <button type="button" className="btn btn-o min-h-11 px-5 text-chip" onClick={() => redetect()}>
                  {t.ownSteps.fix.redetect}
                </button>
                <button type="button" className="btn btn-o min-h-11 px-5 text-chip" onClick={() => setTool("points")}>
                  {t.ownSteps.fix.points}
                </button>
                <button type="button" className="btn btn-p min-h-11 px-5 text-chip" onClick={() => { setTool("view"); setFixOpen(false); }}>
                  {t.ownSteps.fix.done}
                </button>
              </div>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          <div>
            <p className="lbl text-fg-secondary">{t.floor}</p>
            <p className="mt-2 text-card font-medium">{floor.name}</p>
            {floor.colorName && <p className="text-fg-secondary">{floor.colorName}</p>}
            <p className="mt-2">{floor.price ?? catalogText.priceOnRequest}</p>
            <p className="mt-1 text-small text-fg-secondary">
              {floor.planks.widthMm} × {floor.planks.lengthMm} мм · {kindLabels[floor.kind] ?? floor.kind}
            </p>
            <Link href={floor.href} className="mt-4 inline-flex items-center gap-2 font-medium hover:text-wine">
              {t.toProduct} <ArrowIcon className="size-icon-sm" />
            </Link>
          </div>
          <div>
            <p className="lbl text-fg-secondary">{t.direction.label}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="chip" aria-pressed={currentAngle === baseAngle} onClick={() => setAngle(baseAngle)}>
                {t.direction.along}
              </button>
              <button type="button" className="chip" aria-pressed={currentAngle !== baseAngle} onClick={() => setAngle(baseAngle === 90 ? 0 : 90)}>
                {t.direction.across}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-o min-h-11 px-5 text-chip" onClick={() => setSeed(seed + 1)}>
              {t.shuffle}
            </button>
            <button type="button" className="btn btn-o min-h-11 px-5 text-chip" aria-pressed={compare} onClick={() => setCompare(!compare)} disabled={tool !== "view"}>
              {compare ? t.compare.off : t.compare.on}
            </button>
            {isOwn && !fixOpen && (
              <button type="button" className="btn btn-o min-h-11 px-5 text-chip" onClick={() => setFixOpen(true)}>
                {t.ownSteps.edit}
              </button>
            )}
          </div>
          <div className="flex flex-col gap-2.5">
            <button type="button" className="btn btn-p w-full" onClick={save} disabled={!ready}>
              {t.save}
            </button>
            {saved && (
              <p role="status" className="text-small">
                {saved === "ok" ? (
                  <>
                    {t.saved}{" "}
                    <Link href={mainNav.myRoom.href} className="font-medium underline">
                      {t.savedLink}
                    </Link>
                  </>
                ) : (
                  myRoomText.full
                )}
              </p>
            )}
            <button type="button" className="btn btn-o w-full" onClick={download} disabled={!ready}>
              {t.download}
            </button>
            <HeartButton product={{ variantId: floor.id, name: floor.name, colorName: floor.colorName, href: floor.href, image: floor.image, price: floor.price }} variant="button" />
          </div>
          <p className="text-small text-fg-secondary">{t.note}</p>
        </aside>
      </div>

      <FloorPicker floors={floors} current={floor.id} onPick={(id) => setFloorId(id)} kindLabels={kindLabels} toneLabels={toneLabels} />
    </>
  );
}
