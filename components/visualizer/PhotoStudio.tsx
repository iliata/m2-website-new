"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type MouseEvent } from "react";
import { ArrowIcon } from "@/components/icons";
import { myRoom } from "@/lib/my-room";
import type { Pt } from "@/lib/visualizer/homography";
import { studioPresets } from "@/lib/visualizer/studio-presets";
import { surfaceLabels, type StudioLayer, type StudioMaterial, type Surface } from "@/lib/visualizer/studio-types";
import "@/styles/material-catalog.css";

const surfaces = Object.keys(surfaceLabels) as Surface[];
const maxPhoto = 20 * 1024 * 1024;
const positionLabels = ["горе вляво", "горе вдясно", "долу вдясно", "долу вляво"];
const samplePage = 12;
const sample = studioPresets[0];
type Materials = Record<Surface, StudioMaterial[]>;
type Scene = { source: Blob; template?: string; photo: ImageData; mask?: ImageData };
type Preset = (typeof studioPresets)[number];

async function prepare(source: Blob, template?: string): Promise<Scene> {
  const { decodeImage, preparePhoto, makeCanvas } = await import("@/lib/visualizer/studio-render");
  const url = URL.createObjectURL(source);
  try {
    const canvas = preparePhoto(await decodeImage(url));
    const photo = canvas.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, canvas.width, canvas.height);
    const maskUrl = studioPresets.find((item) => item.id === template)?.mask;
    let mask: ImageData | undefined;
    if (maskUrl) {
      const image = await decodeImage(maskUrl);
      const canvas = makeCanvas(photo.width, photo.height);
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(image, 0, 0, photo.width, photo.height);
      mask = ctx.getImageData(0, 0, photo.width, photo.height);
    }
    return { source, template, photo, mask };
  } finally { URL.revokeObjectURL(url); }
}

async function loadMaterials(id?: string): Promise<Materials> {
  const response = await fetch(id ? `/api/materiali?material=${encodeURIComponent(id)}` : "/api/materiali");
  if (!response.ok) throw new Error("Materials unavailable");
  return response.json();
}

async function paint(scene: Scene, layers: StudioLayer[]) {
  if (!layers.length) return undefined;
  const { renderProject } = await import("@/lib/visualizer/studio-composite");
  return renderProject(scene.photo, layers, scene.mask);
}

