export const ARCHER_TIER_MODELS = {
  helmet: {
    2: 'pilot_hunter_hood',
    5: 'runebound_helmet',
    6: 'wanderer_hood',
    7: 'blackstorm_helm',
    8: 'shadowbow_helmet',
  },
  body: {
    2: 'pilot_hunter_jerkin',
    3: 'pilot_ranger_coat',
    4: 'runebound_aegis',
    6: 'wanderer_armor',
    7: 'blackstorm_cuirass',
    8: 'shadowbow_body',
  },
  gloves: {
    3: 'pilot_ranger_bracers',
    5: 'runebound_gloves',
    6: 'wanderer_gloves',
    7: 'blackstorm_gauntlets',
    8: 'shadowbow_gloves',
  },
  boots: {
    4: 'pilot_warden_treads',
    5: 'runebound_boots',
    6: 'wanderer_boots',
    7: 'blackstorm_boots',
    8: 'shadowbow_boots',
  },
  legs: {
    5: 'runebound_legguards',
    6: 'wanderer_trousers',
    7: 'blackstorm_legs',
    8: 'shadowbow_legs',
  },
};

export const WARRIOR_TIER_MODELS = {
  helmet: { 5: 'thorn_helm', 6: 'talon_helm' },
  body: { 5: 'thorn_cuirass', 6: 'talon_cuirass' },
  gloves: { 5: 'thorn_gauntlets', 6: 'talon_bracers' },
  boots: { 5: 'thorn_greaves', 6: 'talon_boots' },
  legs: { 5: 'thorn_belt', 6: 'talon_belt' },
};

export const MESHY_TIERS = {
  bow: ['bow_m0', 'bow_m1', 'bow_m2', 'bow_m3', 'bow_m4', 'runebound_bow', 'raven_bow', 'blackstorm_bow', 'shadowbow_bow'],
  sword1: [...Array(5).fill('sword1_m0'), 'thorn_sword'],
  sword2: Array(5).fill('sword2_m0'),
  hammer: [...Array(6).fill('hammer_m0'), 'talon_axe'],
  shield: [...Array(5).fill('shield_m0'), 'thorn_shield'],
};
