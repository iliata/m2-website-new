"use client";
/* eslint-disable react-hooks/immutability -- three.js работи с промяна на място: камерата, материалите и сцената се настройват направо върху обектите му */
/**
 * 3D сцената на къщата (Фаза 5): моделът от Blender, светлината, камерата и смяната на пода.
 * Зарежда се отделно от страницата (HouseBlock я вика едва когато секцията наближи екрана).
 * Всички стойности на сцената са в lib/house3d/scene.ts; тук няма цветове и размери.
 */
import { OrbitControls } from "@react-three/drei";
import { Canvas, type ThreeEvent, useFrame, useLoader, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Color, type DirectionalLight, MathUtils, type Mesh, type MeshStandardMaterial, type Object3D, PMREMGenerator, type PerspectiveCamera, type Texture, TextureLoader, Vector3 } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { rooms, type RoomId } from "@/content/rooms";
import { plankMaterial, prepareAtlas } from "@/lib/house3d/plank-material";
import { CAMERA, DPR, HOUSE_MODEL, LIGHTS, PLANK_ANGLE, PLANK_SEED, SNAPSHOT } from "@/lib/house3d/scene";
import type { HouseFloor, HouseRoomBox } from "@/lib/house3d/types";
import houseInfo from "@/public/house/house.json";

const BOXES = houseInfo.rooms as Record<RoomId, HouseRoomBox>;
const rad = MathUtils.degToRad;

export interface HouseApi {
  /** картинка на това, което се вижда (JPEG като data: адрес) */
  snapshot(): string | null;
}

export interface HouseCanvasProps {
  room: RoomId;
  zoomed: boolean;
  /** избраният под за всяка стая (празно = както е в модела) */
  floors: Partial<Record<RoomId, HouseFloor>>;
  /** лека сцена (телефон): без сенки на живо, по-малко пиксели */
  light: boolean;
  reducedMotion: boolean;
  /** точките върху къщата: сцената ги мести според камерата */
  pins: RefObject<Partial<Record<RoomId, HTMLElement | null>>>;
  api: RefObject<HouseApi | null>;
  /** цветът зад къщата (от токена на рамката) */
  background: string;
  onPick: (room: RoomId) => void;
  onReady: () => void;
  onFail: () => void;
}

type View = { pos: Vector3; target: Vector3; yaw: [number, number]; pitch: [number, number] };

/** Къде стои камерата: за цялата къща или за една стая, според формата на кадъра */
function viewFor(room: RoomId | null, aspect: number): View {
  const v = Math.tan(rad(CAMERA.fov) / 2);
  const h = v * aspect;
  const dir = (yaw: number, pitch: number) => new Vector3(Math.sin(rad(yaw)) * Math.cos(rad(pitch)), Math.sin(rad(pitch)), Math.cos(rad(yaw)) * Math.cos(rad(pitch)));
  if (!room) {
    const c = CAMERA.house;
    const dist = Math.max(c.fit[0] / 2 / h, c.fit[1] / 2 / v);
    const target = new Vector3(...c.target);
    return { target, pos: target.clone().addScaledVector(dir(c.yaw, c.pitch), dist), yaw: c.yawRange, pitch: c.pitchRange };
  }
  const c = CAMERA.room;
  const b = BOXES[room];
  const depth = b.max[2] - b.min[2];
  const fitW = b.max[0] - b.min[0] + c.margin[0] * 2;
  const fitH = b.max[1] - b.min[1] + c.margin[1] * 2;
  const dist = Math.max(fitW / 2 / h, fitH / 2 / v) + depth / 2;
  const target = new Vector3((b.min[0] + b.max[0]) / 2, b.min[1] + c.targetHeight, (b.min[2] + b.max[2]) / 2);
  return { target, pos: target.clone().addScaledVector(dir(c.yaw, c.pitch), dist), yaw: c.yawRange, pitch: c.pitchRange };
}

type Controls = {
  enabled: boolean;
  target: Vector3;
  minAzimuthAngle: number;
  maxAzimuthAngle: number;
  minPolarAngle: number;
  maxPolarAngle: number;
  update: () => void;
  domElement?: HTMLElement | null;
};

const atlasCache = new Map<string, Promise<Texture>>();
function loadAtlas(url: string, anisotropy: number) {
  let p = atlasCache.get(url);
  if (!p) {
    p = new TextureLoader().loadAsync(url).then((t) => prepareAtlas(t, anisotropy));
    atlasCache.set(url, p);
  }
  return p;
}

