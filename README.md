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
- `js/engine/NetworkEngine.js` — shared Three.js canvas, network fabric, links and travelling packets.
- `js/engine/SkillsUniverse.js` — interactive force-style 3D graph for the skill modules.
- `js/pages/` — page-specific scene and interaction modules.
- `js/ui/` — reusable UI helpers.
- `shaders/` — GLSL particle shaders.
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

Place the image under `assets/`, then update the corresponding image filename in `data/projects.json` or the image path in the page template. Keep meaningful alt text. The profile asset used throughout the website is `assets/saydur-profile-cyber.webp`.

## Deploying to GitHub Pages

1. Open repository **Settings → Pages**.
2. Select **Deploy from a branch**.
3. Choose `main` and `/(root)`.
4. Save, then open the published Pages URL after the deployment workflow has completed.
5. For each update, commit the changed static files to `main`; no Node build process is required.

## Accessibility and performance

- A parallel semantic list exposes all skills even when WebGL is unavailable.
- The native browser cursor is replaced with the supplied neon pointer design on desktop and an interactive-hand variant on links; touch devices use their native touch input.
- The custom cursor is disabled for coarse pointers and reduced motion.
- The effects toggle, `prefers-reduced-motion`, visibility pause, pixel-ratio cap, mobile particle reduction and adaptive particle reduction are supported.
- WebGL failures leave the page content and accessible skill list available.

## Content and privacy

The site uses city-level location only. LinkedIn is the sole professional contact route. No phone, email, street address or contact form is included. The data pages retain the existing module/project descriptions while excluding education details.
