import type { Corners, Surface } from "./studio-types";

export const studioPresets: { id: string; label: string; image: string; mask?: string; zones: Partial<Record<Surface, Corners>> }[] = [
  {
    id: "kuhnya", label: "Кухня", image: "/visualizer/rooms/kuhnya/beauty.jpg", mask: "/visualizer/rooms/kuhnya/floor-mask.png",
    zones: { floor: [[.04,.59],[.82,.5],[1,1],[0,1]], wall: [[.34,.08],[.72,.09],[.72,.37],[.34,.39]] },
  },
  {
    id: "hol", label: "Хол", image: "/visualizer/rooms/hol/beauty.jpg", mask: "/visualizer/rooms/hol/floor-mask.png",
    zones: { floor: [[.03,.56],[.88,.5],[1,1],[0,1]], wall: [[.25,.04],[.77,.05],[.77,.37],[.25,.41]] },
  },
  {
    id: "banya", label: "Баня", image: "/house/rooms/banya.jpg",
    zones: {
      floor: [[.28,.72],[.61,.71],[.75,.91],[.20,.91]],
      wall: [[.32,.23],[.60,.26],[.59,.66],[.32,.65]],
      fixture: [[.36,.56],[.55,.56],[.55,.77],[.36,.77]],
      door: [[.64,.42],[.70,.47],[.70,.81],[.64,.77]],
    },
  },
];
