"use client";

/**
 * Платното на визуализатора: снимката с наложените продукти (WebGL) и всичко, което се прави върху нея с пръст
 * или мишка: линията „преди и след“, местенето на врата или санитария, ъглите на пода и четката.
 * Плъзгането е само върху самите дръжки и рамки; останалата част от снимката не пречи на превъртането на страницата.
 */
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type Ref } from "react";
import type { Pt } from "@/lib/visualizer/homography";
import { StudioRenderer, type DrawItem, type MaskData } from "@/lib/visualizer/studio-gl";
import { quadBox } from "@/lib/visualizer/studio-items";
import { toGLScene, type StudioScene } from "@/lib/visualizer/studio-scene";
import { studioText } from "@/lib/visualizer/studio-text";
import type { Corners } from "@/lib/visualizer/studio-types";

export interface StageHandle {
  /** Картинката с продуктите (без линията „преди и след“), до maxWidth px широка */
  snapshot(maxWidth: number, type?: string, quality?: number): HTMLCanvasElement | null;
}

interface Props {
  ref?: Ref<StageHandle>;
  scene: StudioScene;
  items: DrawItem[];
  /** 0 = без сравнение; иначе частта от ширината, вляво от която е стаята „преди“ */
  split: number;
  label: string;
  /** рамката на продукта, който се мести; outline = рамката следва четириъгълника (своя снимка) */
  box?: { quad: Corners; name: string; outline?: boolean } | null;
  /** местене: „start“ при хващане, после „move“ с отместването от началото (px на снимката) */
  onBoxDrag?: (phase: "start" | "move", dx: number, dy: number) => void;
  /** стрелките на клавиатурата: посока и голяма стъпка (Shift) */
  onBoxStep?: (dx: number, dy: number, big: boolean) => void;
  corners?: Corners | null;
  onCorners?: (corners: Corners) => void;
  brush?: { erase: boolean; radius: number } | null;
  onStroke?: (points: Pt[]) => void;
  /** оцветява разпознатата повърхност */
  tint?: MaskData | null;
  busy?: string;
  onError: () => void;
}

