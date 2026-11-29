// Lantern Clash — stage select: three lantern-festival stages.
// Every stage is one palette plus one kind of ambient particle and one
// skyline, so the fight reads differently at a glance but the rules never
// change: same floor height, same walls, same fighter physics. The stage
// is picked on the title screen and shown in the HUD and the screenshots.
//
// Ambient particles are deterministic: the n-th particle of a round
// always spawns at the same place with the same drift, so a screenshot
// scene stages the same frame every time it runs.
import { FIELD } from './config.js';

export const STAGES = [
  {
    id: 'rooftop',
    name: 'ROOFTOP',
    tagline: 'Lanterns over the night roofs',
    skyTop: '#1b2340',
    skyBottom: '#4a2b4d',
    ground: '#3a2a3f',
    groundEdge: '#6b4a5e',
    moon: '#ffe9b0',
    silhouette: '#241a30',
    accent: '#ff5a3c',
    accent2: '#ffb347',
    particleColors: ['#ffb347', '#ff5a3c', '#ffe066'],
    particleKind: 'ember',
    decor: 'lanterns',
  },
  {
    id: 'riverside',
    name: 'RIVERSIDE',
    tagline: 'Fireflies above the lantern river',
    skyTop: '#0e2a3d',
    skyBottom: '#1d4a4d',
    ground: '#22382e',
    groundEdge: '#4a7a5e',
    moon: '#d8f5e4',
    silhouette: '#12262b',
    accent: '#2fd4c4',
    accent2: '#9ff5e4',
    particleColors: ['#9ff5e4', '#ffe066', '#7fe7d8'],
    particleKind: 'firefly',
    decor: 'river',
  },
  {
    id: 'temple',
    name: 'TEMPLE COURT',
    tagline: 'Petals drifting past the old gate',
    skyTop: '#33182e',
    skyBottom: '#6b2b33',
    ground: '#40262a',
    groundEdge: '#a85a4a',
    moon: '#ffd9c2',
    silhouette: '#2a1420',
    accent: '#ff7a6b',
    accent2: '#ffc46b',
    particleColors: ['#ffb3c2', '#ffe066', '#fff6e6'],
    particleKind: 'petal',
    decor: 'temple',
  },
];

export const STAGE_IDS = STAGES.map((stage) => stage.id);
export const DEFAULT_STAGE = 'rooftop';

export function stageById(id) {
  return STAGES.find((stage) => stage.id === id) ?? STAGES[0];
}

export function nextStageId(id) {
  const index = STAGE_IDS.indexOf(id);
  return STAGE_IDS[(index + 1) % STAGE_IDS.length];
}

// The ambient particle spawned as the `counter`-th of a round: position
// and drift come from the counter alone (a fixed-stride hash), never from
// Math.random, so replays and screenshots stay identical.
export function ambientParticle(stage, counter) {
  const x = (counter * 173 + 41) % FIELD.width;
  const y = FIELD.groundY - 60 - ((counter * 89 + 13) % 300);
  const color = stage.particleColors[counter % stage.particleColors.length];
  const kind = stage.particleKind;
  if (kind === 'ember') {
    return { x, y, vx: -14 - (counter % 5) * 4, vy: -26 - (counter % 4) * 8, life: 7, age: 0, size: 2 + (counter % 3), color, ambient: true, seed: counter };
  }
  if (kind === 'firefly') {
    return { x, y, vx: 10 + (counter % 4) * 6, vy: -6 - (counter % 3) * 5, life: 8, age: 0, size: 2 + (counter % 2), color, ambient: true, seed: counter };
  }
  // Petal: slow, sideways drift, gentle fall.
  return { x, y, vx: -22 - (counter % 3) * 8, vy: 12 + (counter % 3) * 6, life: 9, age: 0, size: 3 + (counter % 3), color, ambient: true, seed: counter };
}

// How often a new ambient particle joins the scene, per stage.
export function ambientIntervalSeconds(stage) {
  if (stage.particleKind === 'petal') return 0.28;
  if (stage.particleKind === 'firefly') return 0.45;
  return 0.35;
}
