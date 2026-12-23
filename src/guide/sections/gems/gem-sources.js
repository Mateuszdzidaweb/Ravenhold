// Where gems and sockets drop.
import { GEM_DROP, GRADE_CAP } from '../../../../shared/gems.js';
import { list } from '../../html.js';
import { finePercent, percent } from '../../numbers.js';

export function gemSources() {
  const { boss, mini, stone, iron, wood, creature, elite } = GEM_DROP;
  const lowestGrade = GRADE_CAP > 1 ? ', at the lowest of their grades' : '';
  return list([
    `Bosses: a gem every time (a grade up) and a second one ${percent(boss.gem2)} of the time; a Gem Socket I every time, a Socket II ${percent(boss.s2)}`,
    `Dungeon guardians: a gem ${percent(mini.gem)} (a grade up); Socket I ${percent(mini.s1)}, Socket II ${percent(mini.s2)}`,
    `Rift Stones: a gem ${percent(stone.gem)}; Socket I ${percent(stone.s1)}, Socket II ${percent(stone.s2)}`,
    `Iron-bound chests: a gem ${percent(iron.gem)}, Socket I ${percent(iron.s1)}, Socket II ${percent(iron.s2)}; wooden chests a gem ${percent(wood.gem)}, Socket I ${percent(wood.s1)}`,
    `Any creature: a gem ${finePercent(creature.gem)} (elites ${percent(elite.gem)}), a Socket I ${finePercent(creature.s1)} (elites ${percent(elite.s1)}); a Socket II from elites ${finePercent(elite.s2)}`,
    `<b>Idony the Lapidary</b>, at the stall east of the well: hand her any three gems, of any kind or grade (the set-aside ones too), and she gives you one gem of a kind in play, never one of the three${lowestGrade}`,
  ]);
}
