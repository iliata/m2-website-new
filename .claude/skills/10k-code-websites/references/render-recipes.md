# Render Recipes

Exact commands for every rendering and processing step. These parameters are proven defaults; the keyframe interval in particular is the difference between smooth and stuttering scrub in Baked mode.

## Folder discipline

First, the project folder itself: create a named folder for the site (the brand's name works well) at a location agreed with the user, with `index.html` and `assets/` inside, and tell the user where it lives. The scene preview, rendered frames, key-frame shots, and review copies live OUTSIDE that deploy folder (for example in `review/` beside the project folder). Only processed files go into `assets/`. Nothing in the deploy folder that should not ship, ever.

Serve the review folder and the project folder with a local server while working (`npx http-server -p 8080 -c-1` or `python -m http.server 8080`), because the renderer loads pages over http.

## The frame renderer

`scripts/render-frames.mjs` drives the machine's own Chrome or Edge in the background over the DevTools protocol. It needs Node 22 or later and no packages. The page it loads must expose `window.__scene.renderAt(p)` (the contract in `scene-laws.md`); the renderer waits for it and for the fonts, sets p, waits two animation frames, and captures a PNG.

Key frames or stills at chosen progress values:

```
node scripts/render-frames.mjs --url http://127.0.0.1:8080/scene-preview.html --out review/keys --at 0,0.25,0.5,0.75,1
```

A full frame sequence for Baked mode (one frame per step of p):

```
node scripts/render-frames.mjs --url http://127.0.0.1:8080/scene-preview.html --out review/frames --frames 240 --width 1920 --height 1080
```

- **Frame count:** about 40 frames per 100vh of hero is the proven starting point. A Tier 1 hero (about 400vh) wants about 160 to 240 frames; a chained journey (about 1000vh) wants about 400 to 600. More frames scrub smoother but weigh more.
- On Windows run it as `node scripts\render-frames.mjs ...` exactly the same way.
- WebGL scenes render through the software renderer in the background; they render correctly, just slower. A 240-frame WebGL render may take a few minutes. Say so when it starts.
- If Chrome or Edge lives somewhere unusual, pass `--chrome "<full path>"`.

## The scrub encode (Baked mode, the one that matters most)

Encode the frame sequence with a short keyframe interval, or scrubbing will stutter because the browser can only seek precisely to keyframes:

```
ffmpeg -framerate 30 -i review/frames/%04d.png -c:v libx264 -crf 18 -preset slow -g 8 -keyint_min 8 -pix_fmt yuv420p -movflags +faststart -an assets/hero-scrub.mp4
```

- `-framerate 30`: only sets the file's internal timing. The page maps scroll to progress, not seconds, so the number does not change how fast anything plays.
- `-g 8 -keyint_min 8`: a keyframe every 8 frames, so every scroll position seeks cleanly.
- `-crf 18`: visually clean quality.
- `-movflags +faststart`: the metadata moves to the front so the Blob is usable immediately.
- `-an`: no audio; a scrub video never needs it.
- Target roughly 4 to 8 MB for a Tier 1 hero at 1080p. If it lands far above that, raise `-crf` toward 20 to 22 and re-check quality.

### The compression fork by scene type

**Busy detail masks artifacts.** Dense particles and full-frame texture hide compression artifacts, so crf can push hard: 25 to 26 with a downscale to about 1700px wide (`-vf scale=1728:-2`); starting points, not targets.

**Smooth gradients are the opposite.** Code-drawn gradients and glows band under hard compression. Bake a little grain or dither into the scene itself (see `scene-laws.md`) before encoding, then check the calmest gradient frames specifically.

**The method is always the same:** start from the starting points, step ONE variable at a time (crf first, then width), and judge the worst frames by scrubbing, not by pausing. Add a downscale before ever sacrificing keyframe density, and keep every other scrub flag identical.

## Changing the ending is free

When gate feedback is "end it earlier" or "hold the ending longer", do not re-encode a trimmed video: change the scene's beat ranges in `render(p)` and re-render. The page runs on progress, so the change costs nothing anywhere else. In Live mode it is a one-line edit.

## The ending-rest check (objective, Baked mode)

Measure motion per frame across the encoded video; a true arrival falls back toward zero at the end:

```
ffmpeg -i assets/hero-scrub.mp4 -vf "tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG" -f null -
```

Each frame prints a `YAVG` line; higher means more changed since the last frame. In Live mode, compare the shots at p = 0.97 and p = 1.0 instead: they should look nearly identical.

## Poster (first frame) and ending frame (both modes)

Render them straight from the scene at full quality, then compress once:

```
node scripts/render-frames.mjs --url http://127.0.0.1:8080/scene-preview.html --out review/poster --at 0,1 --width 1920 --height 1080
ffmpeg -i review/poster/p-0.000.png -q:v 2 assets/hero-poster.jpg
ffmpeg -i review/poster/p-1.000.png -q:v 2 assets/hero-ending.jpg
```

For a phone-shaped static hero, render the ending again at a portrait size (`--width 1080 --height 1920`) when the composition needs its own portrait layout, and serve it with `<picture>` and a media query matching the static-hero gate.

The ending frame is a free, perfectly on-brand design asset. Reuse it in a lower section.

## Supporting stills rendered from code

For section visuals drawn on canvas or WebGL, build a small page per visual exposing `window.__scene.renderAt`, render it once with `--at`, and export:

```
ffmpeg -i review/stills/p-0.500.png -vf scale=1920:-2 -q:v 2 assets/section-name.jpg
```

Use WebP for visuals with transparency (`-c:v libwebp -quality 85 assets/section-name.webp`). Inline SVG illustrations need no export at all.

## SVG hygiene

Hand-drawn SVGs ship clean: a `viewBox`, no editor metadata, no hidden layers, numbers rounded to one or two decimals, decorative ones marked `aria-hidden="true"`. Inline the ones that animate; reference the static ones as files.

## User photos

Resize supplied photos to about 1920px wide (2400px for full-bleed) with ONE clean compression pass, since many hosts recompress server-side:

```
ffmpeg -i supplied.jpg -vf scale=1920:-2 -q:v 2 assets/photo-name.jpg
```

Screenshots and other sharp-edged UI imagery stay PNG or lossless WebP.

## Verify after every render and encode

Look at the output before using it: open the key frames, scrub the encoded video. A silent failure (a blank WebGL frame, a missing font) caught now is free; caught after deploy it is a re-deploy.
