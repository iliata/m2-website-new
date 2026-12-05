/**
 * ВСИЧКИ стойности на 3D сцената на къщата (Фаза 5) са тук: светлини, камера, ограничения на въртенето,
 * времена. Това е мястото за стойности на сцената (като styles/tokens.css за интерфейса) — docs/HOUSE3D.md.
 * Мерките са в метри, ъглите в градуси. Цветовете тук са светлина в 3D сцената, не цветове на интерфейса.
 */
import type { RoomId } from "@/content/rooms";

export const HOUSE_MODEL = "/house/house.glb";

/** Стаи, в които подът се сменя с подове от визуализатора (дъски). Баня и тераса — с плочките и декинга, по-късно. */
export const FLOOR_CHANGE: Record<RoomId, boolean> = {
  hol: true,
  kuhnya: true,
  koridor: true,
  spalnya: true,
  kabinet: true,
  banya: false,
  terasa: false,
};

export const CAMERA = {
  /** тесен ъгъл: почти успоредна проекция, както е нарисувана одобрената снимка */
  fov: 14,
  near: 1,
  far: 400,
  /** цялата къща: същият ъгъл като одобрената снимка (вдясно 13,5°, отгоре 21°) */
  house: {
    yaw: 13.5,
    pitch: 21,
    /** какво трябва да се събере в кадъра: ширина и височина, м */
    fit: [17.5, 9.6] as [number, number],
    target: [7.95, 3.2, -2.1] as [number, number, number],
    /** докъде се върти: наляво/надясно и нагоре/надолу (без 360° и без поглед отдолу) */
    yawRange: [-12, 32] as [number, number],
    pitchRange: [9, 34] as [number, number],
  },
  /** приближена стая: камерата е пред отворената страна */
  room: {
    yaw: 9,
    pitch: 15,
    /** поле около стаята, м */
    margin: [0.45, 0.3] as [number, number],
    /** височина на точката, към която гледа камерата, над пода */
    targetHeight: 1.3,
    yawRange: [-22, 30] as [number, number],
    pitchRange: [4, 30] as [number, number],
  },
  /** полет на камерата, секунди (при „намалено движение“ няма полет) */
  flight: 0.9,
};

export const LIGHTS = {
  /** небе / отражение от пода */
  hemisphere: { sky: "#fff6ea", ground: "#d8cec4", intensity: 1.45 },
  /** слънцето: отпред, отляво и отгоре — влиза в стаите през отворената страна */
  sun: { color: "#fff1dd", intensity: 1.5, position: [-7, 14, 16] as [number, number, number] },
  /** отраженията по метала и гланца (стая от светли плоскости, прави се в браузъра) */
  environment: 0.35,
  /** колко силно е изпеченото засенчване по стените и подовете (0–1) */
  ao: 0.5,
  /** сенки на живо — само на по-силни устройства */
  shadow: { mapSize: 2048, bias: -0.0004, normalBias: 0.04, radius: 4, area: 12 },
};

/** Плътност на пикселите: телефонът рисува по-малко */
export const DPR = { desktop: [1, 2] as [number, number], mobile: [1, 1.5] as [number, number] };

/** Под тази ширина на екрана сцената е „лека“ (без сенки на живо) */
export const LIGHT_SCENE_BELOW = 760;

/** Запазената картинка за „Моята стая“ */
export const SNAPSHOT = { width: 1200, quality: 0.82 };

/** Смяната на пода: начало на подредбата на дъските (всяка стая — своя) */
export const PLANK_SEED: Record<RoomId, number> = { hol: 3, kuhnya: 11, koridor: 19, spalnya: 7, kabinet: 23, banya: 0, terasa: 0 };
/** Посоката на дъските във всяка стая: 0 = по ширината на стаята, 90 = в дълбочина */
export const PLANK_ANGLE: Record<RoomId, 0 | 90> = { hol: 0, kuhnya: 0, koridor: 90, spalnya: 0, kabinet: 0, banya: 0, terasa: 0 };
