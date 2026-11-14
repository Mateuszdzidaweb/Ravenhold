# Tripo — trial on the archer's assets (from 14 Nov 2026)

A second model supplier next to Meshy (`assets/meshy-month1.md`), tried first on the archer only. Tool: `tools/tripo.mjs`
(`npm run tripo -- --balance | --shape | --texture | --rig | --anim`), asset list `assets/manifest.tripo.json`.

**Prices** (Tripo's pricing page, November 2026; 1 credit = $0.01): text-to-3D shape without texture 10 credits, standard
texture 10 (HD 20), auto-rig 25, each retargeted animation 10. Failed tasks aren't charged. The account had 0 credits when
the key was added; credits are bought on the pricing page (from $1).

**Rules:** shapes first and shown for approval; textures only on approved shapes; the hero's rig and animations last.

**Plan:**
- Bows for tiers 4 and 5 (`tbow_t3` Recurve Bow, `tbow_t4` Warden Bow): the game has Meshy bows only for tiers 1–3.
- Crossbows (`tcrossbow_t0`–`t2`): the game's are code-built in Blender.
- A Tripo take on the player archer (`player_archer_t`), shape only, to compare with the Meshy one before deciding on
  a rig (25) and animations (8 × 10). Tripo's v3 biped presets: idle, walk, run, shoot, hurt, fall, dive, slash, jump,
  climb, turn. The game's Meshy archer has 14 clips (aim, multi, power, explode, rain, drink have no Tripo preset).

## Log
