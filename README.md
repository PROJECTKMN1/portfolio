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

The import map in each page pins Three.js 0.187.0, GSAP 3.15.1 (stable) and Lenis 1.3.30. There is no bundler or build step. The JavaScript is loaded as native ES modules from static GitHub Pages files.

## Editing content

Edit the JSON records, not the page templates:

- To update a skill, edit its item in `data/skills.json`. The same record powers the 3D graph, side panel, search and accessible list.
- To add a skill, add its record to `modules` and include its ID in the relevant category's `skills` array.
- To update or add a project, edit `data/projects.json`; the project directory is rendered from that data. Use a stable lowercase slug for the `detail.html?project=<slug>` URL.
- LinkedIn is configured once in `data/site.json` under `config.linkedinUrl`. The page scripts apply this value to every LinkedIn anchor and the Person JSON-LD.

## Replacing images

Place the image under `assets/`, then update the corresponding image filename in `data/projects.json` or the image path in the page template. Keep meaningful alt text. The profile asset used throughout the website is `assets/profile.webp`. Replace that exact file inside the `assets/` folder to update the portrait everywhere. Use an original sharp portrait of at least 1200 × 1400 pixels (ideally 1600 × 1856 or higher), saved as WebP quality 90–95 or PNG, and crop it close to the existing 420:487 portrait ratio. Avoid screenshots, messaging-app copies and upscaled small images.

## Deploying to GitHub Pages

1. Open repository **Settings → Pages**.
2. Select **Deploy from a branch**.
3. Choose `main` and `/(root)`.
4. Save, then open the published Pages URL after the deployment workflow has completed.
5. For each update, commit the changed static files to `main`; no Node build process is required.

## Accessibility and performance

- A parallel semantic list exposes all skills even when WebGL is unavailable.
- The desktop pointer is a 6px violet dot with a 34px lavender ring. The native browser cursor returns over the header/navigation and on touch devices.
- The custom cursor is disabled for coarse pointers and reduced motion.
- Rendering tiers: desktop 1,600 particles; tablet 900; phone 450; low tier 250. DPR caps and adaptive reductions lower render cost when frame times rise.
- LOW tier is selected for hardware concurrency or device memory at or below four, or `prefers-reduced-data`.
- The Reduce effects control and `prefers-reduced-motion` reduce animation; the WebGL loop pauses while the document is hidden.
- WebGL failures leave the page content and accessible skill list available.

## Content and privacy

The site uses city-level location only: Dhaka, Bangladesh. LinkedIn is the sole professional contact route. The data pages retain the existing module/project descriptions while excluding education details.


## Interactive experience

- The shared WebGL canvas runs behind every page and draws a purple nebula plus circular GPU particles. Page IDs select scene variants.
- The home and About pages reuse the Network Core 3D object. The Skills page offers the 35-module Network Universe with subnet hubs, node shapes, orbit controls, circular link packets, search, category filters, Topology/Cluster/Timeline views and a Ping pulse.
- When WebGL is unavailable, the device is low tier, or input is touch/coarse, the 35-module accessible list remains available. Tap a skill to open the same explanatory panel.
- The pointer artwork is `assets/cursor-black-neon.svg`. Replace it to customise the desktop pointer; interactive elements use the normal pointer cursor.
- The Reduce effects control, operating-system reduced-motion preference, page-visibility pause, canvas visibility observer, pixel-ratio cap and adaptive quality reduction are respected.
- No boot screen, spinner, or cinematic intro blocks the first paint. The terminal console cycles the network command examples displayed on the homepage.

## Skill graph controls

- Drag to orbit the topology; scroll or pinch to zoom; double-click or Reset view to return to the overview.
- Use subnet chips to filter a category and the search field to highlight matching modules.
- Select a node or the parallel accessible-list item to open the skill panel. Related-skill chips open another module without leaving the page.
- Topology, Cluster and Timeline morph the same module nodes; Ping animates a network-wide pulse.

## Image and device notes

- `assets/profile.webp`, `assets/rip.webp` and `assets/dhcp.webp` are the active image paths.
- The RIP and DHCP project records in `data/projects.json` use the lowercase asset names. The previous image paths have been removed.
- Project-card images are created with intrinsic dimensions, descriptive alt text, lazy loading and asynchronous decoding.
- The site is static and has no build step. Browser-side validation is still required at 360, 390, 768, 1024 and 1440 CSS pixels, including DPR 1, 2 and 3.

## Deployment verification checklist

- Confirm the existing copy and all 9 project slugs are unchanged.
- Search the built source for education details, email addresses, phone numbers, `mailto:` and `tel:`.
- Confirm every LinkedIn anchor is populated from `data/site.json` and opens in a new tab.
- Confirm no loader, boot-screen or intro nodes remain in the DOM.
- Confirm all `<img>` elements have explicit dimensions, descriptive alt text and appropriate loading/decoding attributes.
- Inspect circular particles at DPR 1, 2 and 3 and verify the pointer force stops while hovering the navigation.
- Test page transitions, reduced-motion behavior, low-tier mode and mobile scrolling on a real phone.
- Run Lighthouse and record the mobile Performance, Accessibility, Best Practices and SEO scores; do not claim target scores without a measured report.
