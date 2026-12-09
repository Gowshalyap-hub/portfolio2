import {
  ACHIEVEMENTS_SITE,
  AIRPORT_SITE,
  BUS_TERMINAL_SITE,
  CAR_PARKING_SITE,
  CONTACT_SITE,
  HARBOUR_SITE,
  HELIPAD_SITE,
  PROJECTS_SITE,
  RAIL_STATION_SITE,
  SKILLS_SITE,
  sampleWorldHeight,
} from './TerrainAndForest';

export const DEFAULT_ABOUT_ME_VIEW = {
  id: 'aerial',
  label: 'Aerial Island',
  pos: [290, 155, 560],
  target: [0, 28, 75],
};

export const ABOUT_ME_DISTRICT_VIEWS = [
  DEFAULT_ABOUT_ME_VIEW,
  { id: 'city', label: 'City Centre', pos: [18, 24, 220], target: [15, 28, 95] },
  { id: 'residential', label: 'Residential', pos: [-145, 36, 245], target: [-235, 16, 155] },
  { id: 'landmark', label: 'About Me', pos: [58, 42, 6], target: [0, 22, -72] },
  {
    id: 'projects',
    label: 'Projects',
    pos: [PROJECTS_SITE.x + 55, PROJECTS_SITE.y + 34, PROJECTS_SITE.z + 70],
    target: [PROJECTS_SITE.x, PROJECTS_SITE.y + 8, PROJECTS_SITE.z],
  },
  {
    id: 'skills',
    label: 'Skills',
    pos: [SKILLS_SITE.x + 50, SKILLS_SITE.y + 34, SKILLS_SITE.z + 70],
    target: [SKILLS_SITE.x, SKILLS_SITE.y + 8, SKILLS_SITE.z],
  },
  {
    id: 'achievements',
    label: 'Achievements',
    pos: [ACHIEVEMENTS_SITE.x - 50, ACHIEVEMENTS_SITE.y + 32, ACHIEVEMENTS_SITE.z + 70],
    target: [ACHIEVEMENTS_SITE.x, ACHIEVEMENTS_SITE.y + 8, ACHIEVEMENTS_SITE.z],
  },
  {
    id: 'contact',
    label: 'Contact',
    pos: [CONTACT_SITE.x + 45, CONTACT_SITE.y + 34, CONTACT_SITE.z + 60],
    target: [CONTACT_SITE.x, CONTACT_SITE.y + 8, CONTACT_SITE.z],
  },
  { id: 'harbour', label: 'Harbour & Waterfront', pos: [215, 42, 485], target: [85, 10, 340] },
  { id: 'street', label: 'Street Level', pos: [15, 13, 225], target: [28, 26, 95] },
  { id: 'mountains', label: 'Mountain & Park', pos: [-75, 86, 45], target: [-185, 42, -235] },
  { id: 'kids-park', label: 'Kids Park', pos: [152, 42, 242], target: [152, 2, 186] },
];

export const ABOUT_ME_TRANSPORT_CENTRE_VIEWS = [
  {
    id: 'airport-runway',
    label: 'Airport',
    pos: [AIRPORT_SITE.x + 92, AIRPORT_SITE.y + 78, AIRPORT_SITE.z + 95],
    target: [AIRPORT_SITE.x, AIRPORT_SITE.y + 6, AIRPORT_SITE.z - 24],
  },
  {
    id: 'arrival-helipad',
    label: 'Helipad',
    pos: [HELIPAD_SITE.x + 64, HELIPAD_SITE.y + 50, HELIPAD_SITE.z + 58],
    target: [HELIPAD_SITE.x, HELIPAD_SITE.y + 2, HELIPAD_SITE.z],
  },
  {
    id: 'car-parking',
    label: 'Car Park',
    pos: [
      CAR_PARKING_SITE.x + 56,
      sampleWorldHeight(CAR_PARKING_SITE.x, CAR_PARKING_SITE.z) + 52,
      CAR_PARKING_SITE.z + 58,
    ],
    target: [
      CAR_PARKING_SITE.x,
      sampleWorldHeight(CAR_PARKING_SITE.x, CAR_PARKING_SITE.z) + 8,
      CAR_PARKING_SITE.z,
    ],
  },
  {
    id: 'bus-terminal',
    label: 'Bus Terminal',
    pos: [BUS_TERMINAL_SITE.x + 58, BUS_TERMINAL_SITE.y + 48, BUS_TERMINAL_SITE.z + 54],
    target: [BUS_TERMINAL_SITE.x, BUS_TERMINAL_SITE.y + 6, BUS_TERMINAL_SITE.z],
  },
  {
    id: 'railway-station',
    label: 'Railway Station',
    pos: [RAIL_STATION_SITE.x + 58, RAIL_STATION_SITE.y + 50, RAIL_STATION_SITE.z + 54],
    target: [RAIL_STATION_SITE.x, RAIL_STATION_SITE.y + 6, RAIL_STATION_SITE.z],
  },
  {
    id: 'harbour-dock',
    label: 'Harbour',
    pos: [HARBOUR_SITE.x - 62, HARBOUR_SITE.y + 64, HARBOUR_SITE.z + 92],
    target: [HARBOUR_SITE.x - 124, HARBOUR_SITE.y + 8, HARBOUR_SITE.z + 38],
  },
];
