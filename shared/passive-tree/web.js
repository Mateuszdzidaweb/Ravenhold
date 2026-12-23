// The passive tree while it is being built: adds nodes and joins them. A node is { x, y, links: [ids], name, stats,
// region: its place in ALL_REGIONS, kind } and `desc` or `attr` where its kind has one. The kinds: 'root' (the
// medallion), 'small', 'attr', 'hub' (a crossroads), 'notable', 'mech' (a playstyle node) and 'keystone'.
import { wobble } from './places.js';
import { ALL_REGIONS } from './regions.js';

const WOBBLE = 6; // tree units
const CROSSROADS_STATS = { life: 6 }; // so every build finds some life on its way
const ID_PREFIX = { notable: 'n', mech: 'm', keystone: 'k' };

export class Web {
  nodes = { root: { x: 0, y: 0, name: 'Medallion', stats: {}, links: [], kind: 'root' } };
  smallCount = 0;

  // Returns the node's id, as all of these do.
  add(id, place, node, region, wobbleBy = WOBBLE) {
    this.nodes[id] = { ...wobble(place, id, wobbleBy), links: [], ...node, region: ALL_REGIONS.indexOf(region) };
    return id;
  }

  addSmall(id, place, region) {
    const stats = region.small[this.smallCount++ % region.small.length];
    return this.add(id, place, { name: region.name, stats, kind: 'small' }, region);
  }

  addAttribute(id, place, region) {
    return this.add(id, place, { name: 'Attribute', attr: region.attr, stats: {}, kind: 'attr' }, region);
  }

  addCrossroads(id, place, region) {
    return this.add(id, place, { name: 'Crossroads', stats: CROSSROADS_STATS, kind: 'hub' }, region);
  }

  // `kind`: 'notable', 'mech' or 'keystone'.
  addNamed(kind, place, { name, desc, ...stats }, region, wobbleBy) {
    const id = `${ID_PREFIX[kind]}_${name.toLowerCase().replace(/[^a-z]+/g, '')}`;
    return this.add(id, place, { name, desc, stats, kind }, region, wobbleBy);
  }

  link(first, second) {
    if (first === second || this.nodes[first].links.includes(second)) return;
    this.nodes[first].links.push(second);
    this.nodes[second].links.push(first);
  }

  // A small node at each of `places`, numbered after `id`, joined in a row between two nodes. `attributeAt`: which of
  // them is an attribute node instead.
  addRoad(from, to, places, { id, region, attributeAt }) {
    let last = from;
    places.forEach((place, index) => {
      const node = this.addSmallOrAttribute(`${id}${index}`, place, region, index === attributeAt);
      this.link(last, node);
      last = node;
    });
    this.link(last, to);
  }

  addSmallOrAttribute(id, place, region, isAttribute) {
    return isAttribute ? this.addAttribute(id, place, region) : this.addSmall(id, place, region);
  }
}
