# GTA Auraiya — UP 79 Open World

A modular 3D open-world browser game prototype inspired by **Auraiya, Uttar Pradesh (UP 79)**, built with **Vite**, **Three.js (Vanilla JS)**, **HTML5 Canvas procedural textures**, and **Web Audio API** — playable on both **desktop** and **mobile**.

**Live Demo:** https://gta-auraiya.cloud.run  
*(Backup Cloud Run URL: https://gta-auraiya-3zab5yagxa-de.a.run.app)*

---

## Features

- **Geographically Inspired Auraiya (UP 79) Map**
  - **Subhash Chowk** roundabout with bronze Netaji Subhash Chandra Bose statue, stepped granite/sandstone pedestal, iron perimeter fence, marigold/rose flowerbeds, directional road signs, and waving tricolor flag.
  - **Sanjay Gate** grand arched gateway spanning Main Market Road with carved pilasters, twin chhatri domes, warm spotlights, and bilingual Hindi/English signage (`संजय गेट • SANJAY GATE`).
  - **NH-19 (Etawah ↔ Kanpur Highway)** 4-lane corridor, **Phaphund Road**, **Jalaun Road**, **Jalaun Chauraha**, **Main Market**, **Sadar Bazaar**, **Naveen Mandi Samiti**, **District Hospital**, **UP Roadways Bus Stand**, **Satti Talab**, **Shergarh Ghat**, **Tilak Stadium**, and the **Yamuna River**.
  - **Mandir Compounds** (**Badi Devi Mandir**, **Devkali Mahadev Mandir**, **Sai Mandir**) with curved `LatheGeometry` Shikharas, golden Kalash, bhagwa dhwaj flags, hanging brass bells, and warm diya lighting — plus interactive **Darshan & Prasad** (`E` / `ॐ`) with synthesized temple bell sound.
- **Upgraded Indian Town Visuals**
  - 100% HTML5 Canvas-generated textures (zero external broken URLs): weathered brick & plaster facades, open illuminated sweet shops (`Ramakant Sweets`, `Padmalay Bakery Point`, `Guruchela Sweets`, `Auraiya Chai & Samosa`), striped awnings, `UP 79` license plates, and weathered asphalt roads with lane wear & zebra crossings.
  - Multi-part instanced architecture: balconies with iron railings, chhajjas (sunshades), framed glass windows, AC units, rooftop black Sintex water tanks, stair-heads (*mumties*), parked bicycles, neem/banyan trees, and roadside electric poles connected with drooping overhead wires.
- **Drivable Vehicles & Live AI Traffic**
  - **White SUV** (`UP 79 AQ 4201`) with dual-tone Web Audio API horn and **Yellow-Green E-Rickshaw** (`UP 79 ER 0786`) with pulsing Toto horn.
  - Arcade driving physics with `Space` handbrake drift, rear-tire drift smoke particles, body roll/pitch suspension, and elevated chase camera clear of the E-Rickshaw canopy.
  - Autonomous AI traffic (**UP Roadways buses**, **cars**, and **E-Rickshaws**) cruising NH-19, Subhash Chowk, and outer loops.
- **Desktop & Mobile Touch Controls**
  - GTA-style HUD: health bar, cash (`₹`), wanted stars, dynamic district pill, single-line radial SVG speedometer, clickable minimap box + `MAP` button, and full-screen labeled **Auraiya City Map** (`M` / `Tab`).
  - Auto-detected multi-touch mobile controls (with manual `TOUCH` toggle): analog joystick on foot, steering pads + `GAS` / `BRK` / `DRIFT` / `📯` / `EXIT` when driving, touch camera orbit, and safe-area responsive layout.
- **Performance Optimized**
  - `ACESFilmicToneMapping`, warm `HemisphereLight`, directional sunlight shadows, `FogExp2` haze, shared materials, and `InstancedMesh` batching for smooth 60 FPS gameplay.

---

## Controls

| Action | Desktop | Mobile |
|---|---|---|
| Move / Drive | `WASD` / Arrow Keys | Analog Joystick / `◀` `▶` `GAS` `BRK` |
| Sprint | `Shift` | `RUN` |
| Jump / Handbrake Drift | `Space` | `JUMP` / `DRIFT` |
| Enter / Exit Vehicle | `F` | `F RIDE` / `EXIT` |
| Horn | `H` | `📯` |
| Mandir Darshan | `E` | `ॐ` |
| Full-Screen City Map | `M` / `Tab` / Click Minimap | Tap Minimap / `MAP` |
| Mute / Unmute SFX | `N` / `SFX ON` Button | `SFX ON` Button |
| Camera Orbit | Click / Drag Mouse | Drag Open Screen |

---

## Project Structure

```text
gta-auraiya/
├── index.html          # Entry point & mobile viewport config
├── package.json        # Vite + Three.js scripts
├── server.mjs          # Zero-dependency Node static server (Cloud Run)
└── src/
    ├── main.js         # Renderer, lighting, camera, loop & input orchestrator
    ├── world.js        # Auraiya map, landmarks, Canvas textures & colliders
    ├── player.js       # Third-person player controller & animations
    ├── vehicle.js      # SUV, E-Rickshaw, drift physics & Web Audio API synths
    ├── traffic.js      # Autonomous AI buses, cars & E-Rickshaws
    ├── hud.js          # HUD, minimap, full map modal & mobile touch controls
    └── style.css       # Responsive desktop & mobile GTA-style UI styles
```

---

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm start
```

---

## Author & Copyright

**Copyright © 2026 Dev Verma**  
Licensed under the [MIT License](LICENSE).

- **LinkedIn:** [linkedin.com/in/dev-verma-49267927a](https://www.linkedin.com/in/dev-verma-49267927a)
- **Instagram:** [@devverma421](https://www.instagram.com/devverma421?evlk=MWNzbm50emV6NGptbw==)
- **GitHub:** [@Devv51884](https://github.com/Devv51884)
