# The Hero-Scene Laws and Scene Construction

Design every scene by these laws BEFORE writing scene code. They predict which concepts land beautifully in code and which turn into a cheap-looking drawing. The scroll-facing laws (1, 4, 6, 7, 11, 12) come straight from proven scroll-video builds; the drawing laws are what code needs on top.

## The twelve laws

1. **The motion agrees with the scroll.** Scrolling down must read as going down, opening up, or arriving: a pour, a descent, a teardown, an approach, an assembly. Ask of every concept: "when the visitor scrolls down, does this motion feel like down?" A subject that flies UP while the visitor scrolls down fights the page and always loses.

2. **Progress is the only clock.** The whole hero is one pure function, `render(p)`, of scroll progress p from 0 to 1. Same p, same frame, every time. No `Date.now()`, no accumulated state, no physics that steps forward per frame inside the journey, no unseeded `Math.random()`. That purity is what makes scrolling up play the scene exactly backward, and what lets Baked mode render it frame by frame. Ambient life that should keep moving at rest (law 3) is computed from p plus a slow time term in Live mode only, and from p alone in Baked mode.

3. **Lock the path, free the body.** The camera path and the subject's trajectory stay rigid and eased, but the world must stay alive: particles drift, light breathes, fog shifts, lines shimmer, a subject sways a few pixels. A perfectly still subject on a clean path reads as a slideshow, not a scene. Drive the life from seeded noise (a simplex or value noise function sampled with p), never from per-frame randomness.

4. **Plan the ending first.** The final frame at p = 1 is where the page comes to rest, so design it before anything else as a composed, satisfying arrival: the object assembled, the light settled, the destination reached. It must hold up as a still image, because it becomes the poster for phones, the static hero, and a design image lower on the page. Compose it with generous margin above and below the key element: the site's header sits over the top of the frame, and cover-cropping eats the edges on wider or shorter screens. Check the ending frame with the header mocked over it, at a wide window and a short one, before approving.

5. **Draw to code's strengths.** Code renders light, glow, particles, fog, gradients, noise fields, geometry, line art, layered paper-cut depth, typography, diagrams, data, and stylized objects built from primitives (a bottle, a building, a cup, a device, a leaf) beautifully. It renders photo-real people, faces, hands, animals in detail, food, and natural landscapes poorly. Stylize those (silhouette, line art, low-poly, flat illustration, abstraction) or leave them to the user's real photos. Never attempt a realistic face in code.

6. **Prefer a vertical motion axis.** A straight up-and-down journey matches the scroll axis one to one, so the reveal moves with the page in both directions. Not mandatory, but when two concepts are equal, take the vertical one.

7. **Compose for the layout.** Decide during concept design where the action sits in frame, and leave intentional negative space for the page's captions and story to live in. The action lane stays clear; the words flank it. In code you can also MOVE the action out of a band's text zone during that band; use that freedom.

8. **Sell the transitions.** When the camera passes through a surface or between worlds (into water, through a lens, into a detail), give it a physical moment: a flash of light, a bloom, a ripple distortion, a beat of blur (a pre-blurred layer crossfaded in, never an animated filter in Live mode), a scatter of particles. A clean hard switch reads as a slide change; the moment is the realism.

9. **If the hero features a product, make it unmistakably theirs.** A generic object reads as a placeholder. Either draw the product in the brand's exact colors, proportions, and mark, landing close enough at the end that its design carries it, or bring the user's real product photo into the scene as a cut-out layer (transparent PNG or WebP), graded into the palette and moved in depth with parallax. Real photos inside a drawn world need one shared grade (a color overlay or duotone) so they belong.

10. **Budget every frame.** Live mode must hold 60fps on an ordinary laptop. Starting budgets: Canvas 2D up to about 2,000 particles, WebGL points up to about 50,000, SVG up to a few hundred animated nodes. Cap the device pixel ratio at 2 (1.5 on phones). Zero allocation inside the render loop: preallocate arrays, reuse objects. No layout reads (`getBoundingClientRect`, `offsetWidth`) inside the loop. Animate SVG with `transform`, `opacity`, and `stroke-dashoffset` only. When a concept cannot fit the budget, render it Baked instead of cutting its beauty.

11. **Text over the scene earns its legibility, and is paced in scroll distance.** A moving scene behind type is a background you design but still must test frame by frame. Every text band gets a scrim, a text shadow, and a worst-frame contrast check, and every beat gets a long fully-visible plateau that survives several normal scroll flicks. The working system, code, and audits are in `scrub-pipeline.md`.

