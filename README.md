# MD Saydur Rahman — Network Engineering Portfolio

A static, multi-page GitHub Pages portfolio with an immersive network-themed WebGL layer.

## Structure

- `index.html` — landing page with the supplied homepage content, project previews and live lab console.
- `about.html` — introduction and physical equipment.
- `skills/index.html` — 3D Network Universe, filters, search and the full keyboard-accessible skill list.
- `skills/detail.html?skill=<slug>` — direct, shareable module detail URL.
- `projects/index.html` — 9 project cards.
- `projects/detail.html?project=<slug>` — individual project documentation.
- `achievements/index.html` — TryHackMe and Hack The Box profiles.
- `data/site.json` — shared copy, SEO metadata and the single LinkedIn URL constant.
- `data/skills.json` — all 35 module records and five subnet/category definitions.
- `data/projects.json` — all 9 project records.
- `js/engine/NetworkEngine.js` — one shared WebGL renderer, purple nebula, GPU particle field and adaptive quality tiers.
- `js/engine/NetworkCore.js` — reusable central crystal, device nodes, orbit rings and packet links on the home and About pages.
- `js/engine/SkillsUniverse.js` — interactive force-style 3D graph for the skill modules.
- `js/pages/` — page-specific scene and interaction modules.
- `js/ui/` — reusable UI helpers.
- `shaders/` — GLSL nebula and circular particle shaders.
- `css/site.css` — responsive glass/cyber theme and WebGL fallback.
- `assets/` — portrait, original lab topology images, icons and cursor artwork.

## Pinned browser libraries

The import map in each page pins Three.js 0.187.0 and GSAP 3.15.1. Both are dynamically loaded only on supported desktop devices; scroll behavior uses the browser's native implementation. There is no bundler or build step. The JavaScript is loaded as native ES modules from static GitHub Pages files.

## Editing content

Edit the JSON records, not the page templates:

- To update a skill, edit its item in `data/skills.json`. The same record powers the 3D graph, side panel, search and accessible list.
- To add a skill, add its record to `modules` and include its ID in the relevant category's `skills` array.
- To update or add a project, edit `data/projects.json`; the project directory is rendered from that data. Use a stable lowercase slug for the `detail.html?project=<slug>` URL.
- LinkedIn is configured once in `data/site.json` under `config.linkedinUrl`. The page scripts apply this value to every LinkedIn anchor and the Person JSON-LD.

## Replacing images

Place the image under `assets/`, then update the corresponding image filename in `data/projects.json` or the image path in the page template. Keep meaningful alt text. The profile asset used throughout the website is `assets/profile.jpg`. Replace that exact file inside `assets/` to update the portrait everywhere. Keep it as a real JPEG (not a PNG/WebP renamed to `.jpg`), use a sharp source of at least 1200 × 1400 pixels and crop close to the 420:487 portrait ratio. Keep the file below 400 KB. Avoid screenshots, messaging-app copies and upscaled small images.

## Deploying to GitHub Pages

1. Open repository **Settings → Pages**.
2. Select **Deploy from a branch**.
3. Choose `main` and `/(root)`.
4. Save, then open the published Pages URL after the deployment workflow has completed.
5. For each update, commit the changed static files to `main`; no Node build process is required.

## Accessibility and performance

