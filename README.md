# MD Saydur Rahman — Network Engineering Portfolio

A static, multi-page GitHub Pages portfolio with a purple, interactive 3D network experience.

## Structure

- `index.html` — landing page with the supplied homepage content, project previews and live lab console.
- `about.html` — introduction and physical equipment.
- `skills/index.html` — 3D Network Universe, subnet filters, search, detail panels and the full keyboard-accessible skill list.
- `skills/detail.html?skill=<slug>` — direct, shareable module detail URL.
- `projects/index.html` — 9 project cards.
- `projects/detail.html?project=<slug>` — individual project documentation.
- `achievements/index.html` — TryHackMe and Hack The Box profiles.
- `data/site.json` — shared copy, SEO metadata and the single LinkedIn URL constant.
- `data/skills.json` — all 35 module records and five subnet/category definitions.
- `data/projects.json` — all 9 project records.
- `js/engine/NetworkEngine.js` — shared Three.js canvas, network fabric, links and travelling packets.
- `js/engine/SkillsUniverse.js` — interactive instanced 3D subnet graph for the skill modules.
- `js/pages/` — page-specific scene and interaction modules.
- `js/ui/` — reusable UI helpers.
- `shaders/` — GLSL particle shaders.
- `css/site.css` — responsive glass/cyber theme and WebGL fallback.
- `assets/` — profile portrait, lab topology images and icon sprite.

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
- Desktop cursor: a 6px #F0ABFC dot and a 34px #A78BFA ring; it scales to 1.6× over interactive elements and magnetically pulls up to 10px toward [data-magnetic]. The native OS arrow/hand cursor returns over the header/nav. Touch devices use native touch input.
- The custom cursor is disabled for coarse pointers and reduced motion; the operating-system cursor returns over the navigation.
- The effects toggle, `prefers-reduced-motion`, visibility pause, DPR tier caps, device-based particle counts and adaptive quality ladder (60-frame sampling, DPR reductions, particle reduction and nebula noise reduction) are supported.
- WebGL failures leave the page content and accessible skill list available.

## Content and privacy

The site uses city-level location only: Dhaka, Bangladesh. LinkedIn is the sole professional contact route. The data pages retain the existing module/project descriptions and current public-facing profile information.


## Interactive experience

- The shared WebGL engine runs one persistent canvas and a purple shader nebula on every page. The reusable Network Core is shown on Home and About; the Network Universe is shown on Skills.
- The Skills page offers a force-style 3D Network Universe with subnet hubs, device-shaped skill nodes, orbit controls, link packets, search, category filters, Network/Cluster views and a Ping pulse.
- When WebGL is unavailable or the display is mobile/coarse-pointer, the 35-module accessible list remains available. Tap a skill to open the same explanatory side panel.
- The desktop pointer is rendered with CSS as a violet dot and ring; no cursor image asset is required.
- The Reduce effects control, operating-system reduced-motion preference, page-visibility pause, canvas visibility observer, pixel-ratio cap and adaptive quality reduction are respected.
- The page has no boot loader, spinner or blocking progress screen. Same-origin page links use a prefetched soft swap while keeping the shared WebGL engine and canvas alive. The home camera performs a short, non-blocking push-in; the terminal console cycles the same network command examples displayed on the homepage.

## Image replacements

- Profile photo: `assets/profile.webp` (450×600 source; keep it sharp and crop with the circular portrait frame).
- RIP project topology: `assets/rip.webp`.
- DHCP project topology: `assets/dhcp.webp`.
- Update the corresponding image paths in `index.html`, `about.html`, `projects/detail.html` and `data/projects.json` when replacing these assets.

## Skill graph controls

- Drag to orbit the topology; scroll or pinch to zoom; double-click or Reset view to return to the overview.
- Use subnet chips to filter a category and the search field to highlight matching modules.
- Select a node or the parallel accessible-list item to open the skill panel. Related-skill chips open another module without leaving the page.
- Network and Cluster views rearrange the same module nodes; Ping animates a network-wide pulse.
