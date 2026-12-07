import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});

const terrain = await server.ssrLoadModule('/src/worlds/aboutMeWorld/TerrainAndForest.js');
const { default: Planner } = await server.ssrLoadModule('/src/worlds/aboutMeWorld/CityPlanner.js');

const {
  AIRPORT_SITE,
  HELIPAD_SITE,
  BUS_TERMINAL_SITE,
  RAIL_STATION_SITE,
  HARBOUR_SITE,
} = terrain;

const planner = new Planner();
const roadHalf = (width) => width * 0.5 + 4.8;
const add = (points, width, label) => planner.registerCorridor(points, roadHalf(width), label);

const V = (x, z) => ({ x, z });
add([V(-275, 248), V(-140, 248), V(0, 248), V(115, 248), V(220, 232)], 11.5, 'wf');
add([V(-275, 135), V(-150, 135), V(0, 135), V(120, 135), V(245, 135), V(385, 142)], 10.5, 'mid');
add([V(-260, 68), V(-125, 32), V(0, 26), V(125, 28), V(195, -68), V(195, -145)], 9.8, 'foot');
add([V(-75, 28), V(-75, 135), V(-75, 248), V(-75, 295)], 9.6, 'ns1');
add([V(15, 26), V(15, 135), V(15, 248), V(15, 295)], 10.2, 'ns2');
add([V(105, 28), V(105, 135), V(105, 248), V(105, 328)], 10.2, 'ns3');
add([V(-265, 68), V(-265, 135), V(-265, 248)], 8.2, 'res1');
add([V(-195, 68), V(-195, 135), V(-195, 248)], 8.2, 'res2');
add([V(-325, 68), V(-325, 135), V(-325, 238)], 8.2, 'res3');
add([V(AIRPORT_SITE.x - 8, AIRPORT_SITE.z + 58), V(-325, 68), V(-265, 68)], 9.2, 'air');
add([V(195, 28), V(195, 135), V(195, 236)], 9.6, 'east1');
add([V(275, 42), V(275, 135), V(275, 232)], 9.0, 'east2');
add(
  [V(HELIPAD_SITE.x - 16, HELIPAD_SITE.z + 12), V(275, 42), V(195, 28), V(125, 28)],
  8.8,
  'heli'
);
planner.registerCorridor(
  [
    V(RAIL_STATION_SITE.x, 218),
    V(RAIL_STATION_SITE.x, 155),
    V(RAIL_STATION_SITE.x, RAIL_STATION_SITE.z),
    V(RAIL_STATION_SITE.x, 42),
    V(-114, 12),
    V(-122, -45),
    V(-122, -108),
    V(-122, -148),
    V(-122, -172),
  ],
  9.5,
  'rail'
);

planner.registerReservedBox(0, -72, 68, 50, 'landmark');
planner.registerReservedBox(AIRPORT_SITE.x, AIRPORT_SITE.z, 132, 48, 'airport');
planner.registerReservedBox(HELIPAD_SITE.x, HELIPAD_SITE.z, 34, 34, 'helipad');
planner.registerReservedBox(BUS_TERMINAL_SITE.x, BUS_TERMINAL_SITE.z, 26, 24, 'bus');
planner.registerReservedBox(RAIL_STATION_SITE.x, RAIL_STATION_SITE.z, 22, 34, 'rail');
planner.registerReservedBox(HARBOUR_SITE.x, HARBOUR_SITE.z - 22, 120, 30, 'harbour');

const candidates = [
  ['projects', -300, 300, 18, 18],
  ['skills', 348, 72, 20, 16],
  ['achieve', -153, -80, 18, 18],
  ['contact', 268, 294, 16, 12],
];

for (const [name, x, z, hw, hd] of candidates) {
  const ok = planner.canPlaceFootprint(x, z, hw, hd, { minHeight: 1.2 });
  const h = terrain.sampleWorldHeight(x, z);
  console.log(name, { ok, h: Number(h.toFixed(2)), x, z });
  planner.registerReservedBox(x, z, hw, hd, name);
}

console.log('landmark h', terrain.sampleWorldHeight(0, -72).toFixed(2));
await server.close();
