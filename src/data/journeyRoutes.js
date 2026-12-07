const ARRIVAL_TERMINALS = Object.freeze({
  airplane: { id: 'airport-runway', label: 'Existing airport runway & arrival apron' },
  helicopter: { id: 'arrival-helipad', label: 'Existing island helipad' },
  car: { id: 'car-parking', label: 'Existing city-centre car park' },
  bus: { id: 'bus-terminal', label: 'Existing island bus terminal' },
  train: { id: 'railway-station', label: 'Existing island railway station' },
  ship: { id: 'harbour-dock', label: 'Existing island harbour dock' },
});

const DESTINATION_LANDMARK_IDS = Object.freeze({
  origin: 'origin',
  'innovation-island': 'projects',
  'tech-city': 'skills',
  'achievement-mountain': 'achievements',
  'connection-harbour': 'contact',
});

export function resolveJourneyRoute(transportId, destinationId) {
  const terminal = ARRIVAL_TERMINALS[transportId];
  const landmarkId = DESTINATION_LANDMARK_IDS[destinationId];
  if (!terminal || !landmarkId) return null;

  return { transportId, destinationId, terminal, landmarkId };
}
