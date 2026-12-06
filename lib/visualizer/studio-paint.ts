import type { StudioLayer } from "./studio-types";
import { compositeLayer } from "./studio-render";

export type RenderLayer = StudioLayer & { texture: ImageData };

export function paintProject(original: ImageData, layers: RenderLayer[], floorMask?: ImageData) {
  const output = new ImageData(new Uint8ClampedArray(original.data), original.width, original.height);
  for (const { points, texture, material } of layers) {
    compositeLayer(output, original, points, texture, material, material.kind === "floor" ? floorMask : undefined);
  }
  return output;
}
