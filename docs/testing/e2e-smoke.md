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
| Product codes (T02) | Selecting Oak Urban in Balterio Vitality Jumbo Aqua and sending the product inquiry posts that variant's code (`6965283119737864212`), name and page. The code itself is not shown on the page (`DECISIONS.md` №29). The fixture answers this one POST locally with a demo reply, so nothing reaches the server. |
| Inquiries | Product phone and inquiry links, contact page inquiry link and an inline validation error on each empty form. The browser fixture blocks all writes, except the one captured inquiry of the T02 journey, which it answers itself. |
| Showroom and contacts | Street address, phone, opening hours and a rendered open/closed state on both routes. |
| Finder | Living room → floor → light wood yields a non-empty list with a working result control. |
| Visualizer | The example living room loads and displays actual catalog-backed material choices. |
| 3D house | Skipped: the house is hidden by the owner's decision (`DECISIONS.md` №53). |
| WebGL refusal (T10) | With WebGL disabled, the visualizer leads to the showroom and the Rooms page still leads to room products and the catalog. |
| Redirects | Nine legacy paths from `data/redirects.json`, including a paginated URL and a product. Each returns a single 301 or 308 to a same-origin 200 page. |
| Crawling and 404 | Verify `robots.txt`, parse the sitemap response shape and open the branded 404 with its way back to the catalog. |
| Product image alt | Standalone product photos need descriptive alt text. Image-only links and buttons need an accessible name. Empty alt is acceptable inside a named control. The dedicated test also checks thumbnails and swatches after they load in the visualizer. |

Each HTML screen also checks document width, keyboard access to the first desktop department or the mobile menu control, and a visible focus indicator. Uncaught errors, unexpected browser console errors and attempted writes fail the run, on every journey.

## Skipped by the owner's decision

| Journey | Page | Why |
| --- | --- | --- |
| 3D house | `/pomeshtenia` | The 3D house is hidden (`DECISIONS.md` №53) and the Rooms page shows the RoomPicker. The test is marked `test.skip` with that reference and appears as `SKIPPED` in the report. The Rooms route itself is covered by the passing fallback journey. Remove the skip when the house returns. |

There are no expected failures. The numeric catalog codes stay hidden on the product page (`DECISIONS.md` №29), so the T02 journey checks the inquiry payload instead of visible text.

## Offline reports

`reports/e2e-smoke/network.json` and `network.md` contain the attempted external hostnames by route and viewport, journey status and timings, and any product image accessibility issues. Network counts describe intercepted attempts, including repeat visits and Next image optimizer targets. Service workers are disabled, the browser blocks non-local HTTP and WebSocket requests, and the production process runs with a loopback socket guard. Report files and traces stay local.

The console check filters Chromium load errors only when their resource URL matches a request explicitly blocked by the fixture, plus the expected resource error on the test’s branded 404 document. The JSON report records which filters fired.
