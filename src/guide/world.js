import { WORLD_AREAS } from '../ui/world-areas.js';
import './tutorial.js';

const chart = document.querySelector('.chart');
const region = document.querySelector('.region');

const descriptions = {
  Woodlands:
    'Ravenhold stands on the western shore. Its east gate opens onto farms, wolf country and the road to the northern hills.',
  Amberwood: 'Look south-east for an island of copper-coloured woods. A river winds through the trees to the coast.',
  'Sunscar Dunes': 'South-west of the Woodlands, bands of golden sand run between ridges of bare rock.',
  Frostveil:
    'Snow covers the high peaks across the north-western strait. This island is separate from Frostfang Glacier in the Woodlands.',
  Ashfall: 'Beyond the north-eastern channel, glowing seams of lava cut through black volcanic rock.',
};

function selectArea(area, marker) {
  for (const button of chart.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button === marker));
  }
  region.querySelector('h3').textContent = area.name;
  const status = area.zone ? 'Playable now' : 'Future region';
  region.querySelector('strong').textContent = `Levels ${area.levels} · ${status}`;
  region.querySelector('p').textContent = descriptions[area.name] ?? '';
  region.querySelector('a').hidden = area.zone !== 'town';
}

for (const area of WORLD_AREAS) {
  const marker = document.createElement('button');
  marker.type = 'button';
  marker.style.left = area.anchor[0] + '%';
  marker.style.top = area.anchor[1] + '%';
  marker.textContent = area.name;
  marker.addEventListener('click', () => selectArea(area, marker));
  chart.append(marker);
}

selectArea(WORLD_AREAS[0], chart.querySelector('button'));
