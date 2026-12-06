// Сваля моделите и текстурите за примерните стаи (rooms2) от Poly Haven (само CC0) в D:/dev-cache/rooms2/assets/polyhaven/.
//   node visualizer/blender/rooms2/fetch-assets.mjs                      → всичко от списъка USED
//   node visualizer/blender/rooms2/fetch-assets.mjs models <id…> | textures <id…>
// Модели: glTF с текстури 2k. Текстури: цвят, релеф (nor_gl) и грапавост, 2k JPG. Пауза 400 ms между заявките.
// Свалените файлове са само данни: нищо от тях не се изпълнява. Всяко ново нещо се записва в docs/ASSETS.md.
import fs from "node:fs";
import path from "node:path";

const UA = { "User-Agent": "room-builder/1.0" };
const ROOT = "D:/dev-cache/rooms2/assets/polyhaven";
const RES = "2k";
export const USED = {
  models: [
    "modern_arm_chair_01", "side_table_01", "modern_wooden_cabinet", "pachira_aquatica_01", "calathea_orbifolia_01", "potted_plant_01",
    "potted_plant_04", "ceramic_vase_01", "ceramic_vase_02", "ceramic_vase_04", "wooden_bowl_01", "wicker_basket_02", "jug_01",
    "wooden_stool_01",
  ],
  textures: ["laminate_floor_02", "oak_veneer_01", "rough_linen", "cotton_jersey", "hessian_230", "marble_01", "terry_cloth"],
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function dl(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  await sleep(400);
}

async function get(kind, id) {
  const dir = path.join(ROOT, kind, id);
  if (fs.existsSync(path.join(dir, ".done"))) return;
  const j = await (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA })).json();
  if (kind === "models") {
    const g = (j.gltf[RES] ?? j.gltf["1k"]).gltf;
    await dl(g.url, path.join(dir, path.basename(g.url)));
    for (const [rel, f] of Object.entries(g.include)) await dl(f.url, path.join(dir, rel));
  } else {
    for (const map of ["Diffuse", "nor_gl", "Rough"]) {
      const d = j[map]?.[RES]?.jpg;
      if (d) await dl(d.url, path.join(dir, path.basename(d.url)));
    }
  }
  fs.writeFileSync(path.join(dir, ".done"), "");
}

const [kind, ...ids] = process.argv.slice(2);
const jobs = kind ? { [kind]: ids } : USED;
for (const [k, list] of Object.entries(jobs))
  for (const id of list) {
    try {
      await get(k, id);
      console.log("ok", k, id);
    } catch (e) {
      console.log("FAIL", k, id, String(e));
    }
  }