12. **The standing guards:** no text inside the scene except deliberate, designed typography; no real brand marks ever (the user's own mark only, drawn or supplied); seeded randomness only; and never build the site around a scene the user has not approved. Silent scaffolding is fine, but nothing gets shown or finished until the scene passes its gate.

## The drawing toolkit (pick per concept, say why)

- **SVG plus CSS:** illustration, line art that draws itself (`stroke-dasharray` and `stroke-dashoffset` driven by p), layered parallax landscapes, morphing shapes (paths with matching point counts, interpolated in JS), masks and clip paths for reveals, `feTurbulence` grain baked into a static layer. Sharpest and lightest; the best phone citizen.
- **Canvas 2D:** particle fields, flow fields from noise, light trails, generative textures, radial glows (`createRadialGradient` with `globalCompositeOperation = 'lighter'` for additive light), offscreen-canvas sprites for repeated glowing dots (draw the glow once, stamp it many times).
- **WebGL via Three.js:** real 3D camera journeys, stylized objects from primitives and lathe or extrude geometry, instanced particles, fog, custom shaders for gradients, noise, and light. Load as a pinned ES module from a CDN through an import map. Most cinematic, heaviest; often the reason to pick Baked mode.
- **Raw WebGL fragment shader:** one full-screen quad driven by a `u_progress` uniform. The lightest path to rich gradients, nebulae, liquid light, and noise worlds; usually runs Live even on modest hardware.
- **Layered composition:** any mix of the above stacked in the sticky stage (a shader background, a canvas particle layer, an SVG foreground), all driven by the same p.

**Anti-banding:** smooth dark gradients band (visible stair-steps). Add a fixed 1 to 3 percent noise or grain layer, or dither in the shader (`color += (hash(gl_FragCoord.xy) - 0.5) / 255.0`). Banding is the number one tell of a cheap code hero.

**Depth and atmosphere:** three or more parallax layers moving at different rates of p, a soft vignette, light falloff, and a little atmospheric haze are what turn flat shapes into a world.

## The render(p) contract

Every scene, Live or Baked, is built to this shape:

```js
// scene.js: one pure function of progress, plus setup and resize.
const SEED = 1337;
function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

const scene = {
  setup(canvas) { /* create contexts, preallocate particles from rng(SEED), build geometry */ },
  resize(w, h, dpr) { /* size buffers; dpr = Math.min(devicePixelRatio, 2) */ },
  render(p) { /* draw the frame for progress p in 0..1; no time, no unseeded randomness */ },
};

// Exposed for the frame renderer, the key-frame shots, and the audits:
window.__scene = { renderAt: p => scene.render(p) };
```

Map p into beats with local progress and easing, so each beat reads as its own move:

```js
const clamp01 = v => Math.min(1, Math.max(0, v));
const local = (p, a, b) => clamp01((p - a) / (b - a));          // 0..1 inside a beat
const easeInOut = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;
// camera.z = lerp(40, 6, easeInOut(local(p, 0.00, 0.35)));
```

The preview harness (`scene-preview.html`, review folder only) renders the scene full screen with a range slider for p, and calls `window.__scene.renderAt` on input. The site's hero uses the same scene file.

## The scene spec template (write one per beat, before coding)

```
Beat [N], progress [a] to [b]: [THE ONE MOVE, e.g. the camera descends through
the cloud layer]. World: [what is in frame: layers, objects, light sources].
Camera: [path and easing]. Subject: [what it does, the small life it keeps].
Ambient life: [drift, breath, shimmer, all from seeded noise]. Transition out:
[the physical moment, if this beat crosses into another world]. Text lane:
[where the caption sits and what the scene keeps calm there]. End of beat:
[what the frame looks like at progress b].
```

The final beat's "end of beat" line is the full composed ending from law 4.

## Chained worlds (Tier 2)

One long journey through two to four worlds, still one `render(p)`:

1. Give each world its own draw function and its own range of p, with an overlap of about 0.03 to 0.06 where the transition moment (law 8) lives.
2. Inside the overlap, crossfade or wipe between the two worlds' draws, and hide the switch under the transition moment: a flash, a push through a surface, a zoom into a detail that becomes the next world's starting shape.
3. Keep the motion vector continuous across the join: same heading, same speed, same light direction on both sides. Because both worlds share one clock and one camera, the join cannot glitch the way stitched video can, but it can still FEEL like a cut if the motion breaks.
4. Storyboard each world separately and gate each one in the preview. A rejected world is reworked alone.
5. Only the final world needs the composed resting ending. Middle worlds should hand off mid-motion.

**Which worlds chain beautifully:** abstract worlds (light, particles, atmosphere, geometry) chain effortlessly, because any shape can grow out of any other. When a Tier 2 concept is on the fence, go abstract.

## When the subject is a real person

Never draw a realistic likeness in code. Use the person's real photo (only of the user themselves or of someone who has agreed to appear on the site; if it is anyone else, stop and ask) as a cut-out or masked layer inside the scene, graded into the palette, or draw them as a deliberate stylized silhouette or line portrait and show the user before using it.
