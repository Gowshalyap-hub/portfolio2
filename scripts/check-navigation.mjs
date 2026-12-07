import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { DESTINATIONS, TRANSPORTS } from '../src/data/portfolioData.js';
import { resolveJourneyRoute } from '../src/data/journeyRoutes.js';
import {
  AIRPORT_SITE,
  BUS_TERMINAL_SITE,
  CAR_PARKING_SITE,
  HARBOUR_SITE,
  HELIPAD_SITE,
  RAIL_STATION_SITE,
  sampleWorldHeight,
} from '../src/worlds/aboutMeWorld/TerrainAndForest.js';

const expectedArrivals = {
  airplane: ['airport-runway', 'Existing airport runway & arrival apron'],
  helicopter: ['arrival-helipad', 'Existing island helipad'],
  car: ['car-parking', 'Existing city-centre car park'],
  bus: ['bus-terminal', 'Existing island bus terminal'],
  train: ['railway-station', 'Existing island railway station'],
  ship: ['harbour-dock', 'Existing island harbour dock'],
};

const expectedLandmarks = {
  origin: 'origin',
  'innovation-island': 'projects',
  'tech-city': 'skills',
  'achievement-mountain': 'achievements',
  'connection-harbour': 'contact',
};
assert.equal(TRANSPORTS.length, 6);
assert.equal(DESTINATIONS.length, 5);

const vite = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
});

try {
  const { ABOUT_ME_TRANSPORT_CENTRE_VIEWS } = await vite.ssrLoadModule(
    '/src/worlds/aboutMeWorld/districtViews.js'
  );
  const transportCentreIds = new Set(
    ABOUT_ME_TRANSPORT_CENTRE_VIEWS.map((centre) => centre.id)
  );
  const centreViews = new Map(
    ABOUT_ME_TRANSPORT_CENTRE_VIEWS.map((centre) => [centre.id, centre])
  );
  const carGround = sampleWorldHeight(CAR_PARKING_SITE.x, CAR_PARKING_SITE.z);
  const expectedCentreTargets = {
    'airport-runway': [AIRPORT_SITE.x, AIRPORT_SITE.y + 6, AIRPORT_SITE.z - 24],
    'arrival-helipad': [HELIPAD_SITE.x, HELIPAD_SITE.y + 2, HELIPAD_SITE.z],
    'car-parking': [CAR_PARKING_SITE.x, carGround + 8, CAR_PARKING_SITE.z],
    'bus-terminal': [BUS_TERMINAL_SITE.x, BUS_TERMINAL_SITE.y + 6, BUS_TERMINAL_SITE.z],
    'railway-station': [RAIL_STATION_SITE.x, RAIL_STATION_SITE.y + 6, RAIL_STATION_SITE.z],
    'harbour-dock': [
      HARBOUR_SITE.x - 124,
      HARBOUR_SITE.y + 8,
      HARBOUR_SITE.z + 38,
    ],
  };

  for (const [centreId, expectedTarget] of Object.entries(expectedCentreTargets)) {
    assert.deepEqual(centreViews.get(centreId)?.target, expectedTarget);
  }

  for (const transport of TRANSPORTS) {
    const [terminalId, terminalLabel] = expectedArrivals[transport.id] || [];
    assert.ok(terminalId, `Missing expected arrival for ${transport.id}`);

    for (const destination of DESTINATIONS) {
      const route = resolveJourneyRoute(transport.id, destination.id);
      assert.ok(route, `Missing route for ${transport.id} to ${destination.id}`);
      assert.equal(route.transportId, transport.id);
      assert.equal(route.destinationId, destination.id);
      assert.equal(route.terminal.id, terminalId);
      assert.equal(route.terminal.label, terminalLabel);
      assert.ok(
        transportCentreIds.has(route.terminal.id),
        `No About island centre view exists for ${transport.id}`
      );
      assert.equal(route.landmarkId, expectedLandmarks[destination.id]);
    }
  }

  assert.equal(resolveJourneyRoute('unknown-transport', 'origin'), null);
  assert.equal(resolveJourneyRoute('airplane', 'unknown-destination'), null);

  console.log('Navigation check passed: all 30 routes resolve to an existing About island transport centre and the selected destination landmark.');
} finally {
  await vite.close();
}
