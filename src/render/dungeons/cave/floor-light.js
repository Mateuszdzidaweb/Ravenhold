// The pools of light on the floor, all in one mesh.
import { THEME } from '../../../theme.js';
import { createLightPools } from '../light-pools.js';

const STRENGTH = 0.55; // the real lights (cave-lights.js) do most of it
const TUNNEL_GLOW = [0.017, 0.019, 0.024];
const TUNNEL_GLOW_SPACING = 3.5; // metres

export function addFloorLight({ dungeon, group, pools, uTime }) {
  const dimmed = pools.map(pool => ({ ...pool, col: pool.col.map(value => value * STRENGTH) }));
  const inTunnels = THEME.id === 'dark' ? dungeon.tunnels.flatMap(placeTunnelGlow) : [];
  group.add(createLightPools([...dimmed, ...inTunnels], uTime));
}

// Faint and cold, down the middle of a tunnel: without it the tunnels between the lit chambers are black.
function placeTunnelGlow({ x1, z1, x2, z2, w: width }) {
  const count = Math.max(1, Math.round(Math.hypot(x2 - x1, z2 - z1) / TUNNEL_GLOW_SPACING));
  return Array.from({ length: count }, (_, index) => {
    const along = (index + 0.5) / count;
    return { x: x1 + (x2 - x1) * along, z: z1 + (z2 - z1) * along, r: width * 0.95, col: TUNNEL_GLOW, flick: 0 };
  });
}
