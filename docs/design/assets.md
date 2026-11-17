# Ravenhold design: Asset pipeline

Models, textures, icons and sounds: the tools that make them and where they go. Part of the design document, split by system on 17 Nov 2026; the index, known issues and roadmap are in [DESIGN.md](../../DESIGN.md). Section numbers are the old document's, so references like "DESIGN.md 3.3" still find their place.

## 6. Asset pipeline

- **Meshy** (`tools/meshy.mjs`): text → 3D model → textures → automatic skeleton → animation clips. One job at a time, and resumable (progress saved in `assets/raw/<id>/state.json`) so nothing is paid for twice. The API key goes in `.env` (excluded from git).
- **Blender 5.2** (`tools/blender_prep.py`, runs without opening the app): scale to real height, origin at the feet, rename clips to `idle walk run attack hit death`, cap textures at 1024 px, compress, export GLB to `public/models/` and render a preview image.
- **One command:** `npm run assets [ids…]` runs both steps and writes `public/models/index.json`.
- **Item models, built in Blender** (`tools/blender_items.py`, `npm run items [bases…]`, no Meshy credits needed): every weapon and shield is modelled from code in Blender, so the set can be rebuilt or extended at any time.
  - **Three looks per base**, chosen by item tier: crude (tier 0), forged (tiers 1–2), ornate (tiers 3–4).

    | Base | Crude | Forged | Ornate |
    |---|---|---|---|
    | One-handed sword | rusted blade, wheel pommel | arming sword with fuller, wrapped grip | blackened runed blade (glowing blue runes), gold scrolled guard, ruby pommel |
    | Two-handed sword | rusted greatsword | zweihänder with leather ricasso and parrying hooks | wavy flamberge with red runes, gold guard |
    | Hammer | iron-banded wooden mallet | forged war maul with langets | flanged black doom hammer, gold trim, spikes, glowing core |
    | Bow | short self bow | pale longbow with horn nocks | dark recurve with gold fittings |
    | Crossbow | wooden prod | steel prod and stirrup | steel prod, gold bands |
    | Shield | domed buckler, iron rim and boss | red heater shield with a gold cross | black heater with a steel cross pattée, gold rim and rivets |

  - **Modelling:** blades have a lenticular cross-section with a fuller and an ogive point; hilts, pommels and grips are turned profiles; guards, bow limbs, prods and rims are swept tubes; shields are bowed outward. Edges are bevelled.
  - **Textures** are generated in the script (brushed and rusted steel, iron, gold, wood grain, wrapped leather, worn paint over wood), each with a normal map, 256 px and embedded as JPEG. About 1.6–2 MB for all 18 models, 1–3k triangles each.
  - **Conventions:** the grip is at the origin, the blade or shaft runs along +Y in glTF, and a shield's face points along +Z. Empties `trail_base` / `trail_tip` mark where the swing trail is drawn.
  - **Icons:** a 128 px transparent icon is rendered in Blender (Eevee, three-point light) next to every model, in `public/models/items/icons/`, and the inventory, vendor and equipment slots use them.
- **Armour models, built in Blender** (`tools/blender_armour.py`, `npm run armour [slots…]`): five looks per slot, one per tier, matching the item names.

  | Tier | Helmet | Body | Gloves | Boots |
  |---|---|---|---|---|
  | 0 | stitched leather cap with ear flaps | quilted padded jack, high collar, padded skirt and sleeves | cloth wraps | cloth wraps bound with leather thongs |
  | 1 | mail coif, open face, flaring to the shoulders | leather jerkin, crossed straps, buckled belt, riveted shoulder caps, tabbed skirt | leather gloves | leather boots, turned cuff, strap |
  | 2 | banded nasal helm with a mail curtain | mail hauberk to mid-thigh, elbow sleeves, belt | studded leather gloves | tall riding boots, flared cuff, spur |
  | 3 | barbute with a T-shaped opening and crest | red brigandine with a field of rivets, steel shoulder plates, mail skirt | mail gauntlets with a knuckle plate | greaves and knee cops over leather |
  | 4 | flat-topped great helm, eye slits, breaths, gold cross | plate cuirass: ridged breastplate, gorget, faulds, tassets, layered pauldrons, elbow and forearm plates | plate gauntlets | full greaves and segmented sabatons |

  - **Fitting:** armour has to move with the body, so each set is modelled around the figure's own measurements (`src/render/hero.js`) and split into one piece per joint, each in that joint's own space: `head`, `torso`, `skirt_f` / `skirt_b` (on the tunic panels, so skirts swing with the legs), `sh_n` / `sh_p`, `el_n` / `el_p`, `hand_n` / `hand_p`, `knee_n` / `knee_p`, `ankle_n` / `ankle_p` (`_n` is the −x side).
  - **Rarity:** pieces made of the `trim` material (rims, bands, rivets, buckles) take the rarity colour in game: brass, gold, bronze, or glowing red-gold.
  - **Loading:** icons are rendered alongside the models into `public/models/armour/icons/`. About 3.7 MB for all 20 sets. Tiers 0–2 preload; tiers 3–4 load the first time someone wears or drops one. The code-built pieces in `armour.js` stand in until a set has loaded, and they're still used by the Classic theme.
- **Town buildings, built in Blender** (`tools/blender_buildings.py`, `npm run buildings`), Dark fantasy only:
  - **Geometry:** every building is built to its exact footprint and floor count from `BUILDINGS` in `shared/world.js`. That includes stone plinths, masonry or limewashed walls, half-timber framing, jetties on brackets, windows with frames, sills, shutters and flower boxes, doors, tiled roofs laid in courses with ridge tiles and moss, and chimneys with pots.
  - **One file:** all buildings go into `public/models/buildings.glb`, one node per building id, sharing textures (about 4 MB).
  - **In the game:** each building gets its own copies of its materials, so it can fade when you walk behind it. Roof and plaster colours are tinted per building. `glassLit` panes glow at night, and `smoke_<id>` markers place the chimney smoke. Classic and High fantasy keep the code-built houses.
- **Roads and grass (Dark fantasy):**
  - **Streets:** rounded corners where streets meet; ragged edges where cobbles break into dirt; a muddy verge.
  - **Gate road:** the dirt track wanders, with wheel ruts that catch the light.
  - **Puddles:** in hollows and ruts.
  - **Meadow:** patches of lush, dry and mossy grass. The grass is about 3× denser, drawn in 10 m chunks so off-screen grass is skipped.
- **Shared Blender tooling** lives in `tools/blender_lib.py` (generated textures, PBR materials, the mesh builder). `npm run models` rebuilds weapons and armour together.
  - **In game** (`src/render/item-models.js`): models load in the background after the start screen and are shared between characters. A character holds the model for its equipped item's tier (the server sends `wq`/`sq` = tier × 4 + rarity + 1), dropped weapons and shields lie on the ground as their model, and the old code-built shapes stay as a stand-in until a model has loaded.
- **Model standards:**
  - characters about 20k triangles, props 2–8k
  - one material where possible
  - feet at y = 0, facing +z
  - characters in A-pose before rigging

**Asset list**
| Asset | Status |
|---|---|
| Bandit | ✅ done |
| Weapons and shields (18 models + icons, Blender) | ✅ done |
| Armour: helmet, body, gloves, boots (20 sets + icons, Blender) | ✅ done |
| Player archer (Meshy model + 14 clips) | ✅ done (Dark fantasy) |
| Player warrior | ⏳ next |
| Captain (own model) | ⏳ blocked on Meshy credits |
| Props (barrel, crate, cart, well, stall, lamp, anvil, tent) | ⏳ blocked on Meshy credits |

---
