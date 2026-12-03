---
name: m2-brand
description: Brand facts, visual identity, voice and action order for the M2 Флорингс website (m2-website-new). Load it before any page, component, copy, image or design work on this site, and whenever writing Bulgarian user-facing text, choosing colours or type, naming a product feature for people, or deciding what a button should do. Keywords - М2, M2 Флорингс, бордо, Onest, шоурум, запитване, човешки език, клас 32, design tokens, макет, _start.
---

# M2 Флорингс — марката

Use this together with `CLAUDE.md` (rules) and `DECISIONS.md` (settled decisions). If they disagree with this file,
`DECISIONS.md` wins, then `CLAUDE.md`. Update this file when a brand decision changes.

## Who M2 is

- **М2 Флорингс** — direct importer of floors, wall panels, interior doors, tiles and sanitaryware from European makers,
  for homes, offices and public buildings. Old site: https://m2-bg.com.
- **Showroom:** София, бул. Симеоновско шосе 120. **Phone:** +359 885 28 10 01.
- **Inquiries go to** office@m2-bg.com; „За професионалисти“ → contract@m2-bg.com.
- **Working hours, warranty, manufacturer details:** only from the data. If missing, leave empty. Never invent.
- All values live in `content/site.ts`. Do not retype them in components.

## What the site is for

The site does **not** sell online: no cart, no checkout, no orders, no online payment. Every page leads to one of
three actions, in this order:

1. **Visit the showroom** (the main action, the most visible button).
2. **Call** +359 885 28 10 01.
3. **Send an inquiry.** An inquiry for a quote is allowed, from a product page and from „Моята стая“.

## Sections (always six, in this order)

Подове · Стени · Врати · Баня · Навън · За професионалисти — `config/sections.ts`.

## Visual identity (from the approved mockup in `_start/`)

The approved look is law. Do not "improve" it. Values live only in `styles/tokens.css`.

| What | Value |
|------|-------|
| Background | `#F7F4F2` (warm off-white) |
| Text / secondary | `#241A1C` / `#6B5F61` |
| Brand wine (бордо) | `#7A1F2E`, hover `#5C1421` |
| Soft wine panels | `#EFE3E2`, hover `#F1E4E2` |
| Lines / button & chip borders | `#E2D8D6` / `#D6CAC8` |
| Footer | bg `#241A1C`, text `#D9CCCD`, labels `#B9A9AB`, divider `#4A3B3E` |
| Font | **Onest** 300–700 |
| Hero title | 82 px, weight 400, −0.035em |
| Section titles | up to 46 px, weight 400, −0.025em |
| Small labels | 13 px, uppercase, 0.08em (the only place for capitals) |
| Container | 1352 px, side padding 44 px (20 px on phones) |
| Radii | hero frame 22 (12 px inset), cards 18, logo 9, buttons and chips fully round |
| Motion | rise-in 1 s `cubic-bezier(.2,.7,.2,1)`, delays .12/.26/.4/.6 s; hero zoom 1.09→1 over 9 s; card image hover 1.045 over 1 s and the round arrow turns wine; house dots pulse; sections fade in on scroll. All off under `prefers-reduced-motion`. |
| Logo | „m²“ in a wine square (radius 9) + „Флорингс“ — `components/Logo.tsx`, until an official file arrives |

The mockup is desktop only. Mobile versions follow the same style: same tokens, same radii, same motion, 20 px padding.

## Voice (Bulgarian, human)

- Everything on the site is in Bulgarian. Plain words a homeowner uses. Polite „Вие“ form.
- **Human language first, the technical term second, as a hint.** Examples:
  - „За дом с деца и домашни любимци“ (клас 32)
  - „Издържа на вода — става за баня“ (водоустойчив, клас на влагоустойчивост)
  - „Може върху подово отопление“
- Durability scale shown to people: спалня → целия дом → дом с деца и животни → офис и магазин.
- Moisture: не / кухня и коридор / баня.
- Colour groups: бял / светъл / естествен / сив / тъмен.
- Short sentences. No hype words („уникален“, „перфектен“, „революционен“), no exclamation marks, no emoji.
- No ALL CAPS except the 13 px labels. Numbers use tabular figures.
- Prices: euro, VAT included („24,90 € / м² с ДДС“). No price → „Цена при запитване“.

## Data honesty

- Prices, specs, brands and variants come only from the data (`lib/catalog/`). Never invent them.
- Demo data is allowed only temporarily and must be visibly marked „демо“.
- Every image is checked for text, profanity, foreign logos and watermarks before it is used.
- The mockup images in `public/img/` are temporary placeholders until real photos arrive.

## Quick checklist before finishing any page

1. Is the showroom the main action, then phone, then inquiry?
2. Any hardcoded colour, size, radius or duration in a component? Move it to `tokens.css`.
3. Any invented number, price, brand or spec? Remove it or take it from the data.
4. Is every technical term explained in human words?
5. Does it look like `_start/` on desktop and keep the same style at 390 px?
6. Logged in `DESIGN.md` (design) or `DECISIONS.md` (decision)?
