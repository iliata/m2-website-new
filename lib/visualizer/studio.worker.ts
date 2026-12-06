import { paintProject } from "./studio-paint";

self.onmessage = (event: MessageEvent<{ original: Parameters<typeof paintProject>[0]; layers: Parameters<typeof paintProject>[1]; floorMask?: ImageData }>) => {
  try {
    const { original, layers, floorMask } = event.data;
    const painted = paintProject(original, layers, floorMask);
    (self as unknown as { postMessage: (message: ImageData, transfer: ArrayBufferLike[]) => void }).postMessage(painted, [painted.data.buffer]);
  } catch {
    self.postMessage(null);
  }
};
