// Сваля мебелите и текстурите на 3D къщата от Poly Haven (само CC0) в D:/dev-cache/house/assets/polyhaven/.
//   node visualizer/blender/house/fetch-assets.mjs                       → всичко, което къщата ползва
//   node visualizer/blender/house/fetch-assets.mjs models <id…> | textures <id…>   → още нещо за проба
// Моделите са glTF с текстури 1k, текстурите — само цветът (diffuse) 1k. Всяко ново нещо се записва в docs/ASSETS.md.
// Свалените файлове са само данни: нищо от тях не се изпълнява.
import fs from "node:fs";
import path from "node:path";

const UA = { "User-Agent": "house-builder/1.0" };
const ROOT = "D:/dev-cache/house/assets/polyhaven";
const USED = {
  models: [
    "sofa_02", "coffee_table_round_01", "mid_century_lounge_chair", "side_table_tall_01", "side_table_01", "modern_arm_chair_01",
    "steel_frame_shelves_03", "desk_lamp_arm_01", "outdoor_table_chair_set_01", "wicker_basket_01", "ceramic_vase_01", "ceramic_vase_03",
    "potted_plant_01", "potted_plant_02", "potted_plant_04",
  ],
  textures: ["laminate_floor_02", "laminate_floor_03", "wood_floor", "wood_floor_deck", "oak_veneer_01"],
};

async function dl(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}

async function get(kind, id) {
  const j = await (await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA })).json();
  const dir = path.join(ROOT, kind, id);
  if (kind === "models") {
    const g = j.gltf["1k"].gltf;
    await dl(g.url, path.join(dir, path.basename(g.url)));
    for (const [rel, f] of Object.entries(g.include)) await dl(f.url, path.join(dir, rel));
  } else {
    const d = j.Diffuse["1k"].jpg;
    await dl(d.url, path.join(dir, path.basename(d.url)));
  }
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