function Scene({ room, zoomed, floors, light, reducedMotion, pins, api, background, onPick, onReady, onFail }: HouseCanvasProps) {
  const gltf = useLoader(GLTFLoader, HOUSE_MODEL, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const controls = useRef<Controls | null>(null);

  // моделът: подовете по име, засенчването, сенките
  const floorMeshes = useMemo(() => {
    const out: Partial<Record<RoomId, { mesh: Mesh; original: MeshStandardMaterial }>> = {};
    gltf.scene.traverse((o: Object3D) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = !light;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) (m as MeshStandardMaterial).aoMapIntensity = LIGHTS.ao;
      const id = rooms.find((r) => BOXES[r.id].floor === mesh.name)?.id;
      if (id) out[id] = { mesh, original: mesh.material as MeshStandardMaterial };
    });
    return out;
  }, [gltf, light]);

  // фонът и отраженията
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = LIGHTS.environment;
    scene.background = new Color(background);
    invalidate();
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, background, invalidate]);

  // слънцето гледа към средата на къщата (и сянката му я покрива цялата)
  const sun = useRef<DirectionalLight>(null);
  useEffect(() => {
    const l = sun.current;
    if (!l) return;
    l.target.position.set(...CAMERA.house.target);
    scene.add(l.target);
    l.target.updateMatrixWorld();
    invalidate();
    return () => void scene.remove(l.target);
  }, [scene, invalidate]);

  // ако браузърът изгуби 3D контекста → обратно към снимката
  useEffect(() => {
    const el = gl.domElement;
    el.addEventListener("webglcontextlost", onFail);
    return () => el.removeEventListener("webglcontextlost", onFail);
  }, [gl, onFail]);

  // ---------- камерата ----------
  const flight = useRef<{ t0: number; from: View; to: View } | null>(null);
  const first = useRef(true);
  const lastAspect = useRef(0);
  const aspect = size.width / Math.max(1, size.height);

  useLayoutEffect(() => {
    const c = controls.current;
    if (!c) return;
    const to = viewFor(zoomed ? room : null, aspect);
    const limits = (v: View | null) => {
      c.minAzimuthAngle = v ? rad(v.yaw[0]) : -Infinity;
      c.maxAzimuthAngle = v ? rad(v.yaw[1]) : Infinity;
      c.minPolarAngle = v ? rad(90 - v.pitch[1]) : 0;
      c.maxPolarAngle = v ? rad(90 - v.pitch[0]) : Math.PI;
    };
    const resized = lastAspect.current !== aspect;
    lastAspect.current = aspect;
    if (first.current || reducedMotion || (resized && !flight.current)) {
      first.current = false;
      flight.current = null;
      camera.position.copy(to.pos);
      c.target.copy(to.target);
      limits(to);
      c.enabled = true;
      c.update();
    } else {
      limits(null);
      c.enabled = false;
      flight.current = { t0: performance.now(), from: { ...to, pos: camera.position.clone(), target: c.target.clone() }, to };
    }
    invalidate();
  }, [room, zoomed, aspect, reducedMotion, camera, invalidate]);

  const v3 = useMemo(() => new Vector3(), []);
  const anchors = useMemo(
    () =>
      rooms.map((r) => {
        const b = BOXES[r.id];
        return { id: r.id, at: new Vector3((b.min[0] + b.max[0]) / 2, b.min[1] + (b.max[1] - b.min[1]) * 0.45, (b.min[2] + b.max[2]) / 2) };
      }),
    [],
  );

  useFrame(() => {
    const f = flight.current;
    const c = controls.current;
    if (f && c) {
      const k = Math.min(1, (performance.now() - f.t0) / (CAMERA.flight * 1000));
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(f.from.pos, f.to.pos, e);
      c.target.lerpVectors(f.from.target, f.to.target, e);
      camera.lookAt(c.target);
      if (k >= 1) {
        flight.current = null;
        c.minAzimuthAngle = rad(f.to.yaw[0]);
        c.maxAzimuthAngle = rad(f.to.yaw[1]);
        c.minPolarAngle = rad(90 - f.to.pitch[1]);
        c.maxPolarAngle = rad(90 - f.to.pitch[0]);
        c.enabled = true;
        c.update();
      }
      invalidate();
    }
    // точките следват стаите
    for (const a of anchors) {
      const el = pins.current[a.id];
      if (!el) continue;
      v3.copy(a.at).project(camera);
      el.style.left = `${((v3.x + 1) / 2) * 100}%`;
      el.style.top = `${((1 - v3.y) / 2) * 100}%`;
    }
  });

  // с пръст: нагоре/надолу скролира страницата, наляво/надясно върти къщата
  useEffect(() => {
    const el = controls.current?.domElement;
    if (el) el.style.touchAction = "pan-y";
  }, []);

  // ---------- подовете ----------
  useEffect(() => {
    let cancelled = false;
    const made: MeshStandardMaterial[] = [];
    for (const r of rooms) {
      const entry = floorMeshes[r.id];
      if (!entry) continue;
      const floor = floors[r.id];
      if (!floor) {
        entry.mesh.material = entry.original;
        continue;
      }
      loadAtlas(floor.planks.atlas, gl.capabilities.getMaxAnisotropy()).then(
        (atlas) => {
          if (cancelled) return;
          const m = plankMaterial(entry.original, floor.planks, atlas, { angle: PLANK_ANGLE[r.id], seed: PLANK_SEED[r.id] });
          made.push(m);
          entry.mesh.material = m;
          invalidate();
        },
        () => undefined,
      );
    }
    invalidate();
    return () => {
      cancelled = true;
      for (const m of made) {
        (m.userData.dispose as (() => void) | undefined)?.();
        m.dispose();
      }
    };
  }, [floors, floorMeshes, gl, invalidate]);

  // ---------- картинката за „Моята стая“ ----------
  useEffect(() => {
    api.current = {
      snapshot() {
        try {
          gl.render(scene, camera);
          const src = gl.domElement;
          const w = Math.min(SNAPSHOT.width, src.width);
          const out = document.createElement("canvas");
          out.width = w;
          out.height = Math.round((src.height * w) / src.width);
          out.getContext("2d")!.drawImage(src, 0, 0, out.width, out.height);
          return out.toDataURL("image/jpeg", SNAPSHOT.quality);
        } catch {
          return null;
        }
      },
    };
    return () => {
      api.current = null;
    };
  }, [api, gl, scene, camera]);

  // готово: първият кадър е нарисуван
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(onReady));
    return () => cancelAnimationFrame(id);
  }, [onReady]);

  const over = (e: ThreeEvent<PointerEvent>, on: boolean) => {
    e.stopPropagation();
    gl.domElement.style.cursor = on ? "pointer" : "";
  };
  const s = LIGHTS.shadow;

  return (
    <>
      <hemisphereLight args={[LIGHTS.hemisphere.sky, LIGHTS.hemisphere.ground, LIGHTS.hemisphere.intensity]} />
      <directionalLight
        ref={sun}
        color={LIGHTS.sun.color}
        intensity={LIGHTS.sun.intensity}
        position={[CAMERA.house.target[0] + LIGHTS.sun.position[0], CAMERA.house.target[1] + LIGHTS.sun.position[1], CAMERA.house.target[2] + LIGHTS.sun.position[2]]}
        castShadow={!light}
        shadow-mapSize={[s.mapSize, s.mapSize]}
        shadow-bias={s.bias}
        shadow-normalBias={s.normalBias}
        shadow-radius={s.radius}
        shadow-camera-left={-s.area}
        shadow-camera-right={s.area}
        shadow-camera-top={s.area}
        shadow-camera-bottom={-s.area}
        shadow-camera-near={1}
        shadow-camera-far={60}
      />
      <primitive object={gltf.scene} />
      {rooms.map((r) => {
        const b = BOXES[r.id];
        return (
          <mesh
            key={r.id}
            position={[(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]}
            scale={[b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]]}
            onClick={(e) => {
              if (e.delta > 6) return; // беше завъртане, не натискане
              e.stopPropagation();
              onPick(r.id);
            }}
            onPointerOver={(e) => over(e, true)}
            onPointerOut={(e) => over(e, false)}
          >
            <boxGeometry />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        );
      })}
      <OrbitControls ref={controls as never} makeDefault enablePan={false} enableZoom={false} enableDamping dampingFactor={0.12} rotateSpeed={0.45} />
    </>
  );
}

export default function HouseCanvas(props: HouseCanvasProps) {
  return (
    <Canvas
      flat
      frameloop="demand"
      shadows={props.light ? false : "percentage"}
      dpr={props.light ? DPR.mobile : DPR.desktop}
      camera={{ fov: CAMERA.fov, near: CAMERA.near, far: CAMERA.far, position: [12, 9, 30] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
