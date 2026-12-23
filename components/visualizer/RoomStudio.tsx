"use client";

/**
 * Визуализаторът на стая: една примерна стая или своя снимка, върху която се пробват под, стени, врата и
 * санитария. Всеки избран продукт стои отделно в списъка „Във вашата стая“; стаята се запазва на устройството и
 * за всички продукти се изпраща едно запитване през „Моята стая“. Описание: docs/VISUALIZER.md.
 */
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { actions } from "@/content/site";
import { HeartButton } from "@/components/HeartButton";
import { myRoom } from "@/lib/my-room";
import type { Pt } from "@/lib/visualizer/homography";
import { coverage } from "@/lib/visualizer/image-ops";
import { readProject, writeProject, type StudioProject } from "@/lib/visualizer/projects";
import {
  applyMaterial, buildItems, defaultQuad, keepInside, layerQuad, layerSources, moveQuad, scaleQuad, sceneSurfaces, type SceneLike,
} from "@/lib/visualizer/studio-items";
import { applyStroke, breathe, canvasBlob, detectRoom, floorFromCorners, ownFromProject, ownToProject, strokeMask, type DetectResult } from "@/lib/visualizer/studio-own";
import { anchorOf, cover, freeSpots, placeLayer, spots, itemShape, kindOf, stepSpot, takenOf, type Taken } from "@/lib/visualizer/placement";
import {
  decodePhoto, horizonOf, loadImage, loadSampleScene, ownScene, seedQuad, withHorizon, type OwnState, type SampleRoomInfo, type StudioScene,
} from "@/lib/visualizer/studio-scene";
import { studioText as t } from "@/lib/visualizer/studio-text";
import { newId, surfaceLabels, surfaces, type Corners, type Materials, type StudioLayer, type StudioMaterial, type Surface } from "@/lib/visualizer/studio-types";
import { StudioStage, type StageHandle } from "./StudioStage";
import "@/styles/visualizer.css";

export interface StudioRoomInfo extends SampleRoomInfo {
  surfaces: Surface[];
}

interface Props {
  rooms: StudioRoomInfo[];
  initial: { material?: string; project?: string; room?: string; direction?: number };
}

type Fix = { surface: "floor" | "wall"; mode: "add" | "erase" } | { surface: "floor"; mode: "corners" };
const OWN_LABEL = t.work.ownLabel;
const PAGE = 36;
const MAX_FREE = 6;
/** колко стъпки назад помни четката (всяка е три маски в пълния размер на снимката) */
const MAX_UNDO = 8;

type Placed = { next: StudioLayer[]; touched?: StudioLayer } | { failed: "door" | "fixture" | "full" } | null;

/**
 * Слага продукта в стаята: сменя досегашния на същото място или добавя нов. Връща новия списък и засегнатия слой.
 * Върху своя снимка врата и санитария застават само на позволено място (lib/visualizer/placement.ts);
 * ако няма такова, не се слагат (failed) и посетителят получава обяснение.
 */
function place(scene: StudioScene, layers: StudioLayer[], surface: Surface, material: StudioMaterial, replaceId?: string, rotation?: number): Placed {
  const cutout = material.cutout;
  if (scene.placing && cutout && (surface === "door" || surface === "fixture")) {
    const old = replaceId ? layers.find((l) => l.id === replaceId) : surface === "door" ? layers.find((l) => l.surface === "door") : undefined;
    if (!old && surface === "fixture" && layers.filter((l) => l.surface === "fixture").length >= MAX_FREE) return null;
    const taken = takenBy(layers, old);
    const zoom = old?.zoom ?? 1;
    const spot = placeLayer(scene.placing, surface, cutout, zoom, old?.quad ? anchorOf(old.quad) : undefined, taken);
    // има свободна стена, но всичко е заето от вече поставените продукти: друго обяснение
    if (!spot) return { failed: taken.length && spots(scene.placing, itemShape(kindOf(surface, cutout), cutout.ratio, cutout.place, zoom)).length ? "full" : surface };
    const touched: StudioLayer = { id: old?.id ?? newId(), surface, material, seed: 1, quad: spot.quad, zoom, replace: spot.replace };
    return { next: old ? layers.map((l) => (l === old ? touched : l)) : [...layers, touched], touched };
  }
  const free = layers.filter((l) => l.surface === "fixture" && l.quad).length;
  const zoned = !!(cutout?.zone && scene.slots[cutout.zone]);
  if (surface === "fixture" && !replaceId && !zoned && free >= MAX_FREE) return null;
  const make = (): StudioLayer => {
    const layer: StudioLayer = { id: newId(), surface, material, seed: 1, rotation };
    if (!cutout) return layer;
    if (surface === "door") layer.quad = scene.slots.door ? undefined : defaultQuad(scene.size, "door", cutout.ratio);
    else if (!zoned) layer.quad = defaultQuad(scene.size, "fixture", cutout.ratio, free);
    return layer;
  };
  // сменен продукт със собствено място: мястото остава, ширината следва новия предмет
  const next = applyMaterial(layers, surface, material, make, replaceId).map((layer) => {
    if (layer.material !== material || !layer.quad || !cutout || surface !== "fixture") return layer;
    const [tl, , br, bl] = layer.quad;
    const h = bl[1] - tl[1], cx = (bl[0] + br[0]) / 2, w = h * cutout.ratio;
    return { ...layer, quad: [[cx - w / 2, tl[1]], [cx + w / 2, tl[1]], [cx + w / 2, bl[1]], [cx - w / 2, bl[1]]] as Corners };
  });
  return { next, touched: next.find((layer) => layer.material === material && layer.surface === surface) };
}

