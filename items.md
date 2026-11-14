# Ravenhold items

<!-- Generated from shared/items.js by `npm run items:md`. Edit the items there, then run it again. The same data is on /dashboard. -->

**11 item types** · 5 tiers each (named by item level) · 4 rarities · 17 affixes · 220 type × tier × rarity combinations

Every item is rolled when it drops: its type and item level fix the name and base stats, its rarity multiplies them and decides how many random affixes it gets. The ranges below are exactly what the generator can roll.

## Rarity

| Rarity | Share of dropped items | Affixes | Base stats | Affix values | Price |
|---|---|---|---|---|---|
| **Normal** | 78.0% | 0–0 | ×1 | ×1 | ×1 |
| **Rare** | 18.0% | 2–3 | ×1.05 | ×1 | ×3 |
| **Unique** | 3.8% | 3–4 | ×1.15 | ×1.25 | ×8 |
| **Legendary** | 0.20% (1 in 500) | 4–5 | ×1.3 | ×1.5 | ×20 |

A normal creature drops an item 12% of the time; an elite always drops one and has a 25% chance of a second. Item Rarity found raises the odds of everything above Normal. Necklaces always have at least one affix.

## Item types

| | Item | Slot | Class | Base stats (item level 1) |
|---|---|---|---|---|
| <img src="public/models/items/icons/sword1_v1.png" width="40" alt=""> | [One-handed Sword](#one-handed-sword) | Weapon | Warrior | Damage 6–11, 1.3/s, 1.8 m |
| <img src="public/models/items/icons/sword2_v1.png" width="40" alt=""> | [Two-handed Sword](#two-handed-sword) | Weapon | Warrior | Damage 11–19, 1/s, 2.1 m |
| <img src="public/models/items/icons/hammer_v1.png" width="40" alt=""> | [Two-handed Hammer](#two-handed-hammer) | Weapon | Warrior | Damage 14–23, 0.85/s, 1.9 m |
| <img src="public/models/items/icons/archer/bow_r3.png" width="40" alt=""> | [Bow](#bow) | Weapon | Archer | Damage 7–12, 1.15/s, 11 m |
| <img src="public/models/items/icons/crossbow_v1.png" width="40" alt=""> | [Crossbow](#crossbow) | Weapon | Archer | Damage 12–20, 0.75/s, 13 m |
| <img src="public/models/items/icons/shield_v1.png" width="40" alt=""> | [Shield](#shield) | Off-hand | Warrior | Armour 8, Block 15% |
| <img src="public/models/items/icons/archer/body_r3.png" width="40" alt=""> | [Body Armour](#body-armour) | Body armour | Any class | Armour 12 |
| <img src="public/models/items/icons/archer/helmet_r3.png" width="40" alt=""> | [Helmet](#helmet) | Helmet | Any class | Armour 5 |
| <img src="public/models/items/icons/archer/boots_r3.png" width="40" alt=""> | [Boots](#boots) | Boots | Any class | Armour 4 |
| <img src="public/models/items/icons/archer/gloves_r3.png" width="40" alt=""> | [Gloves](#gloves) | Gloves | Any class | Armour 3 |
| <img src="public/models/items/icons/archer/amulet_r3.png" width="40" alt=""> | [Necklace](#necklace) | Necklace | Any class | — |

## One-handed Sword

Weapon · Warrior · 1-handed · range 1.8 m · 1.3 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> |
| 0 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/sword1_v0.png" width="32" alt=""> | Rusty Sword | 1–4 | 6–11 → 9–16 <br><sub>11.1–16.3 dps</sub> | 6–12 → 9–16 <br><sub>11.7–16.3 dps</sub> | 7–13 → 10–18 <br><sub>13–18.2 dps</sub> | 8–14 → 11–20 <br><sub>14.3–20.2 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/sword1_v1.png" width="32" alt=""> | Arming Sword | 5–8 | 9–17 → 12–22 <br><sub>16.9–22.1 dps</sub> | 10–18 → 12–23 <br><sub>18.2–22.8 dps</sub> | 11–20 → 14–25 <br><sub>20.2–25.4 dps</sub> | 12–22 → 15–28 <br><sub>22.1–27.9 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/sword1_v1.png" width="32" alt=""> | Broadsword | 9–12 | 13–23 → 15–28 <br><sub>23.4–27.9 dps</sub> | 13–24 → 16–29 <br><sub>24.1–29.3 dps</sub> | 15–27 → 18–32 <br><sub>27.3–32.5 dps</sub> | 17–30 → 20–36 <br><sub>30.6–36.4 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/sword1_v2.png" width="32" alt=""> | Knight Sword | 13–16 | 16–29 → 19–34 <br><sub>29.3–34.5 dps</sub> | 17–31 → 20–36 <br><sub>31.2–36.4 dps</sub> | 18–34 → 21–39 <br><sub>33.8–39 dps</sub> | 21–38 → 24–44 <br><sub>38.4–44.2 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/sword1_v2.png" width="32" alt=""> | Runed Blade | 17–20 | 19–36 → 22–40 <br><sub>35.8–40.3 dps</sub> | 20–37 → 23–42 <br><sub>37.1–42.3 dps</sub> | 22–41 → 25–46 <br><sub>41–46.1 dps</sub> | 25–46 → 29–52 <br><sub>46.1–52.6 dps</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (6; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +4–9% increased Attack Speed | +5–10% increased Attack Speed | +5–12% increased Attack Speed | +8–17% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +10–22% Critical Strike Multiplier | +11–26% Critical Strike Multiplier | +17–38% Critical Strike Multiplier |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |

## Two-handed Sword

Weapon · Warrior · 2-handed · range 2.1 m · 1 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/sword2_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword2_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword2_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword2_v1.png" width="72" alt=""> |
| 0 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/sword2_v0.png" width="32" alt=""> | Old Greatsword | 1–4 | 11–19 → 16–27 <br><sub>15–21.5 dps</sub> | 12–20 → 16–28 <br><sub>16–22 dps</sub> | 13–22 → 18–31 <br><sub>17.5–24.5 dps</sub> | 14–25 → 20–35 <br><sub>19.5–27.5 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/sword2_v1.png" width="32" alt=""> | Claymore | 5–8 | 17–30 → 22–38 <br><sub>23.5–30 dps</sub> | 18–31 → 23–40 <br><sub>24.5–31.5 dps</sub> | 20–34 → 25–43 <br><sub>27–34 dps</sub> | 22–39 → 28–49 <br><sub>30.5–38.5 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/sword2_v1.png" width="32" alt=""> | Zweihander | 9–12 | 23–40 → 28–48 <br><sub>31.5–38 dps</sub> | 24–42 → 29–51 <br><sub>33–40 dps</sub> | 27–46 → 32–55 <br><sub>36.5–43.5 dps</sub> | 30–52 → 36–63 <br><sub>41–49.5 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/sword2_v2.png" width="32" alt=""> | Executioner Blade | 13–16 | 29–51 → 34–59 <br><sub>40–46.5 dps</sub> | 31–53 → 36–62 <br><sub>42–49 dps</sub> | 34–59 → 39–68 <br><sub>46.5–53.5 dps</sub> | 38–66 → 44–77 <br><sub>52–60.5 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/sword2_v2.png" width="32" alt=""> | Kingsbane | 17–20 | 36–62 → 40–70 <br><sub>49–55 dps</sub> | 37–65 → 42–73 <br><sub>51–57.5 dps</sub> | 41–71 → 46–80 <br><sub>56–63 dps</sub> | 46–80 → 52–90 <br><sub>63–71 dps</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (6; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +4–9% increased Attack Speed | +5–10% increased Attack Speed | +5–12% increased Attack Speed | +8–17% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +10–22% Critical Strike Multiplier | +11–26% Critical Strike Multiplier | +17–38% Critical Strike Multiplier |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |

## Two-handed Hammer

Weapon · Warrior · 2-handed · range 1.9 m · 0.85 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/hammer_v1.png" width="72" alt=""> | <img src="public/models/items/icons/hammer_v1.png" width="72" alt=""> | <img src="public/models/items/icons/hammer_v1.png" width="72" alt=""> | <img src="public/models/items/icons/hammer_v1.png" width="72" alt=""> |
| 0 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/hammer_v0.png" width="32" alt=""> | Mallet | 1–4 | 14–23 → 20–33 <br><sub>15.7–22.5 dps</sub> | 15–24 → 21–34 <br><sub>16.6–23.4 dps</sub> | 16–26 → 23–38 <br><sub>17.8–25.9 dps</sub> | 18–30 → 26–42 <br><sub>20.4–28.9 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/hammer_v1.png" width="32" alt=""> | War Maul | 5–8 | 22–36 → 28–46 <br><sub>24.6–31.4 dps</sub> | 23–38 → 29–48 <br><sub>25.9–32.7 dps</sub> | 25–41 → 32–52 <br><sub>28.1–35.7 dps</sub> | 28–47 → 36–59 <br><sub>31.9–40.4 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/hammer_v1.png" width="32" alt=""> | Great Hammer | 9–12 | 30–49 → 36–58 <br><sub>33.6–39.9 dps</sub> | 31–51 → 37–61 <br><sub>34.9–41.6 dps</sub> | 34–56 → 41–67 <br><sub>38.3–45.9 dps</sub> | 39–63 → 46–76 <br><sub>43.4–51.9 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/hammer_v2.png" width="32" alt=""> | Skull Crusher | 13–16 | 38–62 → 43–71 <br><sub>42.5–48.4 dps</sub> | 39–65 → 46–75 <br><sub>44.2–51.4 dps</sub> | 43–71 → 50–82 <br><sub>48.4–56.1 dps</sub> | 49–80 → 56–93 <br><sub>54.8–63.3 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/hammer_v2.png" width="32" alt=""> | Doom Hammer | 17–20 | 45–75 → 51–84 <br><sub>51–57.4 dps</sub> | 48–78 → 54–88 <br><sub>53.5–60.4 dps</sub> | 52–86 → 59–97 <br><sub>58.6–66.3 dps</sub> | 59–97 → 67–109 <br><sub>66.3–74.8 dps</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (6; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +4–9% increased Attack Speed | +5–10% increased Attack Speed | +5–12% increased Attack Speed | +8–17% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +10–22% Critical Strike Multiplier | +11–26% Critical Strike Multiplier | +17–38% Critical Strike Multiplier |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |

## Bow

Weapon · Archer · 2-handed · range 11 m · 1.15 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/bow_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/bow_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/bow_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/bow_r3.png" width="72" alt=""> |
| 0 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/bow_v0.png" width="32" alt=""> | Short Bow | 1–4 | 7–12 → 10–17 <br><sub>10.9–15.5 dps</sub> | 7–13 → 10–18 <br><sub>11.5–16.1 dps</sub> | 8–14 → 11–20 <br><sub>12.6–17.8 dps</sub> | 9–16 → 13–22 <br><sub>14.4–20.1 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/bow_v1.png" width="32" alt=""> | Hunting Bow | 5–8 | 11–19 → 14–24 <br><sub>17.3–21.8 dps</sub> | 11–20 → 15–25 <br><sub>17.8–23 dps</sub> | 13–22 → 16–27 <br><sub>20.1–24.7 dps</sub> | 14–24 → 18–31 <br><sub>21.8–28.2 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/bow_v1.png" width="32" alt=""> | Longbow | 9–12 | 15–25 → 18–30 <br><sub>23–27.6 dps</sub> | 16–27 → 19–32 <br><sub>24.7–29.3 dps</sub> | 17–29 → 20–35 <br><sub>26.4–31.6 dps</sub> | 19–33 → 23–40 <br><sub>29.9–36.2 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/bow_v2.png" width="32" alt=""> | Recurve Bow | 13–16 | 19–32 → 22–37 <br><sub>29.3–33.9 dps</sub> | 20–34 → 23–39 <br><sub>31–35.6 dps</sub> | 22–37 → 25–43 <br><sub>33.9–39.1 dps</sub> | 24–42 → 28–48 <br><sub>37.9–43.7 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/bow_v2.png" width="32" alt=""> | Warden Bow | 17–20 | 23–39 → 26–44 <br><sub>35.6–40.3 dps</sub> | 24–41 → 27–46 <br><sub>37.4–42 dps</sub> | 26–45 → 29–51 <br><sub>40.8–46 dps</sub> | 29–51 → 33–57 <br><sub>46–51.7 dps</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (6; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +4–9% increased Attack Speed | +5–10% increased Attack Speed | +5–12% increased Attack Speed | +8–17% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +10–22% Critical Strike Multiplier | +11–26% Critical Strike Multiplier | +17–38% Critical Strike Multiplier |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |

## Crossbow

Weapon · Archer · 2-handed · range 13 m · 0.75 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/crossbow_v1.png" width="72" alt=""> | <img src="public/models/items/icons/crossbow_v1.png" width="72" alt=""> | <img src="public/models/items/icons/crossbow_v1.png" width="72" alt=""> | <img src="public/models/items/icons/crossbow_v1.png" width="72" alt=""> |
| 0 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/crossbow_v0.png" width="32" alt=""> | Light Crossbow | 1–4 | 12–20 → 17–28 <br><sub>12–16.9 dps</sub> | 13–21 → 18–30 <br><sub>12.8–18 dps</sub> | 14–23 → 20–33 <br><sub>13.9–19.9 dps</sub> | 16–26 → 22–37 <br><sub>15.8–22.1 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/crossbow_v1.png" width="32" alt=""> | Arbalest | 5–8 | 19–31 → 24–40 <br><sub>18.8–24 dps</sub> | 20–33 → 25–42 <br><sub>19.9–25.1 dps</sub> | 22–36 → 27–46 <br><sub>21.8–27.4 dps</sub> | 24–41 → 31–51 <br><sub>24.4–30.8 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/crossbow_v1.png" width="32" alt=""> | Heavy Crossbow | 9–12 | 25–42 → 30–51 <br><sub>25.1–30.4 dps</sub> | 27–45 → 32–53 <br><sub>27–31.9 dps</sub> | 29–49 → 35–58 <br><sub>29.3–34.9 dps</sub> | 33–55 → 40–66 <br><sub>33–39.8 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/crossbow_v2.png" width="32" alt=""> | Siege Crossbow | 13–16 | 32–54 → 37–62 <br><sub>32.3–37.1 dps</sub> | 34–56 → 39–65 <br><sub>33.8–39 dps</sub> | 37–62 → 43–71 <br><sub>37.1–42.8 dps</sub> | 42–70 → 48–81 <br><sub>42–48.4 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/crossbow_v2.png" width="32" alt=""> | Ballista Crossbow | 17–20 | 39–65 → 44–73 <br><sub>39–43.9 dps</sub> | 41–68 → 46–77 <br><sub>40.9–46.1 dps</sub> | 45–75 → 51–84 <br><sub>45–50.6 dps</sub> | 51–84 → 57–95 <br><sub>50.6–57 dps</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (6; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +4–9% increased Attack Speed | +5–10% increased Attack Speed | +5–12% increased Attack Speed | +8–17% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +10–22% Critical Strike Multiplier | +11–26% Critical Strike Multiplier | +17–38% Critical Strike Multiplier |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |

## Shield

Off-hand · Warrior · 15% chance to block

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/shield_v1.png" width="72" alt=""> | <img src="public/models/items/icons/shield_v1.png" width="72" alt=""> | <img src="public/models/items/icons/shield_v1.png" width="72" alt=""> | <img src="public/models/items/icons/shield_v1.png" width="72" alt=""> |
| 0 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/shield_v0.png" width="32" alt=""> | Buckler | 1–4 | 8 → 12 | 8 → 13 | 9 → 14 | 10 → 16 | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/shield_v1.png" width="32" alt=""> | Kite Shield | 5–8 | 14 → 18 | 14 → 19 | 16 → 21 | 18 → 24 | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/shield_v1.png" width="32" alt=""> | Tower Shield | 9–12 | 20 → 24 | 20 → 25 | 22 → 27 | 25 → 31 | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/shield_v2.png" width="32" alt=""> | Knight Shield | 13–16 | 25 → 30 | 27 → 31 | 29 → 34 | 33 → 38 | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/shield_v2.png" width="32" alt=""> | Aegis | 17–20 | 31 → 35 | 33 → 37 | 36 → 41 | 40 → 46 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (6; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +15–30 to maximum Life | +24–49 to maximum Life | +37–73 to maximum Life |
| +# to Armour | +3–8 to Armour | +7–19 to Armour | +11–30 to Armour | +17–46 to Armour |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| +#% Chance to Block | +3–7% Chance to Block | +3–8% Chance to Block | +4–9% Chance to Block | +6–13% Chance to Block |
| +#% increased Rarity of Items found | +6–14% increased Rarity of Items found | +7–17% increased Rarity of Items found | +9–20% increased Rarity of Items found | +13–30% increased Rarity of Items found |
| +#% increased Gold found | +10–25% increased Gold found | +12–30% increased Gold found | +14–36% increased Gold found | +21–53% increased Gold found |

## Body Armour

Body armour · Any class

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/body_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/body_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/body_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/body_r3.png" width="72" alt=""> |
| 0 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/armour/icons/body_t0.png" width="32" alt=""> | Padded Jack | 1–4 | 12 → 18 | 13 → 19 | 14 → 21 | 16 → 24 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/body_t1.png" width="32" alt=""> | Leather Jerkin | 5–8 | 21 → 27 | 22 → 28 | 24 → 31 | 27 → 35 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/body_t2.png" width="32" alt=""> | Chain Hauberk | 9–12 | 29 → 36 | 31 → 38 | 34 → 41 | 38 → 46 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/body_t3.png" width="32" alt=""> | Brigandine | 13–16 | 38 → 44 | 40 → 47 | 44 → 51 | 49 → 58 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/body_t4.png" width="32" alt=""> | Plate Cuirass | 17–20 | 47 → 53 | 49 → 56 | 54 → 61 | 61 → 69 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (7; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +15–30 to maximum Life | +24–49 to maximum Life | +37–73 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| +# to Armour | +3–8 to Armour | +7–19 to Armour | +11–30 to Armour | +17–46 to Armour |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| +# to maximum Stamina | +8–16 to maximum Stamina | +19–38 to maximum Stamina | +30–61 to maximum Stamina | +46–91 to maximum Stamina |
| +#% increased Rarity of Items found | +6–14% increased Rarity of Items found | +7–17% increased Rarity of Items found | +9–20% increased Rarity of Items found | +13–30% increased Rarity of Items found |
| +#% increased Gold found | +10–25% increased Gold found | +12–30% increased Gold found | +14–36% increased Gold found | +21–53% increased Gold found |

## Helmet

Helmet · Any class

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/helmet_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/helmet_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/helmet_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/helmet_r3.png" width="72" alt=""> |
| 0 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/armour/icons/helmet_t0.png" width="32" alt=""> | Leather Cap | 1–4 | 5 → 8 | 5 → 8 | 6 → 9 | 7 → 10 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/helmet_t1.png" width="32" alt=""> | Iron Coif | 5–8 | 9 → 11 | 9 → 12 | 10 → 13 | 11 → 15 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/helmet_t2.png" width="32" alt=""> | Nasal Helm | 9–12 | 12 → 15 | 13 → 16 | 14 → 17 | 16 → 19 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/helmet_t3.png" width="32" alt=""> | Barbute | 13–16 | 16 → 19 | 17 → 19 | 18 → 21 | 21 → 24 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/helmet_t4.png" width="32" alt=""> | Great Helm | 17–20 | 19 → 22 | 20 → 23 | 22 → 25 | 25 → 29 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (9; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +15–30 to maximum Life | +24–49 to maximum Life | +37–73 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| +# to Armour | +3–8 to Armour | +7–19 to Armour | +11–30 to Armour | +17–46 to Armour |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| Regenerate # Mana per second | Regenerate 0.5–1.5 Mana per second | Regenerate 0.9–2.8 Mana per second | Regenerate 1.3–4 Mana per second | Regenerate 2–6 Mana per second |
| Regenerate # Stamina per second | Regenerate 1–3 Stamina per second | Regenerate 1.7–5.1 Stamina per second | Regenerate 2.4–7.2 Stamina per second | Regenerate 3.6–10.8 Stamina per second |
| +#% increased Rarity of Items found | +6–14% increased Rarity of Items found | +7–17% increased Rarity of Items found | +9–20% increased Rarity of Items found | +13–30% increased Rarity of Items found |
| +#% increased Gold found | +10–25% increased Gold found | +12–30% increased Gold found | +14–36% increased Gold found | +21–53% increased Gold found |

## Boots

Boots · Any class

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/boots_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/boots_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/boots_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/boots_r3.png" width="72" alt=""> |
| 0 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/armour/icons/boots_t0.png" width="32" alt=""> | Wraps | 1–4 | 4 → 6 | 4 → 6 | 5 → 7 | 5 → 8 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/boots_t1.png" width="32" alt=""> | Leather Boots | 5–8 | 7 → 9 | 7 → 9 | 8 → 10 | 9 → 12 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/boots_t2.png" width="32" alt=""> | Riding Boots | 9–12 | 10 → 12 | 10 → 13 | 11 → 14 | 13 → 15 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/boots_t3.png" width="32" alt=""> | Greaves | 13–16 | 13 → 15 | 13 → 16 | 15 → 17 | 16 → 19 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/boots_t4.png" width="32" alt=""> | Plated Sabatons | 17–20 | 16 → 18 | 16 → 19 | 18 → 20 | 20 → 23 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (7; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +15–30 to maximum Life | +24–49 to maximum Life | +37–73 to maximum Life |
| +# to Armour | +3–8 to Armour | +7–19 to Armour | +11–30 to Armour | +17–46 to Armour |
| +#% increased Movement Speed | +6–14% increased Movement Speed | +7–16% increased Movement Speed | +8–18% increased Movement Speed | +12–27% increased Movement Speed |
| +# to maximum Stamina | +8–16 to maximum Stamina | +19–38 to maximum Stamina | +30–61 to maximum Stamina | +46–91 to maximum Stamina |
| Regenerate # Stamina per second | Regenerate 1–3 Stamina per second | Regenerate 1.7–5.1 Stamina per second | Regenerate 2.4–7.2 Stamina per second | Regenerate 3.6–10.8 Stamina per second |
| +#% increased Rarity of Items found | +6–14% increased Rarity of Items found | +7–17% increased Rarity of Items found | +9–20% increased Rarity of Items found | +13–30% increased Rarity of Items found |
| +#% increased Gold found | +10–25% increased Gold found | +12–30% increased Gold found | +14–36% increased Gold found | +21–53% increased Gold found |

## Gloves

Gloves · Any class

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/gloves_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/gloves_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/gloves_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/gloves_r3.png" width="72" alt=""> |
| 0 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/armour/icons/gloves_t0.png" width="32" alt=""> | Rags | 1–4 | 3 → 5 | 3 → 5 | 3 → 5 | 4 → 6 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/gloves_t1.png" width="32" alt=""> | Leather Gloves | 5–8 | 5 → 7 | 5 → 7 | 6 → 8 | 7 → 9 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/gloves_t2.png" width="32" alt=""> | Studded Gloves | 9–12 | 7 → 9 | 8 → 9 | 8 → 10 | 10 → 12 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/gloves_t3.png" width="32" alt=""> | Mail Gauntlets | 13–16 | 9 → 11 | 10 → 12 | 11 → 13 | 12 → 14 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/gloves_t4.png" width="32" alt=""> | Plate Gauntlets | 17–20 | 12 → 13 | 12 → 14 | 13 → 15 | 15 → 17 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (11; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +15–30 to maximum Life | +24–49 to maximum Life | +37–73 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| +# to Armour | +3–8 to Armour | +7–19 to Armour | +11–30 to Armour | +17–46 to Armour |
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +4–9% increased Attack Speed | +5–10% increased Attack Speed | +5–12% increased Attack Speed | +8–17% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| Regenerate # Mana per second | Regenerate 0.5–1.5 Mana per second | Regenerate 0.9–2.8 Mana per second | Regenerate 1.3–4 Mana per second | Regenerate 2–6 Mana per second |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |
| +#% increased Rarity of Items found | +6–14% increased Rarity of Items found | +7–17% increased Rarity of Items found | +9–20% increased Rarity of Items found | +13–30% increased Rarity of Items found |
| +#% increased Gold found | +10–25% increased Gold found | +12–30% increased Gold found | +14–36% increased Gold found | +21–53% increased Gold found |

## Necklace

Necklace · Any class

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/amulet_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/amulet_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/amulet_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/amulet_r3.png" width="72" alt=""> |
| 1 affixes, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Names by tier**

| Tier | Item level | Price (Normal → Legendary) |
|---|---|---|
| Bone Charm | 1–4 | 10–61 → 200–1,213 |
| Copper Amulet | 5–8 | 81–149 → 1,621–2,986 |
| Silver Pendant | 9–12 | 174–253 → 3,480–5,058 |
| Gold Locket | 13–16 | 281–368 → 5,612–7,352 |
| Jewelled Torc | 17–20 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (13; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +15–30 to maximum Life | +24–49 to maximum Life | +37–73 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +10–22% Critical Strike Multiplier | +11–26% Critical Strike Multiplier | +17–38% Critical Strike Multiplier |
| +#% increased Movement Speed | +6–14% increased Movement Speed | +7–16% increased Movement Speed | +8–18% increased Movement Speed | +12–27% increased Movement Speed |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| Regenerate # Mana per second | Regenerate 0.5–1.5 Mana per second | Regenerate 0.9–2.8 Mana per second | Regenerate 1.3–4 Mana per second | Regenerate 2–6 Mana per second |
| +# to maximum Stamina | +8–16 to maximum Stamina | +19–38 to maximum Stamina | +30–61 to maximum Stamina | +46–91 to maximum Stamina |
| Regenerate # Stamina per second | Regenerate 1–3 Stamina per second | Regenerate 1.7–5.1 Stamina per second | Regenerate 2.4–7.2 Stamina per second | Regenerate 3.6–10.8 Stamina per second |
| +#% increased Rarity of Items found | +6–14% increased Rarity of Items found | +7–17% increased Rarity of Items found | +9–20% increased Rarity of Items found | +13–30% increased Rarity of Items found |
| +#% increased Gold found | +10–25% increased Gold found | +12–30% increased Gold found | +14–36% increased Gold found | +21–53% increased Gold found |

## Potions

| Potion | Effect | Price | Stack |
|---|---|---|---|
| Healing Potion | Restores 30% life +25 | 15 gold | 20 |
| Mana Potion | Restores 40% mana +15 | 12 gold | 20 |

## Names

Normal items use the tier name. Rare items take a random first and second word, Uniques add a suffix to the tier name, Legendaries take a name from the list.

- **Rare, first word:** Grim, Dread, Storm, Blood, Raven, Ash, Iron, Gloom, Wolf, Bone, Rust, Ember, Hollow, Crow
- **Rare, second word:** Bite, Fang, Ward, Edge, Shroud, Song, Call, Brand, Veil, Mark, Thorn, Grip, Stride, Cowl, Coil
- **Unique suffix:** of the Watch, of Saint Aldo, of the Drowned, of Harrowmere, of the Gallows, of the Last Light, of the Tide, of Ravenhold
- **Legendary:** Widow's Kiss, Sorrowmaker, The Black Tide, Oathbreaker, Hangman's Mercy, Emberheart, The Grey Pilgrim, Nightfall, Wolfsbane, Saint's Ruin
