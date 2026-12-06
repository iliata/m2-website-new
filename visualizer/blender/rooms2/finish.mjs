// Прави крайните файлове на една стая от суровия изход на rooms2.py.
//   node visualizer/blender/rooms2/finish.mjs hol          → public/visualizer/rooms2/hol/
//   node visualizer/blender/rooms2/finish.mjs hol draft    → D:/dev-cache/rooms2/out/hol-draft/web/ (проба, не влиза в сайта)
// beauty*.png → beauty*.jpg (q90), light*.png → light*.jpg (q92, 4:4:4), masks*.png (R = под, G = стена, B = врата) и
// masks2*.png (R = втората стена) → отделни сиви PNG маски, room.json се копира.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [room, draft] = process.argv.slice(2);
const src = `D:/dev-cache/rooms2/out/${room}${draft ? "-draft" : ""}`;
const dst = draft ? `${src}/web` : path.resolve(import.meta.dirname, "../../../public/visualizer/rooms2", room);
fs.mkdirSync(dst, { recursive: true });

const grey = async (file, channel, out) => {
  const { data, info } = await sharp(file).extractChannel(channel).raw().toBuffer({ resolveWithObject: true });
  await sharp(data, { raw: { width: info.width, height: info.height, channels: 1 } }).png({ compressionLevel: 9 }).toFile(path.join(dst, out));
};

for (const f of fs.readdirSync(src)) {
  const m = /^(beauty|light|masks2|masks)(-[a-z]+)?\.png$/.exec(f);
  if (!m) continue;
  const [, kind, suffix = ""] = m;
  const file = path.join(src, f);
  if (kind === "beauty") await sharp(file).jpeg({ quality: 90, mozjpeg: true }).toFile(path.join(dst, `beauty${suffix}.jpg`));
  if (kind === "light") await sharp(file).jpeg({ quality: 92, chromaSubsampling: "4:4:4", mozjpeg: true }).toFile(path.join(dst, `light${suffix}.jpg`));
  if (kind === "masks") {
    await grey(file, 0, `floor-mask${suffix}.png`);
    await grey(file, 1, `wall-mask${suffix}.png`);
    const blue = await sharp(file).extractChannel(2).raw().toBuffer();
    if (blue.some((v) => v > 0)) await grey(file, 2, `door-mask${suffix}.png`);
  }
  if (kind === "masks2") await grey(file, 0, `wall2-mask${suffix}.png`);
}
const info = JSON.parse(fs.readFileSync(path.join(src, "room.json"), "utf8"));
fs.writeFileSync(path.join(dst, "room.json"), JSON.stringify(info, null, 1));
for (const f of fs.readdirSync(dst)) console.log(f.padEnd(24), (fs.statSync(path.join(dst, f)).size / 1024).toFixed(0).padStart(6), "kB");