- A parallel semantic list exposes all skills even when WebGL is unavailable.
- The normal arrow pointer has a dark fill, lavender outline and restrained purple glow; links keep the standard hand pointer.
- Three.js and GSAP are loaded only on capable desktop devices. Mobile, reduced-data and low-resource devices keep the lightweight HTML/CSS version.
- Rendering budgets: desktop 900 particles / 40 FPS / DPR 1.5; tablet 450 / 30 FPS / DPR 1.25; phone 220 / 24 FPS / DPR 1; low tier 120 / 20 FPS / DPR 0.85.
- Coarse-pointer and narrow-screen devices skip the 3D libraries. CPU/device memory limits and `prefers-reduced-data` select the low tier.
- The normal arrow pointer uses a dark fill, lavender outline and a restrained purple neon glow. Links and buttons retain the browser's standard hand pointer; touch devices retain native touch input.
- 3D libraries are dynamically loaded only on capable desktop devices. Mobile, reduced-data, reduced-motion and low-resource devices use the lightweight HTML/CSS fallback.
- Rendering tiers: desktop 900 particles at up to 40 FPS and DPR 1.5; tablet 450 at 30 FPS and DPR 1.25; phone 220 at 24 FPS and DPR 1; low tier 120 at 20 FPS and DPR 0.85. Adaptive reductions lower the load further when frame times rise.
- LOW tier is selected for CPU/device memory at or below four, or when the browser requests reduced data. Coarse-pointer and narrow-screen devices skip the 3D libraries entirely.
- The Reduce effects control and `prefers-reduced-motion` reduce animation; the WebGL loop pauses while the document is hidden.
- WebGL failures leave the page content and accessible skill list available.

## Content and privacy

The site uses city-level location only: Dhaka, Bangladesh. LinkedIn is the sole professional contact route. The portfolio focuses on existing technical project and skill content.


## Interactive experience

- The shared WebGL canvas runs behind every page and draws a purple nebula plus circular GPU particles. Page IDs select scene variants.
- The home and About pages reuse the Network Core 3D object. The Skills page offers the 35-module Network Universe with subnet hubs, node shapes, orbit controls, circular link packets, search, category filters, Topology/Cluster/Timeline views and a Ping pulse.
- When WebGL is unavailable, the device is low tier, or input is touch/coarse, the 35-module accessible list remains available. Tap a skill to open the same explanatory panel.
- The pointer artwork is `assets/cursor-black-neon.svg`: a standard arrow silhouette with a soft purple glow. Interactive elements retain the normal hand pointer.
- The Reduce effects control, operating-system reduced-motion preference, page-visibility pause, pixel-ratio cap and adaptive quality reduction are respected.
- System font stacks avoid a render-blocking external font request. JSON is fetched only for the page that needs it, navigable HTML is prefetched on desktop hover/focus, and scrolling uses the browser's native implementation.
- No boot screen, spinner, or cinematic intro blocks the first paint. The terminal console cycles the network command examples displayed on the homepage.

## Skill graph controls

- Drag to orbit the topology; scroll or pinch to zoom; double-click or Reset view to return to the overview.
- Use subnet chips to filter a category and the search field to highlight matching modules.
- Select a node or the parallel accessible-list item to open the skill panel. Related-skill chips open another module without leaving the page.
- Topology, Cluster and Timeline morph the same module nodes; Ping animates a network-wide pulse.

## Image and device notes

- `assets/profile.jpg`, `assets/rip.png` and `assets/dhcp.png` are the active image paths. Their file extensions match their actual JPEG/PNG contents; the campus topology remains a true WebP.
- The RIP and DHCP project records in `data/projects.json` use the lowercase asset names. The previous image paths have been removed.
- Project-card images are created with intrinsic dimensions, descriptive alt text, lazy loading and asynchronous decoding.
- The site is static and has no build step. GitHub Actions checks JavaScript syntax, page references, image signatures, image/file size budgets and key performance regressions on pushes and pull requests. Real-device and Lighthouse measurements are still required at 360, 390, 768, 1024 and 1440 CSS pixels, including DPR 1, 2 and 3.

## Deployment verification checklist

- Confirm the existing copy and all 9 project slugs are unchanged.
- Confirm no personal contact details are present in the published source.
- Confirm every LinkedIn anchor is populated from `data/site.json` and opens in a new tab.
- Confirm the page content is visible and interactive at first paint.
- Confirm all `<img>` elements have explicit dimensions, descriptive alt text and appropriate loading/decoding attributes.
- Inspect circular particles at DPR 1, 2 and 3 and verify the pointer force stops while hovering the navigation.
- Test page transitions, reduced-motion behavior, low-tier mode and mobile scrolling on a real phone.
- Run Lighthouse and record the mobile Performance, Accessibility, Best Practices and SEO scores; do not claim target scores without a measured report.