export function StudioStage({ ref, scene, items, split, label, box, onBoxDrag, onBoxStep, corners, onCorners, brush, onStroke, tint, busy, onError }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<StudioRenderer | null>(null);
  const shown = useRef<StudioScene | null>(null);
  const latest = useRef({ items, split });
  const [epoch, setEpoch] = useState(0);
  const [W, H] = scene.size;

  useEffect(() => {
    latest.current = { items, split };
  });

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    try {
      renderer.current = new StudioRenderer(el);
    } catch {
      onError();
      return;
    }
    const lost = (event: Event) => event.preventDefault();
    const restored = () => {
      try {
        renderer.current = new StudioRenderer(el);
        shown.current = null;
        setEpoch((n) => n + 1);
      } catch {
        onError();
      }
    };
    el.addEventListener("webglcontextlost", lost);
    el.addEventListener("webglcontextrestored", restored);
    return () => {
      el.removeEventListener("webglcontextlost", lost);
      el.removeEventListener("webglcontextrestored", restored);
      renderer.current?.dispose();
      renderer.current = null;
      shown.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const r = renderer.current;
    if (!r) return;
    try {
      if (shown.current !== scene) {
        r.setScene(toGLScene(scene));
        shown.current = scene;
      }
      r.draw(items, { split: split > 0 ? split * scene.size[0] : -1 });
    } catch {
      onError();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, items, split, epoch]);

  useImperativeHandle(ref, () => ({
    snapshot(maxWidth) {
      const r = renderer.current, el = canvas.current;
      if (!r || !el || shown.current !== scene) return null;
      r.draw(latest.current.items, { split: -1 });
      const k = Math.min(1, maxWidth / el.width);
      const out = document.createElement("canvas");
      out.width = Math.round(el.width * k);
      out.height = Math.round(el.height * k);
      out.getContext("2d")!.drawImage(el, 0, 0, out.width, out.height);
      r.draw(latest.current.items, { split: latest.current.split > 0 ? latest.current.split * scene.size[0] : -1 });
      return out;
    },
  }), [scene]);

  // оцветяването на разпознатата повърхност (на половин размер: достатъчно е за ориентир)
  useEffect(() => {
    const el = overlay.current;
    if (!el) return;
    const w = Math.round(W / 2), h = Math.round(H / 2);
    if (el.width !== w || el.height !== h) {
      el.width = w;
      el.height = h;
    }
    const ctx = el.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    if (!tint) return;
    const image = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const row = Math.min(tint.height - 1, Math.floor(((y + 0.5) * tint.height) / h)) * tint.width;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
        image.data[i + 3] = tint.data[row + Math.min(tint.width - 1, Math.floor(((x + 0.5) * tint.width) / w))];
      }
    }
    ctx.putImageData(image, 0, 0);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = getComputedStyle(el).getPropertyValue("--m2-viz-mask").trim() || "gray";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }, [tint, W, H]);

  const toScene = (event: { clientX: number; clientY: number }): Pt => {
    const rect = wrap.current!.getBoundingClientRect();
    return [((event.clientX - rect.left) / rect.width) * W, ((event.clientY - rect.top) / rect.height) * H];
  };

  // четката: следата се вижда веднага, а към повърхността се прилага при вдигане
  const stroke = useRef<Pt[] | null>(null);
  const paint = (from: Pt, to: Pt) => {
    const el = overlay.current;
    if (!el || !brush) return;
    const ctx = el.getContext("2d")!;
    const k = el.width / W;
    ctx.globalCompositeOperation = brush.erase ? "destination-out" : "source-over";
    ctx.strokeStyle = getComputedStyle(el).getPropertyValue("--m2-viz-mask").trim() || "gray";
    ctx.lineWidth = brush.radius * 2 * k;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(from[0] * k, from[1] * k);
    ctx.lineTo(to[0] * k + 0.01, to[1] * k + 0.01);
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
  };
  const brushDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!brush) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const p = toScene(event);
    stroke.current = [p];
    moveRing(p);
    paint(p, p);
  };
  // кръгчето показва колко е голяма четката (при мишка следва показалеца, при пръст се вижда докато се рисува)
  const ring = useRef<HTMLSpanElement>(null);
  const moveRing = (p: Pt | null) => {
    const el = ring.current;
    if (!el) return;
    if (!p || !brush) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.style.left = `${(p[0] / W) * 100}%`;
    el.style.top = `${(p[1] / H) * 100}%`;
  };
  const brushMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const points = stroke.current;
    if (brush) moveRing(toScene(event));
    if (!points) return;
    const p = toScene(event);
    paint(points[points.length - 1], p);
    points.push(p);
  };
  const brushUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const points = stroke.current;
    stroke.current = null;
    if (event.pointerType !== "mouse") moveRing(null);
    if (points?.length) onStroke?.(points);
  };

  // местене на рамката на продукта
  const drag = useRef<Pt | null>(null);
  const boxDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = toScene(event);
    onBoxDrag?.("start", 0, 0);
  };
  const boxMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!drag.current) return;
    const p = toScene(event);
    onBoxDrag?.("move", p[0] - drag.current[0], p[1] - drag.current[1]);
  };
  const boxKey = (event: React.KeyboardEvent) => {
    const move: Record<string, Pt> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const d = move[event.key];
    if (!d) return;
    event.preventDefault();
    onBoxStep?.(d[0], d[1], event.shiftKey);
  };

  // ъглите на пода
  const corner = useRef<number | null>(null);
  const setCorner = (index: number, p: Pt) => {
    if (!corners) return;
    const next = corners.map((c, i) => (i === index ? [Math.min(W, Math.max(0, p[0])), Math.min(H, Math.max(0, p[1]))] : c)) as Corners;
    onCorners?.(next);
  };

  const placed = box ? quadBox(box.quad, scene.size) : null;
  const percent = (v: number) => `${(v * 100).toFixed(3)}%`;
  const style = { aspectRatio: `${W} / ${H}`, "--vz-ratio": String(W / H) } as CSSProperties;

  return (
    <div ref={wrap} className="vz-stage" style={style} data-busy={busy ? "" : undefined}>
      <canvas ref={canvas} className="vz-canvas" role="img" aria-label={label} />
      <canvas
        ref={overlay}
        className="vz-overlay"
        data-brush={brush ? "" : undefined}
        aria-hidden="true"
        onPointerDown={brushDown}
        onPointerMove={brushMove}
        onPointerUp={brushUp}
        onPointerCancel={brushUp}
        onPointerLeave={() => !stroke.current && moveRing(null)}
      />
      {brush && <span ref={ring} className="vz-ring" data-erase={brush.erase ? "" : undefined} style={{ width: percent((brush.radius * 2) / W) }} hidden aria-hidden="true" />}
      {split > 0 && <div className="vz-split" style={{ left: percent(split) }} aria-hidden="true" />}
      {corners && (
        <>
          <svg className="vz-outline" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <polygon points={corners.map((c) => c.join(",")).join(" ")} />
          </svg>
          {corners.map((c, i) => (
            <button
              key={i}
              type="button"
              className="vz-handle"
              style={{ left: percent(c[0] / W), top: percent(c[1] / H) }}
              aria-label={studioText.fix.corner(i + 1)}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                corner.current = i;
              }}
              onPointerMove={(event) => corner.current === i && setCorner(i, toScene(event))}
              onPointerUp={() => (corner.current = null)}
              onPointerCancel={() => (corner.current = null)}
              onKeyDown={(event) => {
                const step = event.shiftKey ? W * 0.05 : W * 0.01;
                const move: Record<string, Pt> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
                const d = move[event.key];
                if (!d) return;
                event.preventDefault();
                setCorner(i, [c[0] + d[0], c[1] + d[1]]);
              }}
            />
          ))}
        </>
      )}
      {placed && box?.outline && !corners && !brush && (
        <svg className="vz-outline vz-quad" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <polygon points={box.quad.map((c) => c.join(",")).join(" ")} />
        </svg>
      )}
      {placed && box && !corners && !brush && (
        <button
          type="button"
          className="vz-box"
          data-outline={box.outline ? "" : undefined}
          style={{ left: percent(placed.left), top: percent(placed.top), width: percent(placed.width), height: percent(placed.height) }}
          aria-label={box.name}
          onPointerDown={boxDown}
          onPointerMove={boxMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={boxKey}
        />
      )}
      {busy && <p className="vz-busy" role="status">{busy}</p>}
    </div>
  );
}
