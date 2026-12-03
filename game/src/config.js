// Glacier Cave Rally — shared tuning constants and the 8-car roster.
// Everything the other modules need to agree on lives here, in one place.

export const VIEW_W = 1280;
export const VIEW_H = 800;

export const WORLD_W = 2600;
export const WORLD_H = 1800;

// Track geometry.
export const TRACK_SAMPLES = 640;
export const ROAD_HALF = 64;
export const CAR_HALF_W = 11;
export const CAR_LEN = 36;

// Race format.
export const TOTAL_LAPS = 3;
export const COUNTDOWN_STEP = 0.9; // seconds per 3-2-1 light
export const RACE_CAR_COUNT = 8;

// Ice physics: low grip is the whole point of this rally. The car slides,
// so a corner rewards braking early and turning in smooth, not late and hard.
export const ENGINE_ACCEL = 460; // px/s^2 along the nose
export const BRAKE_ACCEL = 620;
export const REVERSE_ACCEL = 260;
export const MAX_SPEED = 520; // px/s, about 205 km/h on the HUD scale
export const MAX_REVERSE = 150;
export const STEER_RATE = 2.9; // rad/s at full lock, scaled down with speed
export const GRIP_FORWARD = 3.4; // how fast velocity aligns with the nose (low = slide)
export const GRIP_LATERAL = 1.15; // ice: sideways velocity dies very slowly
export const OFFROAD_DRAG = 1.6; // extra drag per second outside the ice road
export const WALL_BOUNCE = 0.35; // velocity kept after a wall scrape
export const HANDBRAKE_GRIP = 0.35; // grip multiplier while the handbrake is held

// HUD speed scale: px/s -> km/h shown on screen.
export const KMH_PER_PXS = 0.42;

// The eight cars. The player drives the blue-white ice buggy; every rival
// has its own colour and silhouette so the field reads at a glance.
export const CAR_SPECS = [
  { name: 'FROST', body: '#3fa9f5', trim: '#eaf7ff', roof: '#bfe6ff', kind: 'buggy', player: true },
  { name: 'EMBER', body: '#ff6b35', trim: '#ffd9c2', roof: '#ffb199', kind: 'coupe', player: false },
  { name: 'MINT', body: '#2fd6a3', trim: '#d2fff0', roof: '#9ff0d2', kind: 'hatch', player: false },
  { name: 'VIOLET', body: '#8b5cf6', trim: '#e6dcff', roof: '#c4b0ff', kind: 'coupe', player: false },
  { name: 'CRIMSON', body: '#ef2d4e', trim: '#ffd7de', roof: '#ff93a6', kind: 'buggy', player: false },
  { name: 'AMBER', body: '#ffb020', trim: '#fff0c9', roof: '#ffd97a', kind: 'hatch', player: false },
  { name: 'TEAL', body: '#0fb5b1', trim: '#d2fbf8', roof: '#7fe8e2', kind: 'coupe', player: false },
  { name: 'ROSE', body: '#ff5c9e', trim: '#ffd6e8', roof: '#ff9ec6', kind: 'hatch', player: false },
];

// Rival skill: target corner speed factor and wobble, so the field stays close.
export const RIVAL_SKILL = [0.97, 0.94, 0.99, 0.92, 0.95, 0.90, 0.93];

// Ice-cave palette, kept in one place so the track, cars and HUD agree.
export const PALETTE = {
  rockDeep: '#04121f',
  rock: '#0a2438',
  rockLight: '#12344d',
  iceRoad: '#a8d8ef',
  iceRoadDark: '#7fb8d9',
  iceEdge: '#dff4ff',
  snow: '#f4fbff',
  crystal: '#5ff2ff',
  crystalDeep: '#1fb6d6',
  beam: 'rgba(190, 235, 255, 0.10)',
  stalactite: '#9fc6dd',
  gold: '#ffd166',
  danger: '#ff5c5c',
};
