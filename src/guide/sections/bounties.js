// The bounty board.
import { list } from '../html.js';

export const bounties = {
  id: 'bounties',
  name: 'Bounties',
  title: 'The bounty board',
  intro:
    'A notice board just inside the east gate posts <b>three contracts a day</b> for you: a cull of a kind that lives at your level, one or two of the bigger beasts, and a <b>hunt</b> for a named creature. New contracts go up at dawn.',
  body: list([
    '<b>Take</b> a contract at the board: up to three at a time, one hunt among them. Your contracts show on the quest tracker, and the map marks the region to hunt in, or the named creature itself, where it was last seen.',
    "A <b>hunt</b>'s creature is spawned for you when you take the contract: a level above you, with two and a half times the life and a harder bite, so bring potions. If someone else kills it, it comes back; only your kill counts.",
    "<b>Claim</b> the reward back at the board: gold and experience for every contract, Iron Scrap for a cull, a Golden Stone for a beast, and a Rare piece of your class's gear for a hunt.",
    'A contract you have taken stays yours past dawn; the ones you leave on the board are replaced. Abandon one from the board if you want its place back.',
  ]),
};