export function PhotoStudio({ initialMaterial, projectId }: { initialMaterial?: string; projectId?: string }) {
  const router = useRouter();
  const [materials, setMaterials] = useState<Materials>();
  const [surface, setSurface] = useState<Surface>("floor");
  const [selectedId, setSelectedId] = useState("");
  const [scene, setScene] = useState<Scene>();
  const [rendered, setRendered] = useState<ImageData>();
  const [layers, setLayers] = useState<StudioLayer[]>([]);
  const [points, setPoints] = useState<Pt[]>([]);
  const [editing, setEditing] = useState<string>();
  const [before, setBefore] = useState(false);
  const [savedId, setSavedId] = useState<string>();
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(!!projectId);
  const [rendering, setRendering] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(samplePage);
  const [cursor, setCursor] = useState<Pt>([.2, .2]);
  const [keyboard, setKeyboard] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const stage = useRef<HTMLCanvasElement>(null);
  const zone = useRef<HTMLButtonElement>(null);

  const choices = materials?.[surface] ?? [];
  const editedLayer = layers.find((layer) => layer.id === editing);
  const material = choices.find((item) => item.id === selectedId)
    ?? (editedLayer?.material.id === selectedId ? editedLayer.material : undefined) ?? choices[0];
  const visible = choices.filter((item) => item.name.toLocaleLowerCase("bg").includes(search.trim().toLocaleLowerCase("bg")));
  const preset = studioPresets.find((item) => item.id === scene?.template);

  useEffect(() => {
    const canvas = stage.current;
    const frame = before ? scene?.photo : rendered ?? scene?.photo;
    if (!canvas || !frame) return;
    if (canvas.width !== frame.width) canvas.width = frame.width;
    if (canvas.height !== frame.height) canvas.height = frame.height;
    canvas.getContext("2d")?.putImageData(frame, 0, 0);
  }, [before, rendered, scene]);

  useEffect(() => {
    if (!projectId) return;
    let alive = true;
    async function reopen() {
      try {
        const { readProject } = await import("@/lib/visualizer/projects");
        const project = await readProject(projectId!);
        if (!project) throw new Error("Project not found");
        const [prepared, options] = await Promise.all([prepare(project.source, project.template), loadMaterials(initialMaterial)]);
        const output = await paint(prepared, project.layers);
        if (!alive) return;
        const layer = project.layers.at(0);
        setScene(prepared);
        setMaterials(options);
        setLayers(project.layers);
        setRendered(output);
        setSavedId(project.id);
        setSurface(layer?.material.kind ?? "floor");
        setEditing(layer?.id);
        setSelectedId(layer?.material.id ?? "");
        setPoints(layer?.points ?? []);
      } catch {
        if (alive) setError("Стаята не се отвори. Запазените проекти са достъпни в браузъра, в който са създадени.");
      } finally {
        if (alive) setLoading(false);
      }
    }
    void reopen();
    return () => { alive = false; };
  }, [initialMaterial, projectId]);

  async function loadPhoto(source: Promise<Blob> | Blob, template?: Preset) {
    setLoading(true);
    setError("");
    try {
      const settings = materials ? Promise.resolve(materials) : loadMaterials(initialMaterial);
      const [prepared, options] = await Promise.all([Promise.resolve(source).then((blob) => prepare(blob, template?.id)), settings]);
      const firstSurface = surfaces.find((type) => options[type].some((item) => item.id === initialMaterial)) ?? "floor";
      setScene(prepared);
      setMaterials(options);
      setLayers([]);
      setRendered(undefined);
      setSurface(firstSurface);
      setSelectedId(initialMaterial ?? "");
      setPoints(template?.zones[firstSurface] ?? []);
      setEditing(undefined);
      setBefore(false);
      setSavedId(undefined);
      setDirty(false);
      setSearch("");
      setLimit(samplePage);
    } catch {
      setError("Снимката или мострите не се заредиха. Опитайте отново с JPG, PNG или WebP.");
    } finally { setLoading(false); }
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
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
    void loadPhoto(file);
  }

  function addPoint(point: Pt) {
    if (before || rendering || points.length >= 4) return;
    setError("");
    setPoints([...points, point]);
  }

  function stageClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0) return;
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

  async function commit(next: StudioLayer[]) {
    if (!scene || rendering) return false;
    setRendering(true);
    setError("");
    try {
      const output = await paint(scene, next);
      setLayers(next);
      setRendered(output);
      setBefore(false);
      setDirty(true);
      return true;
    } catch {
      setError("Мострата не се приложи. Предишният изглед е запазен. Опитайте отново или изберете друга.");
      return false;
    } finally { setRendering(false); }
  }

  async function apply() {
    if (!material) return;
    const { validCorners } = await import("@/lib/visualizer/studio-render");
    if (!validCorners(points)) {
      setError("Посочете четирите ъгъла по ред. После натиснете „Приложете“.");
      zone.current?.focus();
      return;
    }
    const next = { id: editing ?? newId(), points, material };
    const updated = editing ? layers.map((layer) => layer.id === editing ? next : layer) : [...layers, next];
    updated.sort((a, b) => surfaces.indexOf(a.material.kind) - surfaces.indexOf(b.material.kind));
    if (await commit(updated)) setEditing(next.id);
  }

  function editLayer(layer: StudioLayer) {
    setEditing(layer.id);
    setSurface(layer.material.kind);
    setPoints(layer.points);
    setSelectedId(layer.material.id);
    setSearch("");
    setLimit(samplePage);
    setBefore(false);
    setError("");
  }

  function chooseSurface(value: Surface) {
    const existing = layers.findLast((layer) => layer.material.kind === value);
    if (existing) { editLayer(existing); return; }
    setSurface(value);
    setSelectedId("");
    setSearch("");
    setLimit(samplePage);
    setEditing(undefined);
    setPoints(preset?.zones[value] ?? []);
    setBefore(false);
    setError("");
  }

  async function save(forInquiry = false) {
    if (!scene || !stage.current || !rendered || before || rendering || saving) return;
    setSaving(true);
    setError("");
    try {
      const { writeProject } = await import("@/lib/visualizer/projects");
      const products = [...new Map(layers.map(({ material }) => [material.id, { name: material.name, code: material.code, href: material.href, image: material.image, price: material.price }])).values()];
      const id = savedId ?? newId();
      await writeProject({ id, source: scene.source, template: scene.template, layers });
      const success = myRoom.putProjectPreview(id, {
        src: stage.current.toDataURL("image/jpeg", .79),
        room: preset?.label ?? "Моята снимка",
        floor: products.map(({ name }) => name).join(" · "),
        materials: products,
        editable: true,
      });
      if (!success) {
        if (!savedId) {
          const { deleteProject } = await import("@/lib/visualizer/projects");
          await deleteProject(id);
        }
        throw new Error("Storage is full");
      }
      setSavedId(id);
      setDirty(false);
      if (forInquiry) router.push(`/moyata-staya?staya=${id}&snimka=1#zapitvane`);
    } catch {
      setError("Проектът не се запази. Проверете свободното място в браузъра и опитайте отново.");
    } finally { setSaving(false); }
  }

  return <section className="m2-photo-studio" id="snimka" aria-labelledby="own-picture-title">
    <div className="m2-studio-toolbar">
      <div><h2 id="own-picture-title">{preset?.label ?? "Ваша снимка"}</h2><p>{loading ? "Зареждаме стаята и мострите…" : "Снимката се обработва на устройството ви."}</p></div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Изберете снимка" onChange={upload} disabled={loading || rendering || saving} tabIndex={-1} />
      <button type="button" className="btn btn-p" onClick={() => input.current?.click()} disabled={loading || rendering || saving}>{scene ? "Сменете снимката" : "Качете снимка"}</button>
    </div>
    {!scene ? <div className="m2-studio-empty">
      <div>
        <h3>Как би изглеждал ремонтът?</h3>
        <p>Качете снимка или отворете стая с предварително очертани зони.</p>
        <div className="studio-presets">
          {studioPresets.map((template) => <button key={template.id} type="button" className="m2-text-link" disabled={loading} onClick={() => {
            void loadPhoto(fetch(template.image).then((response) => {
              if (!response.ok) throw new Error("Room unavailable");
              return response.blob();
            }), template);
          }}>{template.label === "Кухня" ? "Примерна кухня" : template.label} <ArrowIcon /></button>)}
        </div>
      </div>
      <Image src={sample.image} alt="Примерна кухня със светъл под" fill loading="eager" sizes="(max-width: 720px) 100vw, 65vw" />
    </div> : <div className="m2-studio-workbench">
      <div className="m2-stage-column">
        <p id="m2-stage-instructions" className="m2-stage-instructions" aria-live="polite">
          {before ? "Оригинална снимка" : points.length === 4 ? "Зоната е готова. Изберете мостра и натиснете „Приложете“." : `Посочете ъгъл ${points.length + 1} от 4 (${positionLabels[points.length]}).`}
        </p>
        <div className="m2-stage" style={{ aspectRatio: scene.photo.width / scene.photo.height }}>
          <canvas ref={stage} role="img" aria-label="Преглед на стаята" />
          <button ref={zone} type="button" className="m2-stage-overlay" aria-label="Отбележете ъглите на повърхността" aria-describedby="m2-stage-instructions m2-keyboard-hint" onClick={stageClick} onKeyDown={moveCursor}>
            {!before && points.map(([x, y], i) => <span className="m2-point" key={i} style={{ left: `${100 * x}%`, top: `${100 * y}%` }} aria-hidden="true">{i + 1}</span>)}
            {!before && keyboard && <span className="m2-stage-cursor" style={{ left: `${100 * cursor[0]}%`, top: `${100 * cursor[1]}%` }} aria-hidden="true" />}
          </button>
          <p id="m2-keyboard-hint" className="sr-only">С клавишите със стрелки преместете маркера. С Enter отбележете ъгъл.</p>
        </div>
        <div className="m2-canvas-tools">
          <button type="button" className="m2-text-link" disabled={!points.length || before || rendering} onClick={() => setPoints(points.slice(0, -1))}>Върнете последната точка</button>
          <button type="button" className="m2-text-link" disabled={before || rendering} onClick={() => setPoints([])}>Очертайте отново</button>
          <button type="button" className="m2-text-link" disabled={rendering || !layers.length} aria-pressed={before} onClick={() => setBefore(!before)}>{before ? "Покажете проекта" : "Покажете оригинала"}</button>
        </div>
        {layers.length > 0 && <div className="m2-layer-list" aria-label="Приложени продукти">
          <h3>Във вашата стая</h3>
          {layers.map(({ id, material }) => <article key={id} className="m2-layer studio-project-item">
            <Link prefetch={false} href={material.href} className="studio-project-product">
              <span className="m2-sample-img"><Image src={material.image} alt="" fill sizes="64px" /></span>
              <span><strong>{surfaceLabels[material.kind]} · {material.name}</strong><small>{material.price ?? "Цена при запитване"}</small></span>
            </Link>
            <button type="button" disabled={rendering} onClick={() => {
              const layer = layers.find((item) => item.id === id);
              if (layer) editLayer(layer);
            }}>Сменете</button>
            <button type="button" disabled={rendering} onClick={async () => {
              if (await commit(layers.filter((item) => item.id !== id)) && editing === id) {
                setEditing(undefined);
                setPoints(preset?.zones[material.kind] ?? []);
              }
            }}>Премахнете</button>
          </article>)}
        </div>}
      </div>
      <div className="m2-studio-controls">
        <h3>{editing ? "Променете материала" : "Какво искате да смените?"}</h3>
        <div className="m2-surface-tabs" role="group" aria-label="Повърхност">
          {surfaces.map((kind) => <button key={kind} aria-pressed={surface === kind} type="button" disabled={rendering} onClick={() => chooseSurface(kind)}>{surfaceLabels[kind]}</button>)}
        </div>
        <label className="m2-studio-search">Материал или модел<input value={search} onChange={(event) => { setSearch(event.target.value); setLimit(samplePage); }} placeholder="Потърсете сред мострите" /></label>
        <div className="m2-samples" role="group" aria-label="Изберете продукт">
          {visible.slice(0, limit).map((item) => <button type="button" key={item.id} aria-pressed={material?.id === item.id} title={item.name} disabled={rendering} onClick={() => setSelectedId(item.id)}>
            <span className="m2-sample-img"><Image src={item.image} alt="" fill sizes="75px" /></span><span>{item.name}</span>
          </button>)}
          {!visible.length && <p>Няма мостри за това търсене.</p>}
        </div>
        {visible.length > limit && <button type="button" className="m2-text-link" onClick={() => setLimit((value) => value + samplePage)}>Още мостри</button>}
        {material && <div className="m2-selected-material">
          <Link prefetch={false} href={material.href}>{material.name} <span aria-hidden="true">↗</span></Link>
          <p>{material.price ?? "Цена при запитване"}</p>
        </div>}
        <button type="button" className="btn btn-p" disabled={!material || before || rendering} onClick={() => void apply()}>{rendering ? "Прилагаме…" : "Приложете"}</button>
        <p className="m2-studio-note">Визуализацията е ориентир. Вижте точния цвят и текстура в шоурума.</p>
      </div>
    </div>}
    {error && <p className="m2-studio-error" role="alert">{error}</p>}
    {scene && <div className="m2-save-row">
      <button className="btn btn-p" type="button" disabled={!layers.length || before || rendering || saving || (!!savedId && !dirty)} onClick={() => void save()}>{savedId && !dirty ? "Стаята е запазена" : "Запазете стаята"}</button>
      <button className="btn btn-o" type="button" disabled={!layers.length || before || rendering || saving} onClick={() => void save(true)}>Запитване за всичко със снимка</button>
    </div>}
  </section>;
}

function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}
