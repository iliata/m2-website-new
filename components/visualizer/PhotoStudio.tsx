"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowIcon } from "@/components/icons";
import { myRoom } from "@/lib/my-room";
import type { Pt } from "@/lib/visualizer/homography";
import { compositeLayer, decodeImage, materialPixels, preparePhoto, validCorners } from "@/lib/visualizer/studio-render";
import { surfaceLabels, type StudioLayer, type StudioMaterial, type Surface } from "@/lib/visualizer/studio-types";

const surfaces = Object.keys(surfaceLabels) as Surface[];
const example = "/visualizer/rooms/kuhnya/beauty.jpg";
const maxPhoto = 20 * 1024 * 1024;
const positionLabels = ["горе вляво", "горе вдясно", "долу вдясно", "долу вляво"];

export function PhotoStudio({ materials, initialMaterial }: {
  materials: Record<Surface, StudioMaterial[]>;
  initialMaterial?: string;
}) {
  const initialSurface = surfaces.find((type) => materials[type].some((item) => item.id === initialMaterial));
  const [surface, setSurface] = useState<Surface>(initialSurface ?? "floor");
  const [selectedId, setSelectedId] = useState(initialMaterial ?? "");
  const [photo, setPhoto] = useState<HTMLCanvasElement>();
  const [layers, setLayers] = useState<StudioLayer[]>([]);
  const [points, setPoints] = useState<Pt[]>([]);
  const [editing, setEditing] = useState<string>();
  const [before, setBefore] = useState(false);
  const [saved, setSaved] = useState<string | false>(false);
  const [loading, setLoading] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState("");
  const [renderError, setRenderError] = useState(false);
  const [search, setSearch] = useState("");
  const [cursor, setCursor] = useState<Pt>([.2, .2]);
  const [keyboard, setKeyboard] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLCanvasElement>(null);


  const choices = materials[surface];
  const material = choices.find((item) => item.id === selectedId) ?? choices[0];
  const visible = choices.filter((item) => item.name.toLocaleLowerCase("bg").includes(search.trim().toLocaleLowerCase("bg")));

  useEffect(() => {
    const canvas = stage.current;
    if (!canvas || !photo) return;
    let cancelled = false;
    canvas.width = photo.width;
    canvas.height = photo.height;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const original = photo.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, photo.width, photo.height);
    if (before || !layers.length) {
      context.putImageData(original, 0, 0);
      return;
    }
    const output = context.createImageData(original.width, original.height);
    output.data.set(original.data);
    Promise.all(layers.map((layer) => materialPixels(layer.material).then(
      (texture) => ({ layer, texture }),
      () => ({ layer, texture: null }),
    ))).then((entries) => {
      if (cancelled) return;
      let failed = false;
      for (const { layer, texture } of entries) {
        try {
          if (!texture) throw new Error("Missing texture");
          compositeLayer(output, original, layer.points, texture, layer.material);
        } catch {
          failed = true;
        }
      }
      context.putImageData(output, 0, 0);
      setRenderError(failed);
      setRendering(false);
    });
    return () => { cancelled = true; };
  }, [before, layers, photo]);

  async function loadPhoto(source: string) {
    setLoading(true);
    setError("");
    try {
      const canvas = preparePhoto(await decodeImage(source));
      setPhoto(canvas);
      setLayers([]);
      setPoints([]);
      setEditing(undefined);
      setBefore(false);
      setSaved(false);
      setRendering(false);
      setRenderError(false);
    } catch {
      setError("Снимката не се отвори. Изберете JPG, PNG или WebP.");
    } finally {
      setLoading(false);
    }
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > maxPhoto) {
      setError("Снимката е над 20 MB. Изберете по-малък файл.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Изберете снимка във формат JPG, PNG или WebP.");
      return;
    }
    const source = URL.createObjectURL(file);
    try {
      await loadPhoto(source);
    } finally {
      URL.revokeObjectURL(source);
    }
  }

  function addPoint(point: Pt) {
    if (before || points.length >= 4) return;
    setError("");
    setPoints([...points, point]);
  }

  function stageClick(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    setKeyboard(false);
    addPoint([(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height]);
  }

  function moveCursor(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setKeyboard(true);
      addPoint(cursor);
      return;
    }
    const changes: Record<string, Pt> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const delta = changes[event.key];
    if (!delta) return;
    event.preventDefault();
    setKeyboard(true);
    const step = event.shiftKey ? .05 : .01;
    setCursor(([x, y]) => [Math.max(0, Math.min(1, x + delta[0] * step)), Math.max(0, Math.min(1, y + delta[1] * step))]);
  }

  function startRender(next: StudioLayer[]) {
    setRenderError(false);
    setRendering(next.length > 0);
    setLayers(next);
    setBefore(false);
    setSaved(false);
  }

  function apply() {
    if (!material) return;
    if (!validCorners(points)) {
      setError("Посочете четирите ъгъла по ред, за да очертаете повърхността.");
      return;
    }
    const next = { id: editing ?? String(Date.now()), points, material };
    if (editing) startRender(layers.map((layer) => layer.id === editing ? next : layer));
    else startRender([...layers, next].sort((a, b) => surfaces.indexOf(a.material.kind) - surfaces.indexOf(b.material.kind)));
    setEditing(undefined);
    setPoints([]);
    setError("");
  }

  function editLayer(layer: StudioLayer) {
    setEditing(layer.id);
    setSurface(layer.material.kind);
    setPoints(layer.points);
    setSelectedId(layer.material.id);
    setSearch("");
    setBefore(false);
    setError("");
  }

  function chooseSurface(value: Surface) {
    setSurface(value);
    setSelectedId("");
    setSearch("");
    setEditing(undefined);
    setPoints([]);
    setBefore(false);
    setError("");
  }

  function save() {
    if (!stage.current || !layers.length || before || rendering || renderError) return;
    try {
      const products = [...new Map(layers.map(({ material }) => [material.id, { name: material.name, code: material.code, href: material.href }])).values()];
      const ok = myRoom.addPicture({
        src: stage.current.toDataURL("image/jpeg", .83),
        room: "Визуализатор · моята снимка",
        floor: products.map(({ name }) => name).join(" · "),
        materials: products,
      });
      setSaved(ok);
      setError(ok ? "" : "Мястото за запазени снимки е запълнено. Освободете място в „Моята стая“ и опитайте отново.");
    } catch {
      setError("Снимката не можа да се запази. Опитайте отново.");
    }
  }

  return <section className="m2-photo-studio" id="snimka" aria-labelledby="own-picture-title">
    <div className="m2-studio-toolbar">
      <div><h2 id="own-picture-title">Ваша снимка</h2><p>Снимката се обработва на устройството ви.</p></div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Изберете снимка" onChange={upload} disabled={loading} tabIndex={-1} />
      <button type="button" className="btn btn-p" onClick={() => input.current?.click()} disabled={loading}>{photo ? "Сменете снимката" : "Качете снимка"}</button>
    </div>
    {!photo ? <div className="m2-studio-empty">
      <div>
        <h3>Как би изглеждал ремонтът?</h3>
        <p>Качете снимка на стаята, отбележете зоната и изберете материал от каталога.</p>
        <button type="button" className="m2-text-link" disabled={loading} onClick={() => loadPhoto(example)}>Опитайте с примерна кухня <ArrowIcon /></button>
      </div>
          <Image src={example} alt="Примерна кухня със светъл под" fill loading="eager" sizes="(max-width: 720px) 100vw, 65vw" />
    </div> : <div className="m2-studio-workbench">
      <div className="m2-stage-column">
        <p id="m2-stage-instructions" className="m2-stage-instructions" aria-live="polite">
          {before ? "Оригинална снимка" : points.length === 4 ? "Изберете продукт и натиснете „Приложете“." : `Посочете ъгъл ${points.length + 1} от 4 (${positionLabels[points.length]}).`}
        </p>
        <div className="m2-stage" style={{ aspectRatio: photo.width / photo.height }}>
          <canvas ref={stage} role="img" aria-label="Преглед на стаята" />
          <button type="button" className="m2-stage-overlay" aria-label="Отбележете ъглите на повърхността" aria-describedby="m2-stage-instructions m2-keyboard-hint" onPointerDown={stageClick} onKeyDown={moveCursor}>
            {!before && points.map(([x, y], i) => <span className="m2-point" key={i} style={{ left: `${100 * x}%`, top: `${100 * y}%` }} aria-hidden="true">{i + 1}</span>)}
            {!before && keyboard && <span className="m2-stage-cursor" style={{ left: `${100 * cursor[0]}%`, top: `${100 * cursor[1]}%` }} aria-hidden="true" />}
          </button>
          <p id="m2-keyboard-hint" className="sr-only">С клавишите със стрелки преместете маркера. С Enter отбележете ъгъл.</p>
        </div>
        <div className="m2-canvas-tools">
          <button type="button" className="m2-text-link" disabled={points.length === 0 || before} onClick={() => setPoints(points.slice(0, -1))}>Върнете последната точка</button>
          <button type="button" className="m2-text-link" disabled={rendering || layers.length === 0} aria-pressed={before} onClick={() => { if (before) setRendering(true); setBefore(!before); }}>{before ? "Покажете проекта" : "Покажете оригинала"}</button>
        </div>
        {layers.length > 0 && <div className="m2-layer-list" aria-label="Приложени продукти">
          <h3>Във вашата стая</h3>
          {layers.map((layer) => <div key={layer.id} className="m2-layer">
            <Link href={layer.material.href}><strong>{surfaceLabels[layer.material.kind]}</strong> · {layer.material.name}</Link>
            <button type="button" onClick={() => editLayer(layer)}>Редактирайте</button>
            <button type="button" onClick={() => {
              startRender(layers.filter((item) => item.id !== layer.id));
              if (editing === layer.id) chooseSurface(surface);
            }}>Премахнете</button>
          </div>)}
        </div>}
      </div>
      <div className="m2-studio-controls">
        <h3>{editing ? "Променете повърхността" : "Какво искате да смените?"}</h3>
        <div className="m2-surface-tabs" aria-label="Повърхност">
          {surfaces.map((kind) => <button key={kind} aria-pressed={surface === kind} type="button" onClick={() => chooseSurface(kind)}>{surfaceLabels[kind]}</button>)}
        </div>
        <label className="m2-studio-search">Материал или модел<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Потърсете сред мострите" /></label>
        <div className="m2-samples" aria-label="Изберете продукт">
          {visible.map((item) => <button type="button" key={item.id} aria-pressed={material?.id === item.id} title={item.name} onClick={() => setSelectedId(item.id)}>
            <span className="m2-sample-img"><Image src={item.image} alt="" fill sizes="75px" /></span>
            <span>{item.name}</span>
          </button>)}
          {!visible.length && <p>Няма мостри за това търсене.</p>}
        </div>
        {material && <div className="m2-selected-material">
          <Link href={material.href}>{material.name} <span aria-hidden="true">↗</span></Link>
          <p>{material.price ?? "Цена при запитване"}</p>
        </div>}
        <button type="button" className="btn btn-p" disabled={!material || points.length !== 4 || before || rendering} onClick={apply}>{rendering ? "Обновява се…" : "Приложете"}</button>
        <p className="m2-studio-note">Визуализацията е ориентир. Вижте точния цвят и текстура в шоурума.</p>
      </div>
    </div>}
    {(error || renderError) && <p className="m2-studio-error" role="alert">{error || "Някоя мостра не се зареди. Изберете друг продукт или приложете отново."}</p>}
    {photo && <div className="m2-save-row">
      <button className="btn btn-p" type="button" disabled={!layers.length || before || !!saved || rendering || renderError} onClick={save}>{saved ? "Стаята е запазена" : "Запазете стаята"}</button>
      {saved && <Link className="m2-text-link" href={`/moyata-staya?staya=${saved}#zapitvane`}>Запитване за оферта <ArrowIcon /></Link>}
    </div>}
  </section>;
}
