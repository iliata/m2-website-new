// Олекотява модела на къщата за сайта: D:/dev-cache/house/house-raw.glb → public/house/house.glb
//   node visualizer/blender/house/optimize.mjs
// Текстурите на мебелите стават до 512 px, подовете и картата на сенките остават по-големи; всичко в WebP;
// геометрията се компресира с meshopt (декодерът е в three.js, без външни адреси). Цел: под ~5 MB.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const CACHE = "D:/dev-cache/house";
const cli = (...args) => execFileSync("npx", ["--yes", "@gltf-transform/cli@4", ...args], { stdio: "inherit", shell: true });
const a = `${CACHE}/house-raw.glb`, b = `${CACHE}/house-1.glb`, c = `${CACHE}/house-2.glb`, out = "public/house/house.glb";
cli("resize", a, b, "--width", "512", "--height", "512", "--pattern", '"!(lm|floor_*|tiles_*)"');
cli("resize", b, c, "--width", "1024", "--height", "1024", "--pattern", '"@(floor_*|tiles_*)"');
cli("optimize", c, out, "--compress", "meshopt", "--texture-compress", "webp", "--texture-size", "2048",
  "--join", "false", "--flatten", "false", "--instance", "false", "--palette", "false", "--simplify", "false", "--prune", "true");
console.log(out, (fs.statSync(out).size / 1e6).toFixed(2), "MB");
