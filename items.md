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
| <img src="public/models/items/icons/sword1_v1.png" width="40" alt=""> | [One-handed Sword](#one-handed-sword) | Weapon | Warrior | Damage 6–11, 1.3/s, 1.8 m |
| <img src="public/models/items/icons/sword2_v1.png" width="40" alt=""> | [Two-handed Sword](#two-handed-sword) | Weapon | Warrior | Damage 11–19, 1/s, 2.1 m |
| <img src="public/models/items/icons/hammer_v1.png" width="40" alt=""> | [Two-handed Hammer](#two-handed-hammer) | Weapon | Warrior | Damage 14–23, 0.85/s, 1.9 m |
| <img src="public/models/items/icons/archer/bow_r3.png" width="40" alt=""> | [Bow](#bow) | Weapon | Archer | Damage 7–12, 1.15/s, 11 m |
| <img src="public/models/items/icons/crossbow_v1.png" width="40" alt=""> | [Crossbow](#crossbow) | Weapon | Archer | Damage 12–20, 0.75/s, 13 m |
| <img src="public/models/items/icons/shield_v1.png" width="40" alt=""> | [Shield](#shield) | Off-hand | Warrior | Armour 8, Block 15% |
| <img src="public/models/items/icons/archer/body_r3.png" width="40" alt=""> | [Body Armour](#body-armour) | Body armour | Warrior | Armour 14.4 |
| <img src="public/models/items/icons/archer/helmet_r3.png" width="40" alt=""> | [Helmet](#helmet) | Helmet | Warrior | Armour 6 |
| <img src="public/models/items/icons/archer/boots_r3.png" width="40" alt=""> | [Boots](#boots) | Boots | Warrior | Armour 4.8 |
| <img src="public/models/items/icons/archer/gloves_r3.png" width="40" alt=""> | [Gauntlets](#gauntlets) | Gloves | Warrior | Armour 3.6 |
| — | [Leather Armour](#leather-armour) | Body armour | Archer | Armour 12 |
| — | [Hood](#hood) | Helmet | Archer | Armour 5 |
| — | [Leather Boots](#leather-boots) | Boots | Archer | Armour 4 |
| — | [Leather Gloves](#leather-gloves) | Gloves | Archer | Armour 3 |
| <img src="public/models/items/icons/archer/amulet_r3.png" width="40" alt=""> | [Necklace](#necklace) | Necklace | Any class | Life +7, Mana +5 |
| <img src="public/models/items/icons/archer/ring_r3.png" width="40" alt=""> | [Ring](#ring) | Ring | Any class | Life +5, Mana +7 |
| <img src="public/models/items/icons/archer/belt_r3.png" width="40" alt=""> | [Belt](#belt) | Belt | Any class | Armour 2.5 |

## One-handed Sword

Weapon · Warrior · 1-handed · range 1.8 m · 1.3 attacks per second

| Normal | Rare | Unique | Legendary |
|:---:|:---:|:---:|:---:|
| <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> | <img src="public/models/items/icons/sword1_v1.png" width="72" alt=""> |
| 1 affix, base ×1 | 2–3 affixes, base ×1.05 | 3–4 affixes, base ×1.15 | 4–5 affixes, base ×1.3 |

**Damage by tier** (at the lowest → highest item level of the tier)

| | Tier | Item level | Normal | Rare | Unique | Legendary | Price (Normal → Legendary) |
|---|---|---|---|---|---|---|---|
| <img src="public/models/items/icons/sword1_v0.png" width="32" alt=""> | Rusty Sword | 1–4 | 6–11 → 9–16 <br><sub>11.1–16.3 dps</sub> | 6–12 → 9–16 <br><sub>11.7–16.3 dps</sub> | 7–13 → 10–18 <br><sub>13–18.2 dps</sub> | 8–14 → 11–20 <br><sub>14.3–20.2 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/sword1_v1.png" width="32" alt=""> | Arming Sword | 5–8 | 9–17 → 12–22 <br><sub>16.9–22.1 dps</sub> | 10–18 → 12–23 <br><sub>18.2–22.8 dps</sub> | 11–20 → 14–25 <br><sub>20.2–25.4 dps</sub> | 12–22 → 15–28 <br><sub>22.1–27.9 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/sword1_v1.png" width="32" alt=""> | Broadsword | 9–12 | 13–23 → 15–28 <br><sub>23.4–27.9 dps</sub> | 13–24 → 16–29 <br><sub>24.1–29.3 dps</sub> | 15–27 → 18–32 <br><sub>27.3–32.5 dps</sub> | 17–30 → 20–36 <br><sub>30.6–36.4 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/sword1_v2.png" width="32" alt=""> | Knight Sword | 13–16 | 16–29 → 19–34 <br><sub>29.3–34.5 dps</sub> | 17–31 → 20–36 <br><sub>31.2–36.4 dps</sub> | 18–34 → 21–39 <br><sub>33.8–39 dps</sub> | 21–38 → 24–44 <br><sub>38.4–44.2 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/sword1_v2.png" width="32" alt=""> | Runed Blade | 17–20 | 19–36 → 22–40 <br><sub>35.8–40.3 dps</sub> | 20–37 → 23–42 <br><sub>37.1–42.3 dps</sub> | 22–41 → 25–46 <br><sub>41–46.1 dps</sub> | 25–46 → 29–52 <br><sub>46.1–52.6 dps</sub> | 398–491 → 7,955–9,826 |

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
| <img src="public/models/items/icons/sword2_v0.png" width="32" alt=""> | Old Greatsword | 1–4 | 11–19 → 16–27 <br><sub>15–21.5 dps</sub> | 12–20 → 16–28 <br><sub>16–22 dps</sub> | 13–22 → 18–31 <br><sub>17.5–24.5 dps</sub> | 14–25 → 20–35 <br><sub>19.5–27.5 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/sword2_v1.png" width="32" alt=""> | Claymore | 5–8 | 17–30 → 22–38 <br><sub>23.5–30 dps</sub> | 18–31 → 23–40 <br><sub>24.5–31.5 dps</sub> | 20–34 → 25–43 <br><sub>27–34 dps</sub> | 22–39 → 28–49 <br><sub>30.5–38.5 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/sword2_v1.png" width="32" alt=""> | Zweihander | 9–12 | 23–40 → 28–48 <br><sub>31.5–38 dps</sub> | 24–42 → 29–51 <br><sub>33–40 dps</sub> | 27–46 → 32–55 <br><sub>36.5–43.5 dps</sub> | 30–52 → 36–63 <br><sub>41–49.5 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/sword2_v2.png" width="32" alt=""> | Executioner Blade | 13–16 | 29–51 → 34–59 <br><sub>40–46.5 dps</sub> | 31–53 → 36–62 <br><sub>42–49 dps</sub> | 34–59 → 39–68 <br><sub>46.5–53.5 dps</sub> | 38–66 → 44–77 <br><sub>52–60.5 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/sword2_v2.png" width="32" alt=""> | Kingsbane | 17–20 | 36–62 → 40–70 <br><sub>49–55 dps</sub> | 37–65 → 42–73 <br><sub>51–57.5 dps</sub> | 41–71 → 46–80 <br><sub>56–63 dps</sub> | 46–80 → 52–90 <br><sub>63–71 dps</sub> | 398–491 → 7,955–9,826 |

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
| <img src="public/models/items/icons/hammer_v0.png" width="32" alt=""> | Mallet | 1–4 | 14–23 → 20–33 <br><sub>15.7–22.5 dps</sub> | 15–24 → 21–34 <br><sub>16.6–23.4 dps</sub> | 16–26 → 23–38 <br><sub>17.8–25.9 dps</sub> | 18–30 → 26–42 <br><sub>20.4–28.9 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/hammer_v1.png" width="32" alt=""> | War Maul | 5–8 | 22–36 → 28–46 <br><sub>24.6–31.4 dps</sub> | 23–38 → 29–48 <br><sub>25.9–32.7 dps</sub> | 25–41 → 32–52 <br><sub>28.1–35.7 dps</sub> | 28–47 → 36–59 <br><sub>31.9–40.4 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/hammer_v1.png" width="32" alt=""> | Great Hammer | 9–12 | 30–49 → 36–58 <br><sub>33.6–39.9 dps</sub> | 31–51 → 37–61 <br><sub>34.9–41.6 dps</sub> | 34–56 → 41–67 <br><sub>38.3–45.9 dps</sub> | 39–63 → 46–76 <br><sub>43.4–51.9 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/hammer_v2.png" width="32" alt=""> | Skull Crusher | 13–16 | 38–62 → 43–71 <br><sub>42.5–48.4 dps</sub> | 39–65 → 46–75 <br><sub>44.2–51.4 dps</sub> | 43–71 → 50–82 <br><sub>48.4–56.1 dps</sub> | 49–80 → 56–93 <br><sub>54.8–63.3 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/hammer_v2.png" width="32" alt=""> | Doom Hammer | 17–20 | 45–75 → 51–84 <br><sub>51–57.4 dps</sub> | 48–78 → 54–88 <br><sub>53.5–60.4 dps</sub> | 52–86 → 59–97 <br><sub>58.6–66.3 dps</sub> | 59–97 → 67–109 <br><sub>66.3–74.8 dps</sub> | 398–491 → 7,955–9,826 |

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
| <img src="public/models/items/icons/bow_v0.png" width="32" alt=""> | Short Bow | 1–4 | 7–12 → 10–17 <br><sub>10.9–15.5 dps</sub> | 7–13 → 10–18 <br><sub>11.5–16.1 dps</sub> | 8–14 → 11–20 <br><sub>12.6–17.8 dps</sub> | 9–16 → 13–22 <br><sub>14.4–20.1 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/bow_v1.png" width="32" alt=""> | Hunting Bow | 5–8 | 11–19 → 14–24 <br><sub>17.3–21.8 dps</sub> | 11–20 → 15–25 <br><sub>17.8–23 dps</sub> | 13–22 → 16–27 <br><sub>20.1–24.7 dps</sub> | 14–24 → 18–31 <br><sub>21.8–28.2 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/bow_v1.png" width="32" alt=""> | Longbow | 9–12 | 15–25 → 18–30 <br><sub>23–27.6 dps</sub> | 16–27 → 19–32 <br><sub>24.7–29.3 dps</sub> | 17–29 → 20–35 <br><sub>26.4–31.6 dps</sub> | 19–33 → 23–40 <br><sub>29.9–36.2 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/bow_v2.png" width="32" alt=""> | Recurve Bow | 13–16 | 19–32 → 22–37 <br><sub>29.3–33.9 dps</sub> | 20–34 → 23–39 <br><sub>31–35.6 dps</sub> | 22–37 → 25–43 <br><sub>33.9–39.1 dps</sub> | 24–42 → 28–48 <br><sub>37.9–43.7 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/bow_v2.png" width="32" alt=""> | Warden Bow | 17–20 | 23–39 → 26–44 <br><sub>35.6–40.3 dps</sub> | 24–41 → 27–46 <br><sub>37.4–42 dps</sub> | 26–45 → 29–51 <br><sub>40.8–46 dps</sub> | 29–51 → 33–57 <br><sub>46–51.7 dps</sub> | 398–491 → 7,955–9,826 |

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
| <img src="public/models/items/icons/crossbow_v0.png" width="32" alt=""> | Light Crossbow | 1–4 | 12–20 → 17–28 <br><sub>12–16.9 dps</sub> | 13–21 → 18–30 <br><sub>12.8–18 dps</sub> | 14–23 → 20–33 <br><sub>13.9–19.9 dps</sub> | 16–26 → 22–37 <br><sub>15.8–22.1 dps</sub> | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/crossbow_v1.png" width="32" alt=""> | Arbalest | 5–8 | 19–31 → 24–40 <br><sub>18.8–24 dps</sub> | 20–33 → 25–42 <br><sub>19.9–25.1 dps</sub> | 22–36 → 27–46 <br><sub>21.8–27.4 dps</sub> | 24–41 → 31–51 <br><sub>24.4–30.8 dps</sub> | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/crossbow_v1.png" width="32" alt=""> | Heavy Crossbow | 9–12 | 25–42 → 30–51 <br><sub>25.1–30.4 dps</sub> | 27–45 → 32–53 <br><sub>27–31.9 dps</sub> | 29–49 → 35–58 <br><sub>29.3–34.9 dps</sub> | 33–55 → 40–66 <br><sub>33–39.8 dps</sub> | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/crossbow_v2.png" width="32" alt=""> | Siege Crossbow | 13–16 | 32–54 → 37–62 <br><sub>32.3–37.1 dps</sub> | 34–56 → 39–65 <br><sub>33.8–39 dps</sub> | 37–62 → 43–71 <br><sub>37.1–42.8 dps</sub> | 42–70 → 48–81 <br><sub>42–48.4 dps</sub> | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/crossbow_v2.png" width="32" alt=""> | Ballista Crossbow | 17–20 | 39–65 → 44–73 <br><sub>39–43.9 dps</sub> | 41–68 → 46–77 <br><sub>40.9–46.1 dps</sub> | 45–75 → 51–84 <br><sub>45–50.6 dps</sub> | 51–84 → 57–95 <br><sub>50.6–57 dps</sub> | 398–491 → 7,955–9,826 |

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
| <img src="public/models/items/icons/shield_v0.png" width="32" alt=""> | Buckler | 1–4 | 8 → 12 | 8 → 13 | 9 → 14 | 10 → 16 | 10–61 → 200–1,213 |
| <img src="public/models/items/icons/shield_v1.png" width="32" alt=""> | Kite Shield | 5–8 | 14 → 18 | 14 → 19 | 16 → 21 | 18 → 24 | 81–149 → 1,621–2,986 |
| <img src="public/models/items/icons/shield_v1.png" width="32" alt=""> | Tower Shield | 9–12 | 20 → 24 | 20 → 25 | 22 → 27 | 25 → 31 | 174–253 → 3,480–5,058 |
| <img src="public/models/items/icons/shield_v2.png" width="32" alt=""> | Knight Shield | 13–16 | 25 → 30 | 27 → 31 | 29 → 34 | 33 → 38 | 281–368 → 5,612–7,352 |
| <img src="public/models/items/icons/shield_v2.png" width="32" alt=""> | Aegis | 17–20 | 31 → 35 | 33 → 37 | 36 → 41 | 40 → 46 | 398–491 → 7,955–9,826 |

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
| <img src="public/models/armour/icons/body_t0.png" width="32" alt=""> | Padded Jack | 1–4 | 14 → 22 | 15 → 23 | 17 → 26 | 19 → 29 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/body_t1.png" width="32" alt=""> | Chain Shirt | 5–8 | 25 → 33 | 26 → 34 | 28 → 37 | 32 → 42 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/body_t2.png" width="32" alt=""> | Chain Hauberk | 9–12 | 35 → 43 | 37 → 45 | 40 → 49 | 46 → 56 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/body_t3.png" width="32" alt=""> | Brigandine | 13–16 | 46 → 53 | 48 → 56 | 52 → 61 | 59 → 69 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/body_t4.png" width="32" alt=""> | Plate Cuirass | 17–20 | 56 → 64 | 59 → 67 | 64 → 73 | 73 → 83 | 398–491 → 7,955–9,826 |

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
| <img src="public/models/armour/icons/helmet_t0.png" width="32" alt=""> | Iron Cap | 1–4 | 6 → 9 | 6 → 10 | 7 → 11 | 8 → 12 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/helmet_t1.png" width="32" alt=""> | Iron Coif | 5–8 | 10 → 14 | 11 → 14 | 12 → 16 | 13 → 18 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/helmet_t2.png" width="32" alt=""> | Nasal Helm | 9–12 | 15 → 18 | 15 → 19 | 17 → 21 | 19 → 23 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/helmet_t3.png" width="32" alt=""> | Barbute | 13–16 | 19 → 22 | 20 → 23 | 22 → 26 | 25 → 29 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/helmet_t4.png" width="32" alt=""> | Great Helm | 17–20 | 23 → 27 | 24 → 28 | 27 → 30 | 30 → 34 | 398–491 → 7,955–9,826 |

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
| <img src="public/models/armour/icons/boots_t0.png" width="32" alt=""> | Iron Boots | 1–4 | 5 → 7 | 5 → 8 | 6 → 9 | 6 → 10 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/boots_t1.png" width="32" alt=""> | Chain Boots | 5–8 | 8 → 11 | 9 → 11 | 9 → 12 | 11 → 14 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/boots_t2.png" width="32" alt=""> | Greaves | 9–12 | 12 → 14 | 12 → 15 | 13 → 16 | 15 → 19 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/boots_t3.png" width="32" alt=""> | Plated Sabatons | 13–16 | 15 → 18 | 16 → 19 | 17 → 20 | 20 → 23 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/boots_t4.png" width="32" alt=""> | Knight Sabatons | 17–20 | 19 → 21 | 20 → 22 | 21 → 24 | 24 → 28 | 398–491 → 7,955–9,826 |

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
| <img src="public/models/armour/icons/gloves_t0.png" width="32" alt=""> | Iron Mitts | 1–4 | 4 → 6 | 4 → 6 | 4 → 6 | 5 → 7 | 10–61 → 200–1,213 |
| <img src="public/models/armour/icons/gloves_t1.png" width="32" alt=""> | Mail Gloves | 5–8 | 6 → 8 | 7 → 9 | 7 → 9 | 8 → 11 | 81–149 → 1,621–2,986 |
| <img src="public/models/armour/icons/gloves_t2.png" width="32" alt=""> | Mail Gauntlets | 9–12 | 9 → 11 | 9 → 11 | 10 → 12 | 11 → 14 | 174–253 → 3,480–5,058 |
| <img src="public/models/armour/icons/gloves_t3.png" width="32" alt=""> | Plate Gauntlets | 13–16 | 11 → 13 | 12 → 14 | 13 → 15 | 15 → 17 | 281–368 → 5,612–7,352 |
| <img src="public/models/armour/icons/gloves_t4.png" width="32" alt=""> | Knight Gauntlets | 17–20 | 14 → 16 | 15 → 17 | 16 → 18 | 18 → 21 | 398–491 → 7,955–9,826 |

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
| — | Padded Tunic | 1–4 | 12 → 18 | 13 → 19 | 14 → 21 | 16 → 24 | 10–61 → 200–1,213 |
| — | Leather Jerkin | 5–8 | 21 → 27 | 22 → 28 | 24 → 31 | 27 → 35 | 81–149 → 1,621–2,986 |
| — | Hunter Jerkin | 9–12 | 29 → 36 | 31 → 38 | 34 → 41 | 38 → 46 | 174–253 → 3,480–5,058 |
| — | Ranger Coat | 13–16 | 38 → 44 | 40 → 47 | 44 → 51 | 49 → 58 | 281–368 → 5,612–7,352 |
| — | Warden Leathers | 17–20 | 47 → 53 | 49 → 56 | 54 → 61 | 61 → 69 | 398–491 → 7,955–9,826 |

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
| — | Cloth Hood | 1–4 | 5 → 8 | 5 → 8 | 6 → 9 | 7 → 10 | 10–61 → 200–1,213 |
| — | Leather Hood | 5–8 | 9 → 11 | 9 → 12 | 10 → 13 | 11 → 15 | 81–149 → 1,621–2,986 |
| — | Hunter Hood | 9–12 | 12 → 15 | 13 → 16 | 14 → 17 | 16 → 19 | 174–253 → 3,480–5,058 |
| — | Ranger Cowl | 13–16 | 16 → 19 | 17 → 19 | 18 → 21 | 21 → 24 | 281–368 → 5,612–7,352 |
| — | Warden Hood | 17–20 | 19 → 22 | 20 → 23 | 22 → 25 | 25 → 29 | 398–491 → 7,955–9,826 |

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
| — | Foot Wraps | 1–4 | 4 → 6 | 4 → 6 | 5 → 7 | 5 → 8 | 10–61 → 200–1,213 |
| — | Soft Boots | 5–8 | 7 → 9 | 7 → 9 | 8 → 10 | 9 → 12 | 81–149 → 1,621–2,986 |
| — | Hunter Boots | 9–12 | 10 → 12 | 10 → 13 | 11 → 14 | 13 → 15 | 174–253 → 3,480–5,058 |
| — | Ranger Treads | 13–16 | 13 → 15 | 13 → 16 | 15 → 17 | 16 → 19 | 281–368 → 5,612–7,352 |
| — | Warden Treads | 17–20 | 16 → 18 | 16 → 19 | 18 → 20 | 20 → 23 | 398–491 → 7,955–9,826 |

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
| — | Rag Wraps | 1–4 | 3 → 5 | 3 → 5 | 3 → 5 | 4 → 6 | 10–61 → 200–1,213 |
| — | Leather Gloves | 5–8 | 5 → 7 | 5 → 7 | 6 → 8 | 7 → 9 | 81–149 → 1,621–2,986 |
| — | Hunter Grips | 9–12 | 7 → 9 | 8 → 9 | 8 → 10 | 10 → 12 | 174–253 → 3,480–5,058 |
| — | Ranger Bracers | 13–16 | 9 → 11 | 10 → 12 | 11 → 13 | 12 → 14 | 281–368 → 5,612–7,352 |
| — | Warden Grips | 17–20 | 12 → 13 | 12 → 14 | 13 → 15 | 15 → 17 | 398–491 → 7,955–9,826 |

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
| — | Bone Charm | 1–4 | 7 → 11 <br><sub>mana 5 → 8</sub> | 7 → 11 <br><sub>mana 5 → 8</sub> | 8 → 12 <br><sub>mana 6 → 9</sub> | 9 → 14 <br><sub>mana 7 → 10</sub> | 10–61 → 200–1,213 |
| — | Copper Amulet | 5–8 | 12 → 16 <br><sub>mana 9 → 11</sub> | 13 → 17 <br><sub>mana 9 → 12</sub> | 14 → 18 <br><sub>mana 10 → 13</sub> | 16 → 21 <br><sub>mana 11 → 15</sub> | 81–149 → 1,621–2,986 |
| — | Silver Pendant | 9–12 | 17 → 21 <br><sub>mana 12 → 15</sub> | 18 → 22 <br><sub>mana 13 → 16</sub> | 20 → 24 <br><sub>mana 14 → 17</sub> | 22 → 27 <br><sub>mana 16 → 19</sub> | 174–253 → 3,480–5,058 |
| — | Gold Locket | 13–16 | 22 → 26 <br><sub>mana 16 → 19</sub> | 23 → 27 <br><sub>mana 17 → 19</sub> | 25 → 30 <br><sub>mana 18 → 21</sub> | 29 → 34 <br><sub>mana 21 → 24</sub> | 281–368 → 5,612–7,352 |
| — | Jewelled Torc | 17–20 | 27 → 31 <br><sub>mana 19 → 22</sub> | 29 → 32 <br><sub>mana 20 → 23</sub> | 31 → 36 <br><sub>mana 22 → 25</sub> | 35 → 40 <br><sub>mana 25 → 29</sub> | 398–491 → 7,955–9,826 |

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
| — | Iron Band | 1–4 | 5 → 8 <br><sub>mana 7 → 11</sub> | 5 → 8 <br><sub>mana 7 → 11</sub> | 6 → 9 <br><sub>mana 8 → 12</sub> | 7 → 10 <br><sub>mana 9 → 14</sub> | 10–61 → 200–1,213 |
| — | Copper Ring | 5–8 | 9 → 11 <br><sub>mana 12 → 16</sub> | 9 → 12 <br><sub>mana 13 → 17</sub> | 10 → 13 <br><sub>mana 14 → 18</sub> | 11 → 15 <br><sub>mana 16 → 21</sub> | 81–149 → 1,621–2,986 |
| — | Silver Ring | 9–12 | 12 → 15 <br><sub>mana 17 → 21</sub> | 13 → 16 <br><sub>mana 18 → 22</sub> | 14 → 17 <br><sub>mana 20 → 24</sub> | 16 → 19 <br><sub>mana 22 → 27</sub> | 174–253 → 3,480–5,058 |
| — | Gold Signet | 13–16 | 16 → 19 <br><sub>mana 22 → 26</sub> | 17 → 19 <br><sub>mana 23 → 27</sub> | 18 → 21 <br><sub>mana 25 → 30</sub> | 21 → 24 <br><sub>mana 29 → 34</sub> | 281–368 → 5,612–7,352 |
| — | Jewelled Ring | 17–20 | 19 → 22 <br><sub>mana 27 → 31</sub> | 20 → 23 <br><sub>mana 29 → 32</sub> | 22 → 25 <br><sub>mana 31 → 36</sub> | 25 → 29 <br><sub>mana 35 → 40</sub> | 398–491 → 7,955–9,826 |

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
| — | Rope Belt | 1–4 | 3 → 4 | 3 → 4 | 3 → 4 | 3 → 5 | 10–61 → 200–1,213 |
| — | Leather Belt | 5–8 | 4 → 6 | 5 → 6 | 5 → 6 | 6 → 7 | 81–149 → 1,621–2,986 |
| — | Studded Belt | 9–12 | 6 → 7 | 6 → 8 | 7 → 9 | 8 → 10 | 174–253 → 3,480–5,058 |
| — | Plated Belt | 13–16 | 8 → 9 | 8 → 10 | 9 → 11 | 10 → 12 | 281–368 → 5,612–7,352 |
| — | Warden Girdle | 17–20 | 10 → 11 | 10 → 12 | 11 → 13 | 13 → 14 | 398–491 → 7,955–9,826 |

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
