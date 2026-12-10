# VOXEL FRONTIER

A browser-based 3D voxel sandbox prototype built with Three.js. It is designed to be hosted as a static site on GitHub Pages.

## Play locally
Because this project uses JavaScript modules, run it through a local web server (not by double-clicking `index.html`).

### Python
```bash
python -m http.server 8000
```
Then open http://localhost:8000

## GitHub Pages
1. Create a new GitHub repository.
2. Upload `index.html`, `style.css`, and `game.js` to the repository root.
3. Open **Settings → Pages**.
4. Under Build and deployment, choose **Deploy from a branch**.
5. Select `main` and `/ (root)`, then Save.
6. Wait for GitHub Pages to publish the site.

## Controls
- **W A S D** — move
- **Mouse** — look around (click the play button first)
- **Space** — jump
- **Shift** — sprint
- **Left click** — mine targeted block
- **Right click** — place selected block
- **1–9 / mouse wheel** — select hotbar slot
- **E** — inventory
- **Esc** — pause / release mouse

## Included in this first playable build
- Procedurally generated block terrain, hills, beaches, water and trees
- First-person movement, jumping, gravity and basic block collision
- Block mining and placement
- Survival and Creative modes
- Hotbar and inventory selection
- Health and hunger meters
- Day/night lighting cycle
- Save/load in browser local storage
- Responsive game HUD and pause menu

## Notes
- Three.js is loaded from jsDelivr, and the fonts are loaded from Google Fonts. An internet connection is required on first load.
- This is an original voxel sandbox prototype, not Mojang's Minecraft. It does not use Minecraft's code, assets, branding or textures.
- This is an early playable foundation. Crafting recipes, hostile/peaceful mobs, sound, chunk streaming, mobile touch controls and multiplayer are not included yet.
