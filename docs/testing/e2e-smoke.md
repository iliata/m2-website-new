# Production browser smoke tests

Run from the repository root with its installed Node dependencies and a local Playwright Chromium binary.

```powershell
npm run build
npm run test:e2e:smoke
```

The npm script starts the production build on `127.0.0.1:3097`, runs both Chromium projects and stops the server. An existing process on that port is an error. Playwright comes from the repository’s existing `playwright` package. Set `PLAYWRIGHT_BROWSERS_PATH` to an existing browser cache when needed. The config also recognizes this workspace’s `D:/dev-cache/ms-playwright`.

For the local Windows offline font setup, keep the existing response fixture and font files under the ignored `.tmp/agent-auth-offline-fonts/` directory. Run the following in PowerShell. The smoke fixture serves the corresponding font files to the browser on their exact loopback URLs.

```powershell
$env:NEXT_TELEMETRY_DISABLED='1'
$env:NEXT_FONT_GOOGLE_MOCKED_RESPONSES=(Resolve-Path .tmp/agent-auth-offline-fonts/responses.cjs).Path
npm run build
$env:M2_SMOKE_FONT_FIXTURE=(Resolve-Path .tmp/agent-auth-offline-fonts).Path
npm run test:e2e:smoke
```

Rebuild after application or catalog changes, including the admin content migration. Run the full suite before handing off changes. While investigating a failure, add `-- --project 390x844 -g "Finder"` to the npm smoke command to select one journey.

## What runs at both widths

| Journey | Coverage |
| --- | --- |
| Home and navigation | The five departments, Rooms, Visualizer, Showroom and Promotions via the desktop or mobile header. |
| Catalog and variant (T01/T02) | Floors → laminate → a Balterio series. Switching variant changes the main image source. The chosen variant has unknown stock and shows the stock inquiry label. |
| Product codes (T02) | The visible code should change when selecting Oak Urban in Balterio Vitality Jumbo Aqua. |
| Inquiries | Product phone and inquiry links, contact page inquiry link and an inline validation error on each empty form. The browser fixture blocks all writes. |
| Showroom and contacts | Street address, phone, opening hours and a rendered open/closed state on both routes. |
| Finder | Living room → floor → light wood yields a non-empty list with a working result control. |
| Visualizer | The example living room loads and displays actual catalog-backed material choices. |
| 3D house | Open the 3D room selector and choose a room to reveal product choices. |
| WebGL refusal (T10) | With WebGL disabled, the visualizer leads to the showroom and the Rooms page still leads to room products and the catalog. |
| Redirects | Nine legacy paths from `data/redirects.json`, including a paginated URL and a product. Each returns a single 301 or 308 to a same-origin 200 page. |
| Crawling and 404 | Verify `robots.txt`, parse the sitemap response shape and open the branded 404 with its way back to the catalog. |
| Product image alt | Audit product photos on every browser-visited screen. Check literal alt on representative thumbnails and swatches in a separate test. |

Each HTML screen also checks document width, keyboard access to the first desktop department or the mobile menu control, and a visible focus indicator. Uncaught errors, unexpected browser console errors and attempted writes fail the run, including on journeys that carry an expected failure.

## Expected failures on the current catalog

| Journey | Page | What the test observes at 390×844 and 1440×900 |
| --- | --- | --- |
| Product codes (T02) | `/podove/laminat/balterio-vitality-jumbo-aqua` | Numeric catalog codes `6965283119737864210` and `6965283119737864212` are suppressed. The variant link still changes the page URL. |
| 3D house | `/pomeshtenia` | The current Rooms page renders the RoomPicker. The 3D house launch control is absent, so the 3D product list cannot be exercised. The Rooms route itself is covered by the passing fallback journey. |
| Product image alt | Catalog lists, product, finder results and visualizer | Tiles, thumbnails and swatches use `alt=""` inside labeled controls. The parent still has an accessible name. The requested literal alt requirement fails. |

Keep the assertions and remove each `test.fail` marker when the corresponding behavior changes. An unexpected pass fails the run and prompts a review.

## Offline reports

`reports/e2e-smoke/network.json` and `network.md` contain the attempted external hostnames by route and viewport, journey status and timings, and the counts of empty alt attributes inside labeled product controls. Network counts describe intercepted attempts, including repeat visits and Next image optimizer targets. Service workers are disabled, the browser blocks non-local HTTP and WebSocket requests, and the production process runs with a loopback socket guard. Report files and traces stay local.

The console check filters Chromium load errors only when their resource URL matches a request explicitly blocked by the fixture, plus the expected resource error on the test’s branded 404 document. The JSON report records which filters fired.
