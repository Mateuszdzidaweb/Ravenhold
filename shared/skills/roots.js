// The skill each class starts with, the root of its tree.
export const ROOT_SKILL = { archer: 'power', warrior: 'heavy' };

export const HEAVY_STRIKE = {
  name: 'Heavy Strike',
  kind: 'single',
  windup: 0.4,
  mana: 8,
  cd: 0,
  mult: 1.6,
  per: 0.3375,
  desc: 'A crushing blow against one enemy.',
};

export const POWER_SHOT = {
  name: 'Power Shot',
  kind: 'single',
  mana: 8,
  cd: 0,
  mult: 1.7,
  per: 0.3375,
  desc: 'A heavy, slow arrow that hits one enemy hard. In a party, the target becomes your quarry for 6 s: your party members hit it 15% harder.',
};
