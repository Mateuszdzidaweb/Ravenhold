# Ravenhold items

<!-- Generated from shared/items.js by `npm run items:md`. Edit the items there, then run it again. The same data is on /dashboard. -->

**17 item types** · 5 tiers each (named by item level) · 4 rarities · 43 affixes · 340 type × tier × rarity combinations

Every item is rolled when it drops: its type and item level fix the name and base stats, its rarity multiplies them and decides how many random affixes it gets. The ranges below are exactly what the generator can roll.

## Rarity

| Rarity | Share of dropped items | Affixes | Base stats | Affix values | Price |
|---|---|---|---|---|---|
| **Normal** | 78.0% | 1–1 | ×1 | ×1 | ×1 |
| **Rare** | 18.0% | 2–3 | ×1.05 | ×1 | ×3 |
| **Unique** | 3.8% | 3–4 | ×1.15 | ×1.25 | ×8 |
| **Legendary** | 0.20% (1 in 500) | 4–5 | ×1.3 | ×1.5 | ×20 |

A normal creature drops an item 12% of the time; an elite always drops one and has a 25% chance of a second. Item Rarity found raises the odds of everything above Normal. Every item has at least one affix.

## Item types

| | Item | Slot | Class | Base stats (item level 1) |
|---|---|---|---|---|
| <img src="public/models/items/icons/sword1_v1.png" width="40" alt=""> | [One-handed Sword](#one-handed-sword) | Weapon | Warrior | Damage 7–13, 1.3/s, 1.8 m |
| <img src="public/models/items/icons/sword2_v1.png" width="40" alt=""> | [Two-handed Sword](#two-handed-sword) | Weapon | Warrior | Damage 13–22, 1/s, 2.1 m |
| <img src="public/models/items/icons/hammer_v1.png" width="40" alt=""> | [Two-handed Hammer](#two-handed-hammer) | Weapon | Warrior | Damage 16–27, 0.85/s, 1.9 m |
| <img src="public/models/items/icons/archer/bow_r3.png" width="40" alt=""> | [Bow](#bow) | Weapon | Archer | Damage 8–14, 1.15/s, 11 m |
| <img src="public/models/items/icons/crossbow_v1.png" width="40" alt=""> | [Crossbow](#crossbow) | Weapon | Archer | Damage 14–23, 0.75/s, 13 m |
| <img src="public/models/items/icons/shield_v1.png" width="40" alt=""> | [Shield](#shield) | Off-hand | Warrior | Armour 9, Block 15% |
| <img src="public/models/items/icons/archer/body_r3.png" width="40" alt=""> | [Body Armour](#body-armour) | Body armour | Warrior | Armour 17 |
| <img src="public/models/items/icons/archer/helmet_r3.png" width="40" alt=""> | [Helmet](#helmet) | Helmet | Warrior | Armour 7 |
| <img src="public/models/items/icons/archer/boots_r3.png" width="40" alt=""> | [Boots](#boots) | Boots | Warrior | Armour 6 |
| <img src="public/models/items/icons/archer/gloves_r3.png" width="40" alt=""> | [Gauntlets](#gauntlets) | Gloves | Warrior | Armour 4 |
| — | [Leather Armour](#leather-armour) | Body armour | Archer | Armour 14 |
| — | [Hood](#hood) | Helmet | Archer | Armour 6 |
| — | [Leather Boots](#leather-boots) | Boots | Archer | Armour 5 |
| — | [Leather Gloves](#leather-gloves) | Gloves | Archer | Armour 3 |
| <img src="public/models/items/icons/archer/amulet_r3.png" width="40" alt=""> | [Necklace](#necklace) | Necklace | Any class | Life +8, Mana +6 |
| <img src="public/models/items/icons/archer/ring_r3.png" width="40" alt=""> | [Ring](#ring) | Ring | Any class | Life +6, Mana +8 |
| <img src="public/models/items/icons/archer/belt_r3.png" width="40" alt=""> | [Belt](#belt) | Belt | Any class | Armour 3 |

## One-handed Sword

Weapon · Warrior · 1-handed · range 1.8 m · 1.3 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/sword1_v0.png" width="32" alt=""> | Rusty Sword | 1–4 | 7–13 → 10–18 <br><sub>13–18.2 dps</sub> | 7–14 → 10–18 <br><sub>13.7–18.2 dps</sub> | 8–15 → 12–21 <br><sub>15–21.4 dps</sub> | 9–16 → 13–23 <br><sub>16.3–23.4 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/sword1_v1.png" width="32" alt=""> | Arming Sword | 5–8 | 10–20 → 14–25 <br><sub>19.5–25.4 dps</sub> | 12–21 → 14–27 <br><sub>21.4–26.7 dps</sub> | 13–23 → 16–29 <br><sub>23.4–29.3 dps</sub> | 14–25 → 17–32 <br><sub>25.4–31.9 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/sword1_v1.png" width="32" alt=""> | Broadsword | 9–12 | 15–27 → 17–32 <br><sub>27.3–31.9 dps</sub> | 15–28 → 18–33 <br><sub>27.9–33.1 dps</sub> | 17–31 → 21–37 <br><sub>31.2–37.7 dps</sub> | 20–35 → 23–42 <br><sub>35.8–42.3 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/sword1_v2.png" width="32" alt=""> | Knight Sword | 13–16 | 18–33 → 22–39 <br><sub>33.1–39.6 dps</sub> | 20–36 → 23–42 <br><sub>36.4–42.3 dps</sub> | 21–39 → 24–45 <br><sub>39–44.9 dps</sub> | 24–44 → 28–51 <br><sub>44.2–51.4 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/sword1_v2.png" width="32" alt=""> | Runed Blade | 17–20 | 22–42 → 25–46 <br><sub>41.6–46.1 dps</sub> | 23–43 → 27–49 <br><sub>42.9–49.4 dps</sub> | 25–47 → 29–53 <br><sub>46.8–53.3 dps</sub> | 29–53 → 33–60 <br><sub>53.3–60.5 dps</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (8; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +3–7% increased Attack Speed | +3–7% increased Attack Speed | +3–8% increased Attack Speed | +5–12% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +9–21% Critical Strike Multiplier | +10–23% Critical Strike Multiplier | +15–35% Critical Strike Multiplier |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |
| Gain # Mana per Hit | Gain 1–2 Mana per Hit | Gain 2–3 Mana per Hit | Gain 2–4 Mana per Hit | Gain 3–6 Mana per Hit |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |

## Two-handed Sword

Weapon · Warrior · 2-handed · range 2.1 m · 1 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/sword2_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword2_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword2_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword2_v1.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/sword2_v0.png" width="32" alt=""> | Old Greatsword | 1–4 | 13–22 → 18–31 <br><sub>17.5–24.5 dps</sub> | 14–23 → 18–32 <br><sub>18.5–25 dps</sub> | 15–25 → 21–36 <br><sub>20–28.5 dps</sub> | 16–29 → 23–40 <br><sub>22.5–31.5 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/sword2_v1.png" width="32" alt=""> | Claymore | 5–8 | 20–35 → 25–44 <br><sub>27.5–34.5 dps</sub> | 21–36 → 27–46 <br><sub>28.5–36.5 dps</sub> | 23–39 → 29–50 <br><sub>31–39.5 dps</sub> | 25–45 → 32–57 <br><sub>35–44.5 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/sword2_v1.png" width="32" alt=""> | Zweihander | 9–12 | 27–46 → 32–55 <br><sub>36.5–43.5 dps</sub> | 28–49 → 33–59 <br><sub>38.5–46 dps</sub> | 31–53 → 37–64 <br><sub>42–50.5 dps</sub> | 35–60 → 42–73 <br><sub>47.5–57.5 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/sword2_v2.png" width="32" alt=""> | Executioner Blade | 13–16 | 33–59 → 39–68 <br><sub>46–53.5 dps</sub> | 36–61 → 42–72 <br><sub>48.5–57 dps</sub> | 39–68 → 45–79 <br><sub>53.5–62 dps</sub> | 44–76 → 51–89 <br><sub>60–70 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/sword2_v2.png" width="32" alt=""> | Kingsbane | 17–20 | 42–72 → 46–81 <br><sub>57–63.5 dps</sub> | 43–75 → 49–84 <br><sub>59–66.5 dps</sub> | 47–82 → 53–92 <br><sub>64.5–72.5 dps</sub> | 53–92 → 60–104 <br><sub>72.5–82 dps</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (8; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +3–7% increased Attack Speed | +3–7% increased Attack Speed | +3–8% increased Attack Speed | +5–12% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +9–21% Critical Strike Multiplier | +10–23% Critical Strike Multiplier | +15–35% Critical Strike Multiplier |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |
| Gain # Mana per Hit | Gain 1–2 Mana per Hit | Gain 2–3 Mana per Hit | Gain 2–4 Mana per Hit | Gain 3–6 Mana per Hit |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |

## Two-handed Hammer

Weapon · Warrior · 2-handed · range 1.9 m · 0.85 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/hammer_v1.png" width="72" alt=""> | <img src="public/models/items/icons/hammer_v1.png" width="72" alt=""> | <img src="public/models/items/icons/hammer_v1.png" width="72" alt=""> | <img src="public/models/items/icons/hammer_v1.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/hammer_v0.png" width="32" alt=""> | Mallet | 1–4 | 16–27 → 23–38 <br><sub>18.3–25.9 dps</sub> | 17–28 → 24–39 <br><sub>19.1–26.8 dps</sub> | 18–30 → 27–44 <br><sub>20.4–30.2 dps</sub> | 21–35 → 30–49 <br><sub>23.8–33.6 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/hammer_v1.png" width="32" alt=""> | War Maul | 5–8 | 25–42 → 32–53 <br><sub>28.5–36.1 dps</sub> | 27–44 → 33–55 <br><sub>30.2–37.4 dps</sub> | 29–47 → 37–60 <br><sub>32.3–41.2 dps</sub> | 32–54 → 42–68 <br><sub>36.5–46.8 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/hammer_v1.png" width="32" alt=""> | Great Hammer | 9–12 | 35–57 → 42–67 <br><sub>39.1–46.3 dps</sub> | 36–59 → 43–70 <br><sub>40.4–48 dps</sub> | 39–65 → 47–77 <br><sub>44.2–52.7 dps</sub> | 45–73 → 53–88 <br><sub>50.1–59.9 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/hammer_v2.png" width="32" alt=""> | Skull Crusher | 13–16 | 44–72 → 50–82 <br><sub>49.3–56.1 dps</sub> | 45–75 → 53–87 <br><sub>51–59.5 dps</sub> | 50–82 → 58–95 <br><sub>56.1–65 dps</sub> | 57–92 → 65–107 <br><sub>63.3–73.1 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/hammer_v2.png" width="32" alt=""> | Doom Hammer | 17–20 | 52–87 → 59–97 <br><sub>59.1–66.3 dps</sub> | 55–90 → 62–102 <br><sub>61.6–69.7 dps</sub> | 60–99 → 68–112 <br><sub>67.6–76.5 dps</sub> | 68–112 → 77–126 <br><sub>76.5–86.3 dps</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (8; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +3–7% increased Attack Speed | +3–7% increased Attack Speed | +3–8% increased Attack Speed | +5–12% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +9–21% Critical Strike Multiplier | +10–23% Critical Strike Multiplier | +15–35% Critical Strike Multiplier |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |
| Gain # Mana per Hit | Gain 1–2 Mana per Hit | Gain 2–3 Mana per Hit | Gain 2–4 Mana per Hit | Gain 3–6 Mana per Hit |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |

## Bow

Weapon · Archer · 2-handed · range 11 m · 1.15 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/bow_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/bow_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/bow_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/bow_r3.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/bow_v0.png" width="32" alt=""> | Short Bow | 1–4 | 8–14 → 12–20 <br><sub>12.6–18.4 dps</sub> | 8–15 → 12–21 <br><sub>13.2–19 dps</sub> | 9–16 → 13–23 <br><sub>14.4–20.7 dps</sub> | 10–18 → 15–25 <br><sub>16.1–23 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/bow_v1.png" width="32" alt=""> | Hunting Bow | 5–8 | 13–22 → 16–28 <br><sub>20.1–25.3 dps</sub> | 13–23 → 17–29 <br><sub>20.7–26.4 dps</sub> | 15–25 → 18–31 <br><sub>23–28.2 dps</sub> | 16–28 → 21–36 <br><sub>25.3–32.8 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/bow_v1.png" width="32" alt=""> | Longbow | 9–12 | 17–29 → 21–35 <br><sub>26.4–32.2 dps</sub> | 18–31 → 22–37 <br><sub>28.2–33.9 dps</sub> | 20–33 → 23–40 <br><sub>30.5–36.2 dps</sub> | 22–38 → 27–46 <br><sub>34.5–42 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/bow_v2.png" width="32" alt=""> | Recurve Bow | 13–16 | 22–37 → 25–43 <br><sub>33.9–39.1 dps</sub> | 23–39 → 27–45 <br><sub>35.6–41.4 dps</sub> | 25–43 → 29–50 <br><sub>39.1–45.4 dps</sub> | 28–49 → 32–55 <br><sub>44.3–50 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/bow_v2.png" width="32" alt=""> | Warden Bow | 17–20 | 27–45 → 30–51 <br><sub>41.4–46.6 dps</sub> | 28–47 → 31–53 <br><sub>43.1–48.3 dps</sub> | 30–52 → 33–59 <br><sub>47.1–52.9 dps</sub> | 33–59 → 38–66 <br><sub>52.9–59.8 dps</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (24; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +3–7% increased Attack Speed | +3–7% increased Attack Speed | +3–8% increased Attack Speed | +5–12% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +9–21% Critical Strike Multiplier | +10–23% Critical Strike Multiplier | +15–35% Critical Strike Multiplier |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |
| Gain # Mana per Hit | Gain 1–2 Mana per Hit | Gain 2–3 Mana per Hit | Gain 2–4 Mana per Hit | Gain 3–6 Mana per Hit |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +# to Intelligence | +2–5 to Intelligence | +3–7 to Intelligence | +4–10 to Intelligence | +6–15 to Intelligence |
| +#% Fire Damage | +6–12% Fire Damage | +7–14% Fire Damage | +8–15% Fire Damage | +12–23% Fire Damage |
| +#% Lightning Damage | +6–12% Lightning Damage | +7–14% Lightning Damage | +8–15% Lightning Damage | +12–23% Lightning Damage |
| +#% Poison Damage | +6–12% Poison Damage | +7–14% Poison Damage | +8–15% Poison Damage | +12–23% Poison Damage |
| +#% Frost Damage | +6–12% Frost Damage | +7–14% Frost Damage | +8–15% Frost Damage | +12–23% Frost Damage |
| Fire Damage ignores #% of enemy Fire Resistance | Fire Damage ignores 5–10% of enemy Fire Resistance | Fire Damage ignores 6–11% of enemy Fire Resistance | Fire Damage ignores 6–13% of enemy Fire Resistance | Fire Damage ignores 10–19% of enemy Fire Resistance |
| Lightning Damage ignores #% of enemy Lightning Resistance | Lightning Damage ignores 5–10% of enemy Lightning Resistance | Lightning Damage ignores 6–11% of enemy Lightning Resistance | Lightning Damage ignores 6–13% of enemy Lightning Resistance | Lightning Damage ignores 10–19% of enemy Lightning Resistance |
| Poison Damage ignores #% of enemy Poison Resistance | Poison Damage ignores 5–10% of enemy Poison Resistance | Poison Damage ignores 6–11% of enemy Poison Resistance | Poison Damage ignores 6–13% of enemy Poison Resistance | Poison Damage ignores 10–19% of enemy Poison Resistance |
| Frost Damage ignores #% of enemy Frost Resistance | Frost Damage ignores 5–10% of enemy Frost Resistance | Frost Damage ignores 6–11% of enemy Frost Resistance | Frost Damage ignores 6–13% of enemy Frost Resistance | Frost Damage ignores 10–19% of enemy Frost Resistance |
| +# to Fire skills | +1 to Fire skills | +1 to Fire skills | +1 to Fire skills | +2 to Fire skills |
| +# to Lightning skills | +1 to Lightning skills | +1 to Lightning skills | +1 to Lightning skills | +2 to Lightning skills |
| +# to Poison skills | +1 to Poison skills | +1 to Poison skills | +1 to Poison skills | +2 to Poison skills |
| +# to Frost skills | +1 to Frost skills | +1 to Frost skills | +1 to Frost skills | +2 to Frost skills |
| Your Ignites last #% longer | Your Ignites last 12–24% longer | Your Ignites last 14–27% longer | Your Ignites last 15–31% longer | Your Ignites last 23–46% longer |
| +# to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +2 to maximum Poison stacks on an enemy |
| Your Lightning arcs to # more enemy | Your Lightning arcs to 1 more enemy | Your Lightning arcs to 1 more enemy | Your Lightning arcs to 1 more enemy | Your Lightning arcs to 2 more enemies |

## Crossbow

Weapon · Archer · 2-handed · range 13 m · 0.75 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/crossbow_v1.png" width="72" alt=""> | <img src="public/models/items/icons/crossbow_v1.png" width="72" alt=""> | <img src="public/models/items/icons/crossbow_v1.png" width="72" alt=""> | <img src="public/models/items/icons/crossbow_v1.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/crossbow_v0.png" width="32" alt=""> | Light Crossbow | 1–4 | 14–23 → 20–32 <br><sub>13.9–19.5 dps</sub> | 15–24 → 21–35 <br><sub>14.6–21 dps</sub> | 16–27 → 23–38 <br><sub>16.1–22.9 dps</sub> | 18–30 → 25–43 <br><sub>18–25.5 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/crossbow_v1.png" width="32" alt=""> | Arbalest | 5–8 | 22–36 → 28–46 <br><sub>21.8–27.8 dps</sub> | 23–38 → 29–49 <br><sub>22.9–29.3 dps</sub> | 25–42 → 31–53 <br><sub>25.1–31.5 dps</sub> | 28–47 → 36–59 <br><sub>28.1–35.6 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/crossbow_v1.png" width="32" alt=""> | Heavy Crossbow | 9–12 | 29–49 → 35–59 <br><sub>29.3–35.3 dps</sub> | 31–52 → 37–61 <br><sub>31.1–36.8 dps</sub> | 33–57 → 40–67 <br><sub>33.8–40.1 dps</sub> | 38–64 → 46–76 <br><sub>38.3–45.8 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/crossbow_v2.png" width="32" alt=""> | Siege Crossbow | 13–16 | 37–62 → 43–72 <br><sub>37.1–43.1 dps</sub> | 39–65 → 45–75 <br><sub>39–45 dps</sub> | 43–72 → 50–82 <br><sub>43.1–49.5 dps</sub> | 49–81 → 55–94 <br><sub>48.8–55.9 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/crossbow_v2.png" width="32" alt=""> | Ballista Crossbow | 17–20 | 45–75 → 51–84 <br><sub>45–50.6 dps</sub> | 47–79 → 53–89 <br><sub>47.3–53.3 dps</sub> | 52–87 → 59–97 <br><sub>52.1–58.5 dps</sub> | 59–97 → 66–110 <br><sub>58.5–66 dps</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (23; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +3–7% increased Attack Speed | +3–7% increased Attack Speed | +3–8% increased Attack Speed | +5–12% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +9–21% Critical Strike Multiplier | +10–23% Critical Strike Multiplier | +15–35% Critical Strike Multiplier |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |
| Gain # Mana per Hit | Gain 1–2 Mana per Hit | Gain 2–3 Mana per Hit | Gain 2–4 Mana per Hit | Gain 3–6 Mana per Hit |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +# to Intelligence | +2–5 to Intelligence | +3–7 to Intelligence | +4–10 to Intelligence | +6–15 to Intelligence |
| +#% Fire Damage | +6–12% Fire Damage | +7–14% Fire Damage | +8–15% Fire Damage | +12–23% Fire Damage |
| +#% Lightning Damage | +6–12% Lightning Damage | +7–14% Lightning Damage | +8–15% Lightning Damage | +12–23% Lightning Damage |
| +#% Poison Damage | +6–12% Poison Damage | +7–14% Poison Damage | +8–15% Poison Damage | +12–23% Poison Damage |
| +#% Frost Damage | +6–12% Frost Damage | +7–14% Frost Damage | +8–15% Frost Damage | +12–23% Frost Damage |
| Fire Damage ignores #% of enemy Fire Resistance | Fire Damage ignores 5–10% of enemy Fire Resistance | Fire Damage ignores 6–11% of enemy Fire Resistance | Fire Damage ignores 6–13% of enemy Fire Resistance | Fire Damage ignores 10–19% of enemy Fire Resistance |
| Lightning Damage ignores #% of enemy Lightning Resistance | Lightning Damage ignores 5–10% of enemy Lightning Resistance | Lightning Damage ignores 6–11% of enemy Lightning Resistance | Lightning Damage ignores 6–13% of enemy Lightning Resistance | Lightning Damage ignores 10–19% of enemy Lightning Resistance |
| Poison Damage ignores #% of enemy Poison Resistance | Poison Damage ignores 5–10% of enemy Poison Resistance | Poison Damage ignores 6–11% of enemy Poison Resistance | Poison Damage ignores 6–13% of enemy Poison Resistance | Poison Damage ignores 10–19% of enemy Poison Resistance |
| Frost Damage ignores #% of enemy Frost Resistance | Frost Damage ignores 5–10% of enemy Frost Resistance | Frost Damage ignores 6–11% of enemy Frost Resistance | Frost Damage ignores 6–13% of enemy Frost Resistance | Frost Damage ignores 10–19% of enemy Frost Resistance |
| +# to Fire skills | +1 to Fire skills | +1 to Fire skills | +1 to Fire skills | +2 to Fire skills |
| +# to Lightning skills | +1 to Lightning skills | +1 to Lightning skills | +1 to Lightning skills | +2 to Lightning skills |
| +# to Poison skills | +1 to Poison skills | +1 to Poison skills | +1 to Poison skills | +2 to Poison skills |
| +# to Frost skills | +1 to Frost skills | +1 to Frost skills | +1 to Frost skills | +2 to Frost skills |
| Your Chill slows #% more | Your Chill slows 10–20% more | Your Chill slows 11–23% more | Your Chill slows 13–26% more | Your Chill slows 19–38% more |
| Your Lightning arcs to # more enemy | Your Lightning arcs to 1 more enemy | Your Lightning arcs to 1 more enemy | Your Lightning arcs to 1 more enemy | Your Lightning arcs to 2 more enemies |

## Shield

Off-hand · Warrior · 15% chance to block

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/shield_v1.png" width="72" alt=""> | <img src="public/models/items/icons/shield_v1.png" width="72" alt=""> | <img src="public/models/items/icons/shield_v1.png" width="72" alt=""> | <img src="public/models/items/icons/shield_v1.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/shield_v0.png" width="32" alt=""> | Buckler | 1–4 | 9 → 14 | 9 → 15 | 10 → 16 | 12 → 18 | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/shield_v1.png" width="32" alt=""> | Kite Shield | 5–8 | 16 → 21 | 16 → 22 | 18 → 24 | 21 → 28 | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/shield_v1.png" width="32" alt=""> | Tower Shield | 9–12 | 23 → 28 | 23 → 29 | 25 → 31 | 29 → 36 | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/shield_v2.png" width="32" alt=""> | Knight Shield | 13–16 | 29 → 35 | 31 → 36 | 33 → 39 | 38 → 44 | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/shield_v2.png" width="32" alt=""> | Aegis | 17–20 | 36 → 40 | 38 → 43 | 41 → 47 | 46 → 53 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (9; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to Armour | +3–8 to Armour | +8–21 to Armour | +13–35 to Armour | +20–52 to Armour |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| +#% Chance to Block | +3–7% Chance to Block | +3–8% Chance to Block | +4–9% Chance to Block | +6–13% Chance to Block |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Body Armour

Body armour · Warrior

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/body_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/body_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/body_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/body_r3.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/armour/icons/body_t0.png" width="32" alt=""> | Padded Jack | 1–4 | 16 → 25 | 17 → 26 | 20 → 30 | 22 → 33 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/body_t1.png" width="32" alt=""> | Chain Shirt | 5–8 | 29 → 38 | 30 → 39 | 32 → 43 | 37 → 48 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/body_t2.png" width="32" alt=""> | Chain Hauberk | 9–12 | 40 → 49 | 43 → 52 | 46 → 56 | 53 → 64 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/body_t3.png" width="32" alt=""> | Brigandine | 13–16 | 53 → 61 | 55 → 64 | 60 → 70 | 68 → 79 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/body_t4.png" width="32" alt=""> | Plate Cuirass | 17–20 | 64 → 74 | 68 → 77 | 74 → 84 | 84 → 95 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (13; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| +# to Armour | +3–8 to Armour | +8–21 to Armour | +13–35 to Armour | +20–52 to Armour |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| +# to maximum Stamina | +8–16 to maximum Stamina | +19–38 to maximum Stamina | +30–61 to maximum Stamina | +46–91 to maximum Stamina |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +# to Intelligence | +2–5 to Intelligence | +3–7 to Intelligence | +4–10 to Intelligence | +6–15 to Intelligence |
| Your Ignites last #% longer | Your Ignites last 12–24% longer | Your Ignites last 14–27% longer | Your Ignites last 15–31% longer | Your Ignites last 23–46% longer |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Helmet

Helmet · Warrior

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/helmet_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/helmet_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/helmet_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/helmet_r3.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/armour/icons/helmet_t0.png" width="32" alt=""> | Iron Cap | 1–4 | 7 → 10 | 7 → 12 | 8 → 13 | 9 → 14 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/helmet_t1.png" width="32" alt=""> | Iron Coif | 5–8 | 12 → 16 | 13 → 16 | 14 → 18 | 15 → 21 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/helmet_t2.png" width="32" alt=""> | Nasal Helm | 9–12 | 17 → 21 | 17 → 22 | 20 → 24 | 22 → 26 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/helmet_t3.png" width="32" alt=""> | Barbute | 13–16 | 22 → 25 | 23 → 26 | 25 → 30 | 29 → 33 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/helmet_t4.png" width="32" alt=""> | Great Helm | 17–20 | 26 → 31 | 28 → 32 | 31 → 35 | 35 → 39 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (23; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| +# to Armour | +3–8 to Armour | +8–21 to Armour | +13–35 to Armour | +20–52 to Armour |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| Regenerate # Mana per second | Regenerate 0.3–0.8 Mana per second | Regenerate 0.4–1.1 Mana per second | Regenerate 0.6–1.5 Mana per second | Regenerate 0.8–2.2 Mana per second |
| Regenerate # Stamina per second | Regenerate 1–3 Stamina per second | Regenerate 1.7–5.1 Stamina per second | Regenerate 2.4–7.2 Stamina per second | Regenerate 3.6–10.8 Stamina per second |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +# to Intelligence | +2–5 to Intelligence | +3–7 to Intelligence | +4–10 to Intelligence | +6–15 to Intelligence |
| +#% Fire Damage | +6–12% Fire Damage | +7–14% Fire Damage | +8–15% Fire Damage | +12–23% Fire Damage |
| +#% Lightning Damage | +6–12% Lightning Damage | +7–14% Lightning Damage | +8–15% Lightning Damage | +12–23% Lightning Damage |
| +#% Poison Damage | +6–12% Poison Damage | +7–14% Poison Damage | +8–15% Poison Damage | +12–23% Poison Damage |
| +#% Frost Damage | +6–12% Frost Damage | +7–14% Frost Damage | +8–15% Frost Damage | +12–23% Frost Damage |
| +# to Fire skills | +1 to Fire skills | +1 to Fire skills | +1 to Fire skills | +2 to Fire skills |
| +# to Lightning skills | +1 to Lightning skills | +1 to Lightning skills | +1 to Lightning skills | +2 to Lightning skills |
| +# to Poison skills | +1 to Poison skills | +1 to Poison skills | +1 to Poison skills | +2 to Poison skills |
| +# to Frost skills | +1 to Frost skills | +1 to Frost skills | +1 to Frost skills | +2 to Frost skills |
| Your Chill slows #% more | Your Chill slows 10–20% more | Your Chill slows 11–23% more | Your Chill slows 13–26% more | Your Chill slows 19–38% more |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Boots

Boots · Warrior

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/boots_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/boots_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/boots_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/boots_r3.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/armour/icons/boots_t0.png" width="32" alt=""> | Iron Boots | 1–4 | 6 → 8 | 6 → 9 | 7 → 10 | 7 → 12 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/boots_t1.png" width="32" alt=""> | Chain Boots | 5–8 | 9 → 13 | 10 → 13 | 10 → 14 | 13 → 16 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/boots_t2.png" width="32" alt=""> | Greaves | 9–12 | 14 → 16 | 14 → 17 | 15 → 18 | 17 → 22 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/boots_t3.png" width="32" alt=""> | Plated Sabatons | 13–16 | 17 → 21 | 18 → 22 | 20 → 23 | 23 → 26 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/boots_t4.png" width="32" alt=""> | Knight Sabatons | 17–20 | 22 → 24 | 23 → 25 | 24 → 28 | 28 → 32 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (11; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to Armour | +3–8 to Armour | +8–21 to Armour | +13–35 to Armour | +20–52 to Armour |
| +#% increased Movement Speed | +6–14% increased Movement Speed | +7–16% increased Movement Speed | +8–18% increased Movement Speed | +12–27% increased Movement Speed |
| +# to maximum Stamina | +8–16 to maximum Stamina | +19–38 to maximum Stamina | +30–61 to maximum Stamina | +46–91 to maximum Stamina |
| Regenerate # Stamina per second | Regenerate 1–3 Stamina per second | Regenerate 1.7–5.1 Stamina per second | Regenerate 2.4–7.2 Stamina per second | Regenerate 3.6–10.8 Stamina per second |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Gauntlets

Gloves · Warrior

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/gloves_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/gloves_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/gloves_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/gloves_r3.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/armour/icons/gloves_t0.png" width="32" alt=""> | Iron Mitts | 1–4 | 5 → 7 | 5 → 7 | 5 → 7 | 6 → 8 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/gloves_t1.png" width="32" alt=""> | Mail Gloves | 5–8 | 7 → 9 | 8 → 10 | 8 → 10 | 9 → 13 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/gloves_t2.png" width="32" alt=""> | Mail Gauntlets | 9–12 | 10 → 13 | 10 → 13 | 12 → 14 | 13 → 16 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/gloves_t3.png" width="32" alt=""> | Plate Gauntlets | 13–16 | 13 → 15 | 14 → 16 | 15 → 17 | 17 → 20 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/gloves_t4.png" width="32" alt=""> | Knight Gauntlets | 17–20 | 16 → 18 | 17 → 20 | 18 → 21 | 21 → 24 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (28; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| +# to Armour | +3–8 to Armour | +8–21 to Armour | +13–35 to Armour | +20–52 to Armour |
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +3–7% increased Attack Speed | +3–7% increased Attack Speed | +3–8% increased Attack Speed | +5–12% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| Regenerate # Mana per second | Regenerate 0.3–0.8 Mana per second | Regenerate 0.4–1.1 Mana per second | Regenerate 0.6–1.5 Mana per second | Regenerate 0.8–2.2 Mana per second |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |
| Gain # Mana per Hit | Gain 1–2 Mana per Hit | Gain 2–3 Mana per Hit | Gain 2–4 Mana per Hit | Gain 3–6 Mana per Hit |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +# to Intelligence | +2–5 to Intelligence | +3–7 to Intelligence | +4–10 to Intelligence | +6–15 to Intelligence |
| +#% Fire Damage | +6–12% Fire Damage | +7–14% Fire Damage | +8–15% Fire Damage | +12–23% Fire Damage |
| +#% Lightning Damage | +6–12% Lightning Damage | +7–14% Lightning Damage | +8–15% Lightning Damage | +12–23% Lightning Damage |
| +#% Poison Damage | +6–12% Poison Damage | +7–14% Poison Damage | +8–15% Poison Damage | +12–23% Poison Damage |
| +#% Frost Damage | +6–12% Frost Damage | +7–14% Frost Damage | +8–15% Frost Damage | +12–23% Frost Damage |
| Fire Damage ignores #% of enemy Fire Resistance | Fire Damage ignores 5–10% of enemy Fire Resistance | Fire Damage ignores 6–11% of enemy Fire Resistance | Fire Damage ignores 6–13% of enemy Fire Resistance | Fire Damage ignores 10–19% of enemy Fire Resistance |
| Lightning Damage ignores #% of enemy Lightning Resistance | Lightning Damage ignores 5–10% of enemy Lightning Resistance | Lightning Damage ignores 6–11% of enemy Lightning Resistance | Lightning Damage ignores 6–13% of enemy Lightning Resistance | Lightning Damage ignores 10–19% of enemy Lightning Resistance |
| Poison Damage ignores #% of enemy Poison Resistance | Poison Damage ignores 5–10% of enemy Poison Resistance | Poison Damage ignores 6–11% of enemy Poison Resistance | Poison Damage ignores 6–13% of enemy Poison Resistance | Poison Damage ignores 10–19% of enemy Poison Resistance |
| Frost Damage ignores #% of enemy Frost Resistance | Frost Damage ignores 5–10% of enemy Frost Resistance | Frost Damage ignores 6–11% of enemy Frost Resistance | Frost Damage ignores 6–13% of enemy Frost Resistance | Frost Damage ignores 10–19% of enemy Frost Resistance |
| Your Ignites last #% longer | Your Ignites last 12–24% longer | Your Ignites last 14–27% longer | Your Ignites last 15–31% longer | Your Ignites last 23–46% longer |
| Your Chill slows #% more | Your Chill slows 10–20% more | Your Chill slows 11–23% more | Your Chill slows 13–26% more | Your Chill slows 19–38% more |
| +# to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +2 to maximum Poison stacks on an enemy |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Leather Armour

Body armour · Archer

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| — | — | — | — |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| — | Padded Tunic | 1–4 | 14 → 21 | 15 → 22 | 16 → 24 | 18 → 28 | 10–61 → 200–1,213 |
| — | Leather Jerkin | 5–8 | 24 → 31 | 25 → 32 | 28 → 36 | 31 → 40 | 81–149 → 1,621–2,986 |
| — | Hunter Jerkin | 9–12 | 33 → 41 | 36 → 44 | 39 → 47 | 44 → 53 | 174–253 → 3,480–5,058 |
| — | Ranger Coat | 13–16 | 44 → 51 | 46 → 54 | 51 → 59 | 56 → 67 | 281–368 → 5,612–7,352 |
| — | Warden Leathers | 17–20 | 54 → 61 | 56 → 64 | 62 → 70 | 70 → 79 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (13; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| +# to Armour | +3–8 to Armour | +8–21 to Armour | +13–35 to Armour | +20–52 to Armour |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| +# to maximum Stamina | +8–16 to maximum Stamina | +19–38 to maximum Stamina | +30–61 to maximum Stamina | +46–91 to maximum Stamina |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +# to Intelligence | +2–5 to Intelligence | +3–7 to Intelligence | +4–10 to Intelligence | +6–15 to Intelligence |
| Your Ignites last #% longer | Your Ignites last 12–24% longer | Your Ignites last 14–27% longer | Your Ignites last 15–31% longer | Your Ignites last 23–46% longer |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Hood

Helmet · Archer

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| — | — | — | — |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| — | Cloth Hood | 1–4 | 6 → 9 | 6 → 9 | 7 → 10 | 8 → 12 | 10–61 → 200–1,213 |
| — | Leather Hood | 5–8 | 10 → 13 | 10 → 14 | 12 → 15 | 13 → 17 | 81–149 → 1,621–2,986 |
| — | Hunter Hood | 9–12 | 14 → 17 | 15 → 18 | 16 → 20 | 18 → 22 | 174–253 → 3,480–5,058 |
| — | Ranger Cowl | 13–16 | 18 → 22 | 20 → 22 | 21 → 24 | 24 → 28 | 281–368 → 5,612–7,352 |
| — | Warden Hood | 17–20 | 22 → 25 | 23 → 26 | 25 → 29 | 29 → 33 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (23; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| +# to Armour | +3–8 to Armour | +8–21 to Armour | +13–35 to Armour | +20–52 to Armour |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| Regenerate # Mana per second | Regenerate 0.3–0.8 Mana per second | Regenerate 0.4–1.1 Mana per second | Regenerate 0.6–1.5 Mana per second | Regenerate 0.8–2.2 Mana per second |
| Regenerate # Stamina per second | Regenerate 1–3 Stamina per second | Regenerate 1.7–5.1 Stamina per second | Regenerate 2.4–7.2 Stamina per second | Regenerate 3.6–10.8 Stamina per second |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +# to Intelligence | +2–5 to Intelligence | +3–7 to Intelligence | +4–10 to Intelligence | +6–15 to Intelligence |
| +#% Fire Damage | +6–12% Fire Damage | +7–14% Fire Damage | +8–15% Fire Damage | +12–23% Fire Damage |
| +#% Lightning Damage | +6–12% Lightning Damage | +7–14% Lightning Damage | +8–15% Lightning Damage | +12–23% Lightning Damage |
| +#% Poison Damage | +6–12% Poison Damage | +7–14% Poison Damage | +8–15% Poison Damage | +12–23% Poison Damage |
| +#% Frost Damage | +6–12% Frost Damage | +7–14% Frost Damage | +8–15% Frost Damage | +12–23% Frost Damage |
| +# to Fire skills | +1 to Fire skills | +1 to Fire skills | +1 to Fire skills | +2 to Fire skills |
| +# to Lightning skills | +1 to Lightning skills | +1 to Lightning skills | +1 to Lightning skills | +2 to Lightning skills |
| +# to Poison skills | +1 to Poison skills | +1 to Poison skills | +1 to Poison skills | +2 to Poison skills |
| +# to Frost skills | +1 to Frost skills | +1 to Frost skills | +1 to Frost skills | +2 to Frost skills |
| Your Chill slows #% more | Your Chill slows 10–20% more | Your Chill slows 11–23% more | Your Chill slows 13–26% more | Your Chill slows 19–38% more |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Leather Boots

Boots · Archer

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| — | — | — | — |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| — | Foot Wraps | 1–4 | 5 → 7 | 5 → 7 | 6 → 8 | 6 → 9 | 10–61 → 200–1,213 |
| — | Soft Boots | 5–8 | 8 → 10 | 8 → 10 | 9 → 12 | 10 → 14 | 81–149 → 1,621–2,986 |
| — | Hunter Boots | 9–12 | 12 → 14 | 12 → 15 | 13 → 16 | 15 → 17 | 174–253 → 3,480–5,058 |
| — | Ranger Treads | 13–16 | 15 → 17 | 15 → 18 | 17 → 20 | 18 → 22 | 281–368 → 5,612–7,352 |
| — | Warden Treads | 17–20 | 18 → 21 | 18 → 22 | 21 → 23 | 23 → 26 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (11; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to Armour | +3–8 to Armour | +8–21 to Armour | +13–35 to Armour | +20–52 to Armour |
| +#% increased Movement Speed | +6–14% increased Movement Speed | +7–16% increased Movement Speed | +8–18% increased Movement Speed | +12–27% increased Movement Speed |
| +# to maximum Stamina | +8–16 to maximum Stamina | +19–38 to maximum Stamina | +30–61 to maximum Stamina | +46–91 to maximum Stamina |
| Regenerate # Stamina per second | Regenerate 1–3 Stamina per second | Regenerate 1.7–5.1 Stamina per second | Regenerate 2.4–7.2 Stamina per second | Regenerate 3.6–10.8 Stamina per second |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Leather Gloves

Gloves · Archer

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| — | — | — | — |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| — | Rag Wraps | 1–4 | 3 → 6 | 3 → 6 | 3 → 6 | 5 → 7 | 10–61 → 200–1,213 |
| — | Leather Gloves | 5–8 | 6 → 8 | 6 → 8 | 7 → 9 | 8 → 10 | 81–149 → 1,621–2,986 |
| — | Hunter Grips | 9–12 | 8 → 10 | 9 → 10 | 9 → 12 | 12 → 14 | 174–253 → 3,480–5,058 |
| — | Ranger Bracers | 13–16 | 10 → 13 | 12 → 14 | 13 → 15 | 14 → 16 | 281–368 → 5,612–7,352 |
| — | Warden Grips | 17–20 | 14 → 15 | 14 → 16 | 15 → 17 | 17 → 20 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (28; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| +# to Armour | +3–8 to Armour | +8–21 to Armour | +13–35 to Armour | +20–52 to Armour |
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +3–7% increased Attack Speed | +3–7% increased Attack Speed | +3–8% increased Attack Speed | +5–12% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| Regenerate # Mana per second | Regenerate 0.3–0.8 Mana per second | Regenerate 0.4–1.1 Mana per second | Regenerate 0.6–1.5 Mana per second | Regenerate 0.8–2.2 Mana per second |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |
| Gain # Mana per Hit | Gain 1–2 Mana per Hit | Gain 2–3 Mana per Hit | Gain 2–4 Mana per Hit | Gain 3–6 Mana per Hit |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +# to Intelligence | +2–5 to Intelligence | +3–7 to Intelligence | +4–10 to Intelligence | +6–15 to Intelligence |
| +#% Fire Damage | +6–12% Fire Damage | +7–14% Fire Damage | +8–15% Fire Damage | +12–23% Fire Damage |
| +#% Lightning Damage | +6–12% Lightning Damage | +7–14% Lightning Damage | +8–15% Lightning Damage | +12–23% Lightning Damage |
| +#% Poison Damage | +6–12% Poison Damage | +7–14% Poison Damage | +8–15% Poison Damage | +12–23% Poison Damage |
| +#% Frost Damage | +6–12% Frost Damage | +7–14% Frost Damage | +8–15% Frost Damage | +12–23% Frost Damage |
| Fire Damage ignores #% of enemy Fire Resistance | Fire Damage ignores 5–10% of enemy Fire Resistance | Fire Damage ignores 6–11% of enemy Fire Resistance | Fire Damage ignores 6–13% of enemy Fire Resistance | Fire Damage ignores 10–19% of enemy Fire Resistance |
| Lightning Damage ignores #% of enemy Lightning Resistance | Lightning Damage ignores 5–10% of enemy Lightning Resistance | Lightning Damage ignores 6–11% of enemy Lightning Resistance | Lightning Damage ignores 6–13% of enemy Lightning Resistance | Lightning Damage ignores 10–19% of enemy Lightning Resistance |
| Poison Damage ignores #% of enemy Poison Resistance | Poison Damage ignores 5–10% of enemy Poison Resistance | Poison Damage ignores 6–11% of enemy Poison Resistance | Poison Damage ignores 6–13% of enemy Poison Resistance | Poison Damage ignores 10–19% of enemy Poison Resistance |
| Frost Damage ignores #% of enemy Frost Resistance | Frost Damage ignores 5–10% of enemy Frost Resistance | Frost Damage ignores 6–11% of enemy Frost Resistance | Frost Damage ignores 6–13% of enemy Frost Resistance | Frost Damage ignores 10–19% of enemy Frost Resistance |
| Your Ignites last #% longer | Your Ignites last 12–24% longer | Your Ignites last 14–27% longer | Your Ignites last 15–31% longer | Your Ignites last 23–46% longer |
| Your Chill slows #% more | Your Chill slows 10–20% more | Your Chill slows 11–23% more | Your Chill slows 13–26% more | Your Chill slows 19–38% more |
| +# to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +2 to maximum Poison stacks on an enemy |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Necklace

Necklace · Any class

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/amulet_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/amulet_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/amulet_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/amulet_r3.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Life and Mana by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| — | Bone Charm | 1–4 | 8 → 12 <br><sub>mana 6 → 9</sub> | 8 → 13 <br><sub>mana 6 → 9</sub> | 9 → 14 <br><sub>mana 7 → 10</sub> | 10 → 16 <br><sub>mana 7 → 12</sub> | 10–61 → 200–1,213 |
| — | Copper Amulet | 5–8 | 14 → 18 <br><sub>mana 10 → 13</sub> | 15 → 19 <br><sub>mana 10 → 14</sub> | 16 → 21 <br><sub>mana 11 → 15</sub> | 18 → 24 <br><sub>mana 13 → 17</sub> | 81–149 → 1,621–2,986 |
| — | Silver Pendant | 9–12 | 20 → 24 <br><sub>mana 14 → 17</sub> | 21 → 25 <br><sub>mana 15 → 18</sub> | 23 → 28 <br><sub>mana 16 → 20</sub> | 26 → 31 <br><sub>mana 18 → 22</sub> | 174–253 → 3,480–5,058 |
| — | Gold Locket | 13–16 | 25 → 30 <br><sub>mana 18 → 21</sub> | 27 → 31 <br><sub>mana 19 → 22</sub> | 29 → 34 <br><sub>mana 21 → 24</sub> | 33 → 39 <br><sub>mana 24 → 28</sub> | 281–368 → 5,612–7,352 |
| — | Jewelled Torc | 17–20 | 31 → 36 <br><sub>mana 22 → 25</sub> | 33 → 37 <br><sub>mana 23 → 27</sub> | 36 → 41 <br><sub>mana 26 → 29</sub> | 41 → 46 <br><sub>mana 29 → 33</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (37; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +9–21% Critical Strike Multiplier | +10–23% Critical Strike Multiplier | +15–35% Critical Strike Multiplier |
| +#% increased Movement Speed | +6–14% increased Movement Speed | +7–16% increased Movement Speed | +8–18% increased Movement Speed | +12–27% increased Movement Speed |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| Regenerate # Mana per second | Regenerate 0.3–0.8 Mana per second | Regenerate 0.4–1.1 Mana per second | Regenerate 0.6–1.5 Mana per second | Regenerate 0.8–2.2 Mana per second |
| +# to maximum Stamina | +8–16 to maximum Stamina | +19–38 to maximum Stamina | +30–61 to maximum Stamina | +46–91 to maximum Stamina |
| Regenerate # Stamina per second | Regenerate 1–3 Stamina per second | Regenerate 1.7–5.1 Stamina per second | Regenerate 2.4–7.2 Stamina per second | Regenerate 3.6–10.8 Stamina per second |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |
| Gain # Mana per Hit | Gain 1–2 Mana per Hit | Gain 2–3 Mana per Hit | Gain 2–4 Mana per Hit | Gain 3–6 Mana per Hit |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +# to Intelligence | +2–5 to Intelligence | +3–7 to Intelligence | +4–10 to Intelligence | +6–15 to Intelligence |
| +# to all Attributes | +1–3 to all Attributes | +1–4 to all Attributes | +2–6 to all Attributes | +3–8 to all Attributes |
| +#% Fire Damage | +6–12% Fire Damage | +7–14% Fire Damage | +8–15% Fire Damage | +12–23% Fire Damage |
| +#% Lightning Damage | +6–12% Lightning Damage | +7–14% Lightning Damage | +8–15% Lightning Damage | +12–23% Lightning Damage |
| +#% Poison Damage | +6–12% Poison Damage | +7–14% Poison Damage | +8–15% Poison Damage | +12–23% Poison Damage |
| +#% Frost Damage | +6–12% Frost Damage | +7–14% Frost Damage | +8–15% Frost Damage | +12–23% Frost Damage |
| Fire Damage ignores #% of enemy Fire Resistance | Fire Damage ignores 5–10% of enemy Fire Resistance | Fire Damage ignores 6–11% of enemy Fire Resistance | Fire Damage ignores 6–13% of enemy Fire Resistance | Fire Damage ignores 10–19% of enemy Fire Resistance |
| Lightning Damage ignores #% of enemy Lightning Resistance | Lightning Damage ignores 5–10% of enemy Lightning Resistance | Lightning Damage ignores 6–11% of enemy Lightning Resistance | Lightning Damage ignores 6–13% of enemy Lightning Resistance | Lightning Damage ignores 10–19% of enemy Lightning Resistance |
| Poison Damage ignores #% of enemy Poison Resistance | Poison Damage ignores 5–10% of enemy Poison Resistance | Poison Damage ignores 6–11% of enemy Poison Resistance | Poison Damage ignores 6–13% of enemy Poison Resistance | Poison Damage ignores 10–19% of enemy Poison Resistance |
| Frost Damage ignores #% of enemy Frost Resistance | Frost Damage ignores 5–10% of enemy Frost Resistance | Frost Damage ignores 6–11% of enemy Frost Resistance | Frost Damage ignores 6–13% of enemy Frost Resistance | Frost Damage ignores 10–19% of enemy Frost Resistance |
| +# to Fire skills | +1 to Fire skills | +1 to Fire skills | +1 to Fire skills | +2 to Fire skills |
| +# to Lightning skills | +1 to Lightning skills | +1 to Lightning skills | +1 to Lightning skills | +2 to Lightning skills |
| +# to Poison skills | +1 to Poison skills | +1 to Poison skills | +1 to Poison skills | +2 to Poison skills |
| +# to Frost skills | +1 to Frost skills | +1 to Frost skills | +1 to Frost skills | +2 to Frost skills |
| Your Ignites last #% longer | Your Ignites last 12–24% longer | Your Ignites last 14–27% longer | Your Ignites last 15–31% longer | Your Ignites last 23–46% longer |
| Your Chill slows #% more | Your Chill slows 10–20% more | Your Chill slows 11–23% more | Your Chill slows 13–26% more | Your Chill slows 19–38% more |
| +# to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +1 to maximum Poison stacks on an enemy | +2 to maximum Poison stacks on an enemy |
| Your Lightning arcs to # more enemy | Your Lightning arcs to 1 more enemy | Your Lightning arcs to 1 more enemy | Your Lightning arcs to 1 more enemy | Your Lightning arcs to 2 more enemies |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Ring

Ring · Any class

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/ring_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/ring_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/ring_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/ring_r3.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Life and Mana by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| — | Iron Band | 1–4 | 6 → 9 <br><sub>mana 8 → 12</sub> | 6 → 9 <br><sub>mana 8 → 13</sub> | 7 → 10 <br><sub>mana 9 → 14</sub> | 7 → 12 <br><sub>mana 10 → 16</sub> | 10–61 → 200–1,213 |
| — | Copper Ring | 5–8 | 10 → 13 <br><sub>mana 14 → 18</sub> | 10 → 14 <br><sub>mana 15 → 19</sub> | 11 → 15 <br><sub>mana 16 → 21</sub> | 13 → 17 <br><sub>mana 18 → 24</sub> | 81–149 → 1,621–2,986 |
| — | Silver Ring | 9–12 | 14 → 17 <br><sub>mana 20 → 24</sub> | 15 → 18 <br><sub>mana 21 → 25</sub> | 16 → 20 <br><sub>mana 23 → 28</sub> | 18 → 22 <br><sub>mana 26 → 31</sub> | 174–253 → 3,480–5,058 |
| — | Gold Signet | 13–16 | 18 → 21 <br><sub>mana 25 → 30</sub> | 19 → 22 <br><sub>mana 27 → 31</sub> | 21 → 24 <br><sub>mana 29 → 34</sub> | 24 → 28 <br><sub>mana 33 → 39</sub> | 281–368 → 5,612–7,352 |
| — | Jewelled Ring | 17–20 | 22 → 25 <br><sub>mana 31 → 36</sub> | 23 → 27 <br><sub>mana 33 → 37</sub> | 26 → 29 <br><sub>mana 36 → 41</sub> | 29 → 33 <br><sub>mana 41 → 46</sub> | 398–491 → 7,955–9,826 |

**Affixes it can roll** (23; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Life | +6–12 to maximum Life | +17–34 to maximum Life | +28–56 to maximum Life | +42–84 to maximum Life |
| +# to maximum Mana | +5–10 to maximum Mana | +12–24 to maximum Mana | +19–38 to maximum Mana | +29–57 to maximum Mana |
| Adds +# Damage | Adds +1–3 Damage | Adds +2–7 Damage | Adds +4–11 Damage | Adds +6–17 Damage |
| +#% increased Damage | +6–14% increased Damage | +7–17% increased Damage | +9–20% increased Damage | +13–30% increased Damage |
| +#% increased Attack Speed | +3–7% increased Attack Speed | +3–7% increased Attack Speed | +3–8% increased Attack Speed | +5–12% increased Attack Speed |
| +#% Critical Strike Chance | +1–3% Critical Strike Chance | +1–3% Critical Strike Chance | +1–4% Critical Strike Chance | +2–6% Critical Strike Chance |
| +#% Critical Strike Multiplier | +8–18% Critical Strike Multiplier | +9–21% Critical Strike Multiplier | +10–23% Critical Strike Multiplier | +15–35% Critical Strike Multiplier |
| Regenerate # Life per second | Regenerate 0.5–1.5 Life per second | Regenerate 1–3.1 Life per second | Regenerate 1.6–4.7 Life per second | Regenerate 2.3–7 Life per second |
| Regenerate # Mana per second | Regenerate 0.3–0.8 Mana per second | Regenerate 0.4–1.1 Mana per second | Regenerate 0.6–1.5 Mana per second | Regenerate 0.8–2.2 Mana per second |
| Gain # Life per Hit | Gain 1–3 Life per Hit | Gain 2–6 Life per Hit | Gain 3–9 Life per Hit | Gain 5–14 Life per Hit |
| Gain # Mana per Hit | Gain 1–2 Mana per Hit | Gain 2–3 Mana per Hit | Gain 2–4 Mana per Hit | Gain 3–6 Mana per Hit |
| +#% increased Rarity of Items found | +3–7% increased Rarity of Items found | +3–8% increased Rarity of Items found | +4–8% increased Rarity of Items found | +5–13% increased Rarity of Items found |
| +#% increased Gold found | +5–12% increased Gold found | +6–13% increased Gold found | +6–15% increased Gold found | +9–22% increased Gold found |
| +# to Strength | +2–5 to Strength | +3–7 to Strength | +4–10 to Strength | +6–15 to Strength |
| +# to Dexterity | +2–5 to Dexterity | +3–7 to Dexterity | +4–10 to Dexterity | +6–15 to Dexterity |
| +# to Intelligence | +2–5 to Intelligence | +3–7 to Intelligence | +4–10 to Intelligence | +6–15 to Intelligence |
| +# to all Attributes | +1–3 to all Attributes | +1–4 to all Attributes | +2–6 to all Attributes | +3–8 to all Attributes |
| +#% Fire Damage | +6–12% Fire Damage | +7–14% Fire Damage | +8–15% Fire Damage | +12–23% Fire Damage |
| +#% Lightning Damage | +6–12% Lightning Damage | +7–14% Lightning Damage | +8–15% Lightning Damage | +12–23% Lightning Damage |
| +#% Poison Damage | +6–12% Poison Damage | +7–14% Poison Damage | +8–15% Poison Damage | +12–23% Poison Damage |
| +#% Frost Damage | +6–12% Frost Damage | +7–14% Frost Damage | +8–15% Frost Damage | +12–23% Frost Damage |
| +#% Frost Resistance | +4–8% Frost Resistance | +5–9% Frost Resistance | +5–10% Frost Resistance | +8–15% Frost Resistance |
| +#% Fire Resistance | +4–8% Fire Resistance | +5–9% Fire Resistance | +5–10% Fire Resistance | +8–15% Fire Resistance |

## Belt

Belt · Any class

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/archer/belt_r0.png" width="72" alt=""> | <img src="public/models/items/icons/archer/belt_r1.png" width="72" alt=""> | <img src="public/models/items/icons/archer/belt_r2.png" width="72" alt=""> | <img src="public/models/items/icons/archer/belt_r3.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Armour by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| — | Rope Belt | 1–4 | 3 → 5 | 3 → 5 | 3 → 5 | 3 → 6 | 10–61 → 200–1,213 |
| — | Leather Belt | 5–8 | 5 → 7 | 6 → 7 | 6 → 7 | 7 → 8 | 81–149 → 1,621–2,986 |
| — | Studded Belt | 9–12 | 7 → 8 | 7 → 9 | 8 → 10 | 9 → 12 | 174–253 → 3,480–5,058 |
| — | Plated Belt | 13–16 | 9 → 10 | 9 → 12 | 10 → 13 | 12 → 14 | 281–368 → 5,612–7,352 |
| — | Warden Girdle | 17–20 | 12 → 13 | 12 → 14 | 13 → 15 | 15 → 16 | 398–491 → 7,955–9,826 |

**Affixes it can roll** (3; Unique values ×1.25, Legendary ×1.5)

| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |
|---|---|---|---|---|
| +# to maximum Healing Potions | +1–2 to maximum Healing Potions | +1–3 to maximum Healing Potions | +2–3 to maximum Healing Potions | +2–5 to maximum Healing Potions |
| +# to maximum Mana Potions | +1–2 to maximum Mana Potions | +1–3 to maximum Mana Potions | +2–3 to maximum Mana Potions | +2–5 to maximum Mana Potions |
| +#% increased Stamina Regeneration | +8–16% increased Stamina Regeneration | +9–18% increased Stamina Regeneration | +10–20% increased Stamina Regeneration | +15–31% increased Stamina Regeneration |

## Potions

| Potion | Effect | Price | Stack |
|---|---|---|---|
| Healing Potion | Restores 30% life +25 | 15 gold | 5 |
| Mana Potion | Restores 40% mana +15 | 12 gold | 5 |

## Names

Normal items use the tier name. Rare items take a random first and second word, Uniques add a suffix to the tier name, Legendaries take a name from the list.

- **Rare, first word:** Grim, Dread, Storm, Blood, Raven, Ash, Iron, Gloom, Wolf, Bone, Rust, Ember, Hollow, Crow
- **Rare, second word:** Bite, Fang, Ward, Edge, Shroud, Song, Call, Brand, Veil, Mark, Thorn, Grip, Stride, Cowl, Coil
- **Unique suffix:** of the Watch, of Saint Aldo, of the Drowned, of Harrowmere, of the Gallows, of the Last Light, of the Tide, of Ravenhold
- **Legendary:** Emberheart, Sorrowmaker, Widow's Kiss, The Black Tide, The Grey Pilgrim, Nightfall, Wolfsbane, Oathbreaker, Hangman's Mercy, The Matron's Prism, Wardenstride, The Herald's Veil, Glacierbreaker, The Bitter Remedy, The Ouroboros, Saint's Ruin