/** Своя снимка: слоят застава на най-близкото позволено място до сегашното си (след промяна на стаята или размера) */
/** Местата на другите поставени предмети: върху тях не се стъпва */
const takenBy = (others: StudioLayer[], self?: StudioLayer): Taken[] =>
  others.flatMap((l) => (l.id !== self?.id && l.quad && l.material.cutout && (l.surface === "door" || l.surface === "fixture") ? [takenOf(l.surface, l.material.cutout, l.quad, l.zoom ?? 1)] : []));

function snap(scene: StudioScene, layer: StudioLayer, others: StudioLayer[], zoom = layer.zoom ?? 1, near?: Pt): StudioLayer | null {
  const cutout = layer.material.cutout;
  if (!scene.placing || !cutout || (layer.surface !== "door" && layer.surface !== "fixture")) return layer;
  const spot = placeLayer(scene.placing, layer.surface, cutout, zoom, near ?? (layer.quad ? anchorOf(layer.quad) : undefined), takenBy(others, layer));
  return spot ? { ...layer, quad: spot.quad, zoom, replace: spot.replace } : null;
}

function findMaterial(materials: Materials | null, id: string): { surface: Surface; material: StudioMaterial } | null {
  if (!materials) return null;
  for (const surface of surfaces) {
    const material = materials[surface].find((m) => m.id === id);
    if (material) return { surface, material };
  }
  return null;
}

export function RoomStudio({ rooms, initial }: Props) {
  const router = useRouter();
  const [materials, setMaterials] = useState<Materials | null>(null);
  const [materialsFailed, setMaterialsFailed] = useState(false);
  const [scene, setScene] = useState<StudioScene | null>(null);
  const [layers, setLayers] = useState<StudioLayer[]>([]);
  const [images, setImages] = useState<Map<string, HTMLImageElement>>(new Map());
  const [tab, setTab] = useState<Surface>("floor");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [replaceId, setReplaceId] = useState<string | null>(null);
  const [split, setSplit] = useState(0);
  const [busy, setBusy] = useState("");
  const [status, setStatus] = useState("");
  const [note, setNote] = useState("");
  /** защо продуктът не е сложен (няма свободна стена на снимката) */
  const [placeNote, setPlaceNote] = useState("");
  const [fix, setFix] = useState<Fix | null>(null);
  const [fixOpen, setFixOpen] = useState(false);
  /** разпознаването не е сигурно: бутонът за четката е подчертан */
  const [doubt, setDoubt] = useState(false);
  /** за кои повърхности разпознаването е несигурно (за проверките: data-uncertain) */
  const [unsure, setUnsure] = useState<string>("");
  const [brushSize, setBrushSize] = useState(4);
  const [draft, setDraft] = useState<Corners | null>(null);
  const [dims, setDims] = useState({ a: "3", b: "2" });
  const [noGl, setNoGl] = useState(false);
  const [segMs, setSegMs] = useState<number | undefined>();
  const [undoCount, setUndoCount] = useState(0);
  const stage = useRef<StageHandle>(null);
  const picker = useRef<HTMLDivElement>(null);
  const projectId = useRef(newId());
  const ownRef = useRef<{ canvas: HTMLCanvasElement; own: OwnState } | null>(null);
  const undo = useRef<{ floor: Uint8ClampedArray; wall: Uint8ClampedArray; front: Uint8ClampedArray }[]>([]);
  /** продукт от адреса, който чака стая (и текущите продукти и стая за сметките извън рисуването) */
  const pendingRef = useRef(initial.material);
  const materialsRef = useRef<Materials | null>(null);
  const sceneRef = useRef<StudioScene | null>(null);
  const frame = useRef(0);
  const dragFrom = useRef<Corners | null>(null);

  /* ───────── продуктите ───────── */

  useEffect(() => {
    let alive = true;
    for (const src of layerSources(layers)) {
      if (images.has(src)) continue;
      loadImage(src).then((image) => alive && setImages((current) => (current.has(src) ? current : new Map(current).set(src, image))), () => undefined);
    }
    return () => {
      alive = false;
    };
  }, [layers, images]);

  const sceneLike = useMemo<SceneLike | null>(() => (scene ? { size: scene.size, planes: scene.planes, slots: scene.slots, gain: scene.gain, exposure: scene.exposure, hasFront: !!scene.front, before: scene.before, keep: scene.keep } : null), [scene]);
  const items = useMemo(() => (sceneLike ? buildItems(sceneLike, layers, images) : []), [sceneLike, layers, images]);
  const available = useMemo(() => (sceneLike ? sceneSurfaces(sceneLike, !!scene?.own) : []), [sceneLike, scene]);

  /* ───────── стаята ───────── */

  /** Избраните продукти се пренасят в новата стая, доколкото има къде да стоят; dropped: за които няма място */
  const adapt = useCallback((list: StudioLayer[], next: StudioScene): { kept: StudioLayer[]; dropped: string[] } => {
    const like: SceneLike = { size: next.size, planes: next.planes, slots: next.slots, gain: next.gain, hasFront: !!next.front, before: next.before, keep: next.keep };
    const can = sceneSurfaces(like, !!next.own);
    const kept: StudioLayer[] = [], dropped: string[] = [];
    for (const layer of list) {
      const cutout = layer.material.cutout;
      if (!can.includes(layer.surface)) continue;
      if (!cutout) kept.push(layer);
      else if (next.placing && (layer.surface === "door" || layer.surface === "fixture")) {
        // своя снимка: само на свободна стена, без да се застъпва с вече пренесените
        const spot = placeLayer(next.placing, layer.surface, cutout, 1, undefined, takenBy(kept));
        if (spot) kept.push({ ...layer, quad: spot.quad, zoom: 1, replace: spot.replace });
        else dropped.push(layer.material.name);
      } else {
        const free: StudioLayer = { ...layer, quad: undefined, zoom: undefined, replace: undefined };
        kept.push(layerQuad(like, free) ? free : { ...free, quad: defaultQuad(next.size, layer.surface === "door" ? "door" : "fixture", cutout.ratio) });
      }
    }
    return { kept, dropped };
  }, []);

  const show = useCallback((next: StudioScene, keep: StudioLayer[]) => {
    sceneRef.current = next;
    setScene(next);
    const { kept, dropped } = adapt(keep, next);
    setLayers(kept);
    setPlaceNote(dropped.length ? t.work.dropped(dropped.join(", ")) : "");
    setSplit(0);
    setFix(null);
    setDraft(null);
    setFixOpen(false);
    setDoubt(false);
    setActiveId(null);
    setReplaceId(null);
    undo.current = [];
    setUndoCount(0);
  }, [adapt]);

  /**
   * Продукт от адреса (?material= или старото ?pod=): щом има и продукти, и стая, продуктът се слага.
   * Ако още няма стая, се отваря първата, в която може да се пробва (open); ако няма такава, чака своя снимка.
   */
  const settle = useCallback((open?: (room: StudioRoomInfo) => void) => {
    const id = pendingRef.current, current = sceneRef.current;
    if (!id || !materialsRef.current) return;
    const found = findMaterial(materialsRef.current, id);
    if (!found) {
      pendingRef.current = undefined;
      return;
    }
    setTab(found.surface);
    if (!current) {
      if (initial.project || initial.room) return;
      const room = rooms.find((r) => r.surfaces.includes(found.surface));
      if (room && open) open(room);
      else if (!room) setStatus(t.start.chosen(found.material.name));
      return;
    }
    const like: SceneLike = { size: current.size, planes: current.planes, slots: current.slots, gain: current.gain, hasFront: !!current.front };
    if (!sceneSurfaces(like, !!current.own).includes(found.surface)) return;
    pendingRef.current = undefined;
    const plane = current.planes.find((p) => p.key === "floor");
    const rotation = found.surface === "floor" && initial.direction !== undefined && plane && found.material.planks ? initial.direction - plane.rotation : undefined;
    const surface = found.surface;
    setLayers((list) => {
      const placed = place(current, list, surface, found.material, undefined, rotation);
      if (placed && "failed" in placed) setPlaceNote(t.work.noPlace[placed.failed]);
      return placed && "next" in placed ? placed.next : list;
    });
  }, [initial, rooms]);

  const openRoom = useCallback(async (room: StudioRoomInfo, keep: StudioLayer[] = []) => {
    setBusy(room.label);
    setStatus("");
    setNote("");
    try {
      const next = await loadSampleScene(room);
      ownRef.current = null;
      show(next, keep);
      settle();
    } catch {
      setStatus(t.status.roomFailed);
    } finally {
      setBusy("");
    }
  }, [show, settle]);

  const fetchMaterials = useCallback(() => {
    fetch("/api/materiali")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("materials"))))
      .then((data: Materials) => {
        materialsRef.current = data;
        setMaterials(data);
        settle((room) => void openRoom(room));
      })
      .catch(() => setMaterialsFailed(true));
  }, [settle, openRoom]);
  const retryMaterials = () => {
    setMaterialsFailed(false);
    fetchMaterials();
  };

  const resultText: Record<DetectResult, string> = { model: t.status.model, modelNoWall: t.status.modelNoWall, modelColorFloor: t.status.modelColorFloor, color: t.status.color, noFloor: t.status.noFloor };

  const detect = useCallback(async (canvas: HTMLCanvasElement, pixels: ImageData, keep: StudioLayer[]) => {
    setBusy(t.status.detect);
    const { own, result, uncertain, ms } = await detectRoom(canvas, pixels, (s) => setBusy(s.stage === "download" ? t.status.download(s.percent) : t.status.detect));
    setBusy(t.status.light);
    await breathe();
    ownRef.current = { canvas, own };
    // за scripts/visualizer/eval-detect.mjs: проверката чете маските направо (само ако тя е поискала)
    const probe = (window as Window & { __vzEval?: { own?: OwnState } }).__vzEval;
    if (probe) probe.own = own;
    setSegMs(ms);
    show(ownScene(canvas, own, OWN_LABEL), keep);
    settle();
    setStatus(resultText[result]);
    setDoubt(result !== "model" && result !== "modelNoWall" || uncertain.length > 0);
    setUnsure(uncertain.join(" "));
    if (result === "color" || result === "noFloor") setFixOpen(true);
    else if (uncertain.length) {
      // несигурна маска: вместо да я покажем мълчаливо, отваряме четката за тази повърхност с кратка подсказка
      setDraft(null);
      setFix({ surface: uncertain[0], mode: "add" });
      setStatus(t.status.uncertain[uncertain[0]]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, settle]);

  const openPhoto = useCallback(async (file: Blob, keep: StudioLayer[] = []) => {
    setBusy(t.status.reading);
    setStatus("");
    setNote("");
    try {
      const { canvas, pixels } = await decodePhoto(file);
      await detect(canvas, pixels, keep);
    } catch {
      setStatus(t.status.badPhoto);
    } finally {
      setBusy("");
    }
  }, [detect]);

  const openProject = useCallback(async (id: string) => {
    setBusy(t.status.reading);
    try {
      const project = await readProject(id);
      const room = project?.room ? rooms.find((r) => r.id === project.room) : undefined;
      if (project && room) {
        const next = await loadSampleScene(room);
        ownRef.current = null;
        show(next, []);
        setLayers(project.layers);
        projectId.current = id;
      } else if (project) {
        const restored = await ownFromProject(project);
        if (restored) {
          ownRef.current = restored;
          show(ownScene(restored.canvas, restored.own, OWN_LABEL), []);
          setLayers(project.layers);
          projectId.current = id;
        }
      }
    } catch {
      setStatus(t.status.roomFailed);
    } finally {
      setBusy("");
    }
  }, [rooms, show]);

  // началото: продуктите, после запазена стая или стая от адреса (продукт от адреса се слага от settle)
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchMaterials();
      if (initial.project) void openProject(initial.project);
      else if (initial.room) {
        const room = rooms.find((r) => r.id === initial.room);
        if (room) void openRoom(room);
      }
    }, 0);
    return () => clearTimeout(timer);
    // само при първото показване
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ───────── избор на продукт ───────── */

  const choose = (surface: Surface, material: StudioMaterial) => {
    if (!scene) return;
    const placed = place(scene, layers, surface, material, replaceId ?? undefined);
    if (!placed) return;
    if ("failed" in placed) {
      setPlaceNote(t.work.noPlace[placed.failed]);
      return;
    }
    setLayers(placed.next);
    setActiveId(placed.touched?.id ?? null);
    setReplaceId(null);
    setNote("");
    setPlaceNote("");
  };

  const patch = (id: string, change: (layer: StudioLayer) => StudioLayer) => setLayers((list) => list.map((layer) => (layer.id === id ? change(layer) : layer)));
  const remove = (id: string) => {
    setLayers((list) => list.filter((layer) => layer.id !== id));
    if (activeId === id) setActiveId(null);
    if (replaceId === id) setReplaceId(null);
  };
  const startReplace = (layer: StudioLayer) => {
    setTab(layer.surface);
    setQuery("");
    setShown(PAGE);
    setReplaceId(layer.id);
    setActiveId(layer.id);
    picker.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  /* ───────── своя снимка: настройки и поправки ───────── */

  const rebuild = useCallback((relight: { floor?: boolean; wall?: boolean } = {}) => {
    const current = ownRef.current;
    if (!current) return;
    const next = ownScene(current.canvas, current.own, OWN_LABEL, relight);
    sceneRef.current = next;
    setScene(next);
    // вратата и санитарията остават на свободна стена и след промяна на разпознатото или на перспективата
    setLayers((list) => {
      const out: StudioLayer[] = [];
      for (const layer of list) out.push(layer.quad && layer.material.cutout ? snap(next, layer, out) ?? layer : layer);
      return out;
    });
  }, []);
  /** Плъзгачите пресмятат стаята най-много веднъж на кадър */
  const rebuildSoon = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => rebuild());
  }, [rebuild]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const own = scene?.own;
  const onStroke = (points: Pt[]) => {
    const current = ownRef.current;
    if (!current || !fix || fix.mode === "corners") return;
    const { masks, pixels } = current.own;
    undo.current = [...undo.current.slice(-(MAX_UNDO - 1)), { floor: masks.floor.slice(), wall: masks.wall.slice(), front: masks.front.slice() }];
    setUndoCount(undo.current.length);
    const radius = (brushSize / 100) * Math.max(pixels.width, pixels.height);
    applyStroke(masks, fix.surface, strokeMask(points, radius, pixels.width, pixels.height), fix.mode === "erase");
    rebuild({ floor: true, wall: true });
  };
  const stepBack = () => {
    const current = ownRef.current, last = undo.current.pop();
    if (!current || !last) return;
    Object.assign(current.own.masks, last);
    setUndoCount(undo.current.length);
    rebuild({ floor: true, wall: true });
  };
  const applyCorners = () => {
    const current = ownRef.current;
    if (!current || !draft) return;
    const a = Number(dims.a.replace(",", ".")), b = Number(dims.b.replace(",", "."));
    if (!(a > 0.2 && a < 30 && b > 0.2 && b < 30)) return;
    current.own.floorQuad = { quad: draft, a, b };
    floorFromCorners(current.own, draft);
    setDraft(null);
    setFix(null);
    setStatus("");
    rebuild({ floor: true });
  };
  const again = () => {
    const current = ownRef.current;
    if (!current) return;
    current.own.floorQuad = undefined;
    setBusy(t.status.detect);
    void detect(current.canvas, current.own.pixels, layers).catch(() => setStatus(t.status.badPhoto)).finally(() => setBusy(""));
  };

  /* ───────── запазване и запитване ───────── */

  const save = async (): Promise<string | null> => {
    if (!scene || !layers.length) {
      setNote(t.actions.needProduct);
      return null;
    }
    const picture = stage.current?.snapshot(1200);
    if (!picture) return null;
    const id = projectId.current;
    const project: StudioProject = { id, version: 2, layers };
    try {
      if (scene.own && ownRef.current) Object.assign(project, await ownToProject(ownRef.current.canvas, ownRef.current.own));
      else project.room = scene.id;
      await writeProject(project);
    } catch {
      // без място за стаята картинката пак влиза в „Моята стая“, само че не може да се отвори за промяна
    }
    const first = layers.find((layer) => layer.surface === "floor") ?? layers[0];
    const stored = myRoom.putProjectPreview(id, {
      src: picture.toDataURL("image/jpeg", 0.8), room: scene.label, roomId: scene.own ? undefined : scene.id, floor: first.material.name, floorHref: first.material.href, editable: true,
      materials: layers.map(({ material, surface }) => ({ name: material.name, code: material.code, href: material.href, image: material.image, price: material.price, surface })),
    });
    if (!stored) {
      setNote(t.actions.full);
      return null;
    }
    window.history.replaceState(null, "", `/vizualizator?proekt=${encodeURIComponent(id)}#snimka`);
    setNote(t.actions.saved);
    return id;
  };
  const inquiry = async () => {
    const id = await save();
    if (id) router.push(`/moyata-staya?staya=${encodeURIComponent(id)}&snimka=1#zapitvane`);
  };
  const download = async () => {
    const picture = stage.current?.snapshot(2400);
    if (!picture) return;
    const url = URL.createObjectURL(await canvasBlob(picture, "image/jpeg", 0.9));
    const link = document.createElement("a");
    link.href = url;
    link.download = "m2-moyata-staya.jpg";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /* ───────── изгледът ───────── */

  const list = useMemo(() => {
    const all = materials?.[tab] ?? [];
    const words = query.trim().toLocaleLowerCase("bg").split(/\s+/).filter(Boolean);
    return words.length ? all.filter((m) => words.every((w) => `${m.name} ${m.code}`.toLocaleLowerCase("bg").includes(w))) : all;
  }, [materials, tab, query]);
  const active = layers.find((layer) => layer.id === activeId);
  const activePlaced = active && sceneLike ? layerQuad(sceneLike, active) : null;
  const movable = !!active?.quad && !!activePlaced;
  /** своя снимка: предметът се мести само по свободната стена */
  const onWall = movable && !!scene?.placing;
  const boxDrag = (phase: "start" | "move", dx: number, dy: number) => {
    if (!scene || !active?.quad) return;
    if (phase === "start") {
      dragFrom.current = active.quad;
      return;
    }
    const from = dragFrom.current;
    if (!from) return;
    if (onWall) {
      const a = anchorOf(from);
      const moved = snap(scene, active, layers, active.zoom ?? 1, [a[0] + dx, a[1] + dy]);
      if (moved) patch(active.id, () => moved);
    } else patch(active.id, (layer) => ({ ...layer, quad: keepInside(moveQuad(from, dx, dy), scene.size) }));
  };
  const boxStep = (dx: number, dy: number, big: boolean) => {
    if (!scene || !active?.quad) return;
    const cutout = active.material.cutout;
    if (onWall && scene.placing && cutout && active.surface !== "floor" && active.surface !== "wall") {
      if (!dx) return;
      const taken = takenBy(layers, active);
      const list = freeSpots(scene.placing, active.surface, cutout, active.zoom ?? 1, taken);
      const spot = stepSpot(list, anchorOf(active.quad), dx > 0 ? 1 : -1, big ? 6 : 1);
      if (spot) patch(active.id, (layer) => ({ ...layer, quad: spot.quad, replace: spot.replace }));
      return;
    }
    const step = scene.size[0] * (big ? 0.05 : 0.01);
    patch(active.id, (layer) => (layer.quad ? { ...layer, quad: keepInside(moveQuad(layer.quad, dx * step, dy * step), scene.size) } : layer));
  };
  const resize = (k: number) => {
    if (!scene || !active?.quad) return;
    if (!onWall) {
      patch(active.id, (layer) => (layer.quad ? { ...layer, quad: scaleQuad(layer.quad, k) } : layer));
      return;
    }
    const zoom = Math.min(1.6, Math.max(0.6, (active.zoom ?? 1) * k));
    // от стария размер нататък мястото може вече да не е позволено: тогава остава както е
    const resized = snap(scene, { ...active, replace: false }, layers, zoom);
    if (resized) {
      patch(active.id, () => resized);
      setPlaceNote("");
    } else setPlaceNote(t.work.noSize);
  };
  /** за проверките: каква част от предмета е върху стена, върху прозорец или завеса и върху друга врата */
  const placedOn = (layer: StudioLayer) => {
    const p = scene?.placing;
    if (!p || !layer.quad || !layer.material.cutout) return null;
    return {
      wall: cover(p.masks.wall, p.width, p.height, layer.quad, layer.surface === "fixture" ? p.masks.floor : undefined).on,
      blocked: cover(p.masks.block, p.width, p.height, layer.quad).on,
      door: cover(p.masks.door, p.width, p.height, layer.quad).on,
    };
  };
  const replacing = layers.find((layer) => layer.id === replaceId);
  const applied = new Set(layers.filter((layer) => layer.surface === tab).map((layer) => layer.material.id));
  const onFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void openPhoto(file, layers);
  };
  const leave = () => {
    setPlaceNote("");
    sceneRef.current = null;
    setScene(null);
    ownRef.current = null;
    projectId.current = newId();
    setStatus("");
    setNote("");
    window.history.replaceState(null, "", "/vizualizator");
  };
  /** каква част от снимката е разпозната като под и като стена (за проверките) */
  const coverPart = useMemo(() => (scene?.own ? [coverage(scene.own.masks.floor), coverage(scene.own.masks.wall)] : null), [scene]);
  const brushing = !!own && !!fix && fix.mode !== "corners";
  const tint = own && fix && (brushing || fixOpen) ? { width: own.pixels.width, height: own.pixels.height, data: own.masks[fix.surface] } : null;
  const startBrush = () => {
    setDraft(null);
    setActiveId(null);
    setFix({ surface: tab === "wall" && own && coverage(own.masks.wall) > 0 ? "wall" : "floor", mode: "add" });
  };

  if (noGl) return <p className="vz-message" role="alert">{t.status.noGl} <Link prefetch={false} href={actions.showroom.href} className="m2-text-link">{t.actions.showroom}</Link></p>;

  if (!scene) {
    return (
      <section key="start" id="snimka" className="vz vz-start" aria-busy={!!busy}>
        <div className="vz-own">
          <h2 className="vz-h">{t.start.ownTitle}</h2>
          <p className="vz-lead">{t.start.ownLead}</p>
          <div className="vz-own-actions">
            <label className="btn btn-p vz-file">
              {t.start.upload}
              <input type="file" accept="image/*" onChange={onFile} data-testid="vz-upload" />
            </label>
            <label className="btn btn-o vz-file vz-camera">
              {t.start.camera}
              <input type="file" accept="image/*" capture="environment" onChange={onFile} />
            </label>
          </div>
          <p className="vz-privacy">{t.start.privacy}</p>
          <ul className="vz-tips">{t.start.tips.map((tip) => <li key={tip}>{tip}</li>)}</ul>
        </div>
        <div className="vz-samples">
          <h2 className="vz-h">{t.start.roomsTitle}</h2>
          <p className="vz-lead">{t.start.roomsLead}</p>
          <ul className="vz-rooms">
            {rooms.map((room) => (
              <li key={room.id}>
                <button type="button" className="vz-room" onClick={() => void openRoom(room, layers)} disabled={!!busy} data-room={room.id}>
                  <span className="vz-room-img"><Image src={`${room.base}beauty.jpg`} alt="" fill sizes="(max-width: 900px) 50vw, 320px" /></span>
                  <span className="vz-room-name">{room.label}</span>
                  <span className="vz-room-what">{room.surfaces.map((s) => surfaceLabels[s].toLocaleLowerCase("bg")).join(", ")}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <p className="vz-status" role="status" aria-live="polite">{busy || status}</p>
      </section>
    );
  }

  return (
    <section key="work" id="snimka" className="vz vz-work" data-scene={scene.id} data-auto={own?.auto} data-uncertain={unsure || undefined} data-seg-ms={segMs} data-floor-cover={coverPart?.[0].toFixed(3)} data-wall-cover={coverPart?.[1].toFixed(3)} data-wall-objects={own?.objects} data-wall-light={own?.lights.wall?.mean.toFixed(3)} data-glow={own?.masks.glow ? "" : undefined} data-drawn={items.length} data-pending={layerSources(layers).filter((src) => !images.has(src)).length}>
      <div className="vz-stage-col">
        <StudioStage
          ref={stage}
          scene={scene}
          items={items}
          split={split}
          label={`${scene.label}: ${layers.map((layer) => layer.material.name).join(", ") || t.list.empty}`}
          box={movable && active && activePlaced ? { quad: activePlaced.quad, name: active.material.name, outline: onWall } : null}
          onBoxDrag={boxDrag}
          onBoxStep={boxStep}
          corners={draft}
          onCorners={setDraft}
          brush={fix && fix.mode !== "corners" && own ? { erase: fix.mode === "erase", radius: (brushSize / 100) * Math.max(...scene.size) } : null}
          onStroke={onStroke}
          tint={tint}
          busy={busy}
          onError={() => setNoGl(true)}
        />
        <p className="vz-note vz-approx" data-testid="vz-approx">{t.work.approx}</p>
        {own && (brushing && fix ? (
          <div className="vz-brushbar" data-active="" role="group" aria-label={t.fix.bar}>
            <div className="vz-seg" role="group" aria-label={t.fix.surface}>
              {(["floor", "wall"] as const).map((surface) => (
                <button key={surface} type="button" className="chip" aria-pressed={fix.surface === surface} onClick={() => setFix({ surface, mode: fix.mode })}>{t.fix.which[surface]}</button>
              ))}
            </div>
            <div className="vz-seg" role="group" aria-label={t.fix.mode}>
              <button type="button" className="chip" aria-pressed={fix.mode === "add"} onClick={() => setFix({ surface: fix.surface, mode: "add" })}>{t.fix.add}</button>
              <button type="button" className="chip" aria-pressed={fix.mode === "erase"} onClick={() => setFix({ surface: fix.surface, mode: "erase" })}>{t.fix.erase}</button>
            </div>
            <button type="button" className="chip" onClick={stepBack} disabled={!undoCount}>{t.fix.undo}</button>
            <button type="button" className="btn btn-p vz-btn" onClick={() => setFix(null)}>{t.fix.done}</button>
            <label className="vz-slider vz-brush-size">
              <span>{t.fix.brush}</span>
              <input type="range" min={1} max={10} step={0.5} value={brushSize} onChange={(event) => setBrushSize(Number(event.target.value))} />
            </label>
            <p className="vz-note" data-testid="vz-brush-hint">{t.fix.hint[fix.surface][fix.mode]}</p>
          </div>
        ) : (
          <div className="vz-brushbar" data-testid="vz-fix-tools">
            <p className="vz-note vz-fix-find">{t.fix.find}</p>
            <button type="button" className={doubt ? "btn btn-p vz-btn" : "btn btn-o vz-btn"} onClick={startBrush} data-testid="vz-brush-open">{t.fix.open}</button>
            <button type="button" className="chip" onClick={() => { setFixOpen(true); document.getElementById("vz-fix")?.scrollIntoView({ block: "center" }); }} data-testid="vz-corners-open">{t.fix.openCorners}</button>
          </div>
        ))}
        <div className="vz-under">
          <label className="vz-compare">
            <span>{t.work.compare}</span>
            <input type="range" min={0} max={100} step={1} value={Math.round(split * 100)} onChange={(event) => setSplit(Number(event.target.value) / 100)} aria-describedby="vz-compare-hint" />
          </label>
          <button type="button" className="chip" onClick={leave}>{t.work.otherRoom}</button>
        </div>
        <p id="vz-compare-hint" className="vz-hint">{t.work.compareHint}</p>
        <p className="vz-status" role="status" aria-live="polite">{status}</p>
      </div>

      <div className="vz-panel">
        <div ref={picker} className="vz-picker">
          <div className="vz-tabs" role="group" aria-label={t.work.tabs}>
            {surfaces.map((surface) => (
              <button key={surface} type="button" className="chip" aria-pressed={tab === surface} onClick={() => { setTab(surface); setShown(PAGE); setQuery(""); setReplaceId(null); setPlaceNote(""); }}>
                {surfaceLabels[surface]}
              </button>
            ))}
          </div>
          {replacing && replacing.surface === tab && <p className="vz-note">{t.work.replacing(replacing.material.name)}</p>}
          {placeNote && <p className="vz-note vz-no-place" role="alert" data-testid="vz-no-place">{placeNote}</p>}
          {!available.includes(tab) ? (
            <p className="vz-note">{t.work.notHere[tab]}</p>
          ) : materialsFailed ? (
            <p className="vz-note" role="alert">{t.status.materialsFailed} <button type="button" className="m2-text-link" onClick={retryMaterials}>{t.status.retry}</button></p>
          ) : !materials ? (
            <p className="vz-note">{t.work.loading}</p>
          ) : !materials[tab].length ? (
            <p className="vz-note">{t.work.emptyType[tab]}</p>
          ) : (
            <>
              <label className="vz-search">
                <span>{t.work.search}</span>
                <input className="field" type="search" value={query} onChange={(event) => { setQuery(event.target.value); setShown(PAGE); }} />
              </label>
              <p className="vz-count">{list.length ? t.work.count(list.length) : t.work.none}</p>
              <ul className="vz-list" data-surface={tab}>
                {list.slice(0, shown).map((material) => (
                  <li key={material.id}>
                    <button type="button" className="vz-item" aria-pressed={applied.has(material.id)} onClick={() => choose(tab, material)} data-material={material.id}>
                      <span className="vz-thumb" data-cutout={material.cutout ? "" : undefined}><Image src={material.image} alt="" fill sizes="120px" /></span>
                      <span className="vz-item-name">{material.name}</span>
                      {material.size && <span className="vz-item-size">{material.size}</span>}
                    </button>
                  </li>
                ))}
              </ul>
              {list.length > shown && <button type="button" className="chip vz-more" onClick={() => setShown((n) => n + PAGE)}>{t.work.more}</button>}
            </>
          )}
        </div>

        {active && (
          <div className="vz-options" aria-label={active.material.name}>
            <p className="vz-options-name">{active.material.name}</p>
            {(active.surface === "floor" || active.surface === "wall") && (
              <div className="vz-row">
                <button type="button" className="chip" onClick={() => patch(active.id, (layer) => ({ ...layer, rotation: ((layer.rotation ?? 0) + 45) % 180 }))} data-testid="vz-rotate">{t.options.rotate}</button>
                <button type="button" className="chip" onClick={() => patch(active.id, (layer) => ({ ...layer, seed: (layer.seed ?? 1) + 1 }))}>{t.options.shuffle}</button>
              </div>
            )}
            {active.surface === "floor" && (active.material.laying?.patterns.length ?? 0) > 1 && (
              <div className="vz-row" role="group" aria-label={t.options.pattern}>
                <span className="vz-row-label">{t.options.pattern}</span>
                {active.material.laying?.patterns.map((pattern) => (
                  <button key={pattern} type="button" className="chip" aria-pressed={(active.pattern ?? active.material.laying?.patterns[0]) === pattern} onClick={() => patch(active.id, (layer) => ({ ...layer, pattern }))}>{t.options.patterns[pattern]}</button>
                ))}
              </div>
            )}
            {active.surface === "floor" && active.material.laying?.assumedSize === "default" && <p className="vz-note" data-testid="vz-assumed-size">{t.options.assumedSize}</p>}
            {active.material.tile?.sample && <p className="vz-note">{t.work.sample}</p>}
            {active.material.cutout?.set && <p className="vz-note" data-testid="vz-set">{t.work.set}</p>}
            {movable && (
              <>
                {!active.replace && (
                  <div className="vz-row">
                    <span className="vz-row-label">{t.options.size}</span>
                    <button type="button" className="chip vz-step" aria-label={t.options.smaller} onClick={() => resize(1 / 1.08)}>−</button>
                    <button type="button" className="chip vz-step" aria-label={t.options.bigger} onClick={() => resize(1.08)}>+</button>
                  </div>
                )}
                <p className="vz-note">{active.replace ? t.work.onDoor : onWall ? t.work.onWall : t.work.approximate}</p>
              </>
            )}
          </div>
        )}

        {own && (
          <details className="vz-fix" id="vz-fix" open={fixOpen} onToggle={(event) => { const open = event.currentTarget.open; setFixOpen(open); if (!open && fix?.mode === "corners") { setFix(null); setDraft(null); } }}>
            <summary>{t.fix.title}</summary>
            <p className="vz-note">{t.fix.lead}</p>
            {draft ? (
              <div className="vz-corners">
                <p className="vz-note">{t.fix.cornersLead}</p>
                <div className="vz-row">
                  <label className="vz-dim"><span>{t.fix.width}</span><input className="field" inputMode="decimal" value={dims.a} onChange={(event) => setDims({ ...dims, a: event.target.value })} /></label>
                  <label className="vz-dim"><span>{t.fix.depth}</span><input className="field" inputMode="decimal" value={dims.b} onChange={(event) => setDims({ ...dims, b: event.target.value })} /></label>
                </div>
                <div className="vz-row">
                  <button type="button" className="btn btn-p vz-btn" onClick={applyCorners}>{t.fix.apply}</button>
                  <button type="button" className="chip" onClick={() => { setDraft(null); setFix(null); }}>{t.fix.cancel}</button>
                </div>
              </div>
            ) : (
              <div className="vz-row">
                <button type="button" className="chip" onClick={() => { setFix({ surface: "floor", mode: "corners" }); setDraft(own.floorQuad?.quad ?? seedQuad(own.pixels.width, own.pixels.height)); }}>{t.fix.corners}</button>
                <button type="button" className="chip" onClick={again}>{t.fix.again}</button>
              </div>
            )}
            <label className="vz-slider">
              <span>{t.options.scale}</span>
              <input type="range" min={-10} max={10} step={1} defaultValue={Math.round(Math.log2(own.scale) * 10)} onChange={(event) => { ownRef.current!.own.scale = 2 ** (Number(event.target.value) / 10); rebuildSoon(); }} />
            </label>
            {!own.floorQuad && (
              <label className="vz-slider">
                <span>{t.options.horizon}</span>
                <input type="range" min={2} max={70} step={1} defaultValue={Math.round(Math.min(0.7, Math.max(0.02, horizonOf(own))) * 100)} onChange={(event) => { const current = ownRef.current!.own; current.camera = withHorizon(current, Number(event.target.value) / 100); rebuildSoon(); }} />
              </label>
            )}
          </details>
        )}

        <div className="vz-chosen">
          <h2 className="vz-h vz-h-small">{t.list.title}</h2>
          {!layers.length ? (
            <p className="vz-note">{t.list.empty}</p>
          ) : (
            <ul className="vz-layers">
              {layers.map((layer) => {
                const on = placedOn(layer);
                return (
                <li
                  key={layer.id} className="vz-layer" data-active={layer.id === activeId ? "" : undefined} data-surface={layer.surface}
                  data-quad={on && layer.quad ? layer.quad.map((c) => c.map((v) => Math.round(v)).join(",")).join(" ") : undefined}
                  data-on-wall={on?.wall.toFixed(3)} data-on-blocked={on?.blocked.toFixed(3)} data-on-door={on?.door.toFixed(3)} data-replace={layer.replace ? "" : undefined}
                >
                  <button type="button" className="vz-layer-main" onClick={() => { setActiveId(layer.id); setTab(layer.surface); setQuery(""); }}>
                    <span className="vz-thumb vz-thumb-small" data-cutout={layer.material.cutout ? "" : undefined}><Image src={layer.material.image} alt="" fill sizes="64px" /></span>
                    <span className="vz-layer-text">
                      <span className="vz-layer-kind">{surfaceLabels[layer.surface]}</span>
                      <span className="vz-layer-name">{layer.material.name}</span>
                      <span className="vz-layer-price">{layer.material.price ?? t.list.priceAsk}</span>
                    </span>
                  </button>
                  <div className="vz-layer-actions">
                    <button type="button" className="vz-link" onClick={() => startReplace(layer)}>{t.list.replace}</button>
                    <button type="button" className="vz-link" onClick={() => remove(layer.id)}>{t.list.remove}</button>
                    <Link href={layer.material.href} className="vz-link" prefetch={false}>{t.list.view}</Link>
                    <HeartButton variant="link" product={{ variantId: layer.material.id, name: layer.material.name, code: layer.material.code, href: layer.material.href, image: layer.material.image }} />
                  </div>
                </li>
                );
              })}
            </ul>
          )}
          <div className="vz-actions">
            <button type="button" className="btn btn-p vz-btn" onClick={() => void inquiry()} disabled={!layers.length}>{t.actions.inquiry}</button>
            <button type="button" className="btn btn-o vz-btn" onClick={() => void save()} disabled={!layers.length}>{t.actions.save}</button>
            <button type="button" className="chip" onClick={() => void download()}>{t.actions.download}</button>
          </div>
          <p className="vz-note" role="status" aria-live="polite">{note}</p>
        </div>
      </div>
    </section>
  );
}
