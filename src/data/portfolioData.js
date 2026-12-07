export const PROFILE = {
  name: 'Gowshalya P.',
  role: 'AI/ML Developer',
  heroHeadingPrefix: 'Every Project is a',
  heroHeadingHighlight: 'Destination...',
  heroSubheading: 'Every Skill is a New Discovery.',
  heroIntro:
    'Welcome to my world! Explore my journey, discover my projects and get to know me as a developer.',
};

export const NAV_LINKS = [
  { id: 'home', label: 'Home', destinationId: null },
  { id: 'about', label: 'About', destinationId: 'origin' },
  { id: 'projects', label: 'Projects', destinationId: 'innovation-island' },
  { id: 'skills', label: 'Skills', destinationId: 'tech-city' },
  { id: 'achievements', label: 'Achievements', destinationId: 'achievement-mountain' },
  { id: 'contact', label: 'Contact', destinationId: 'connection-harbour' },
];

export const TRANSPORTS = [
  {
    id: 'airplane',
    name: 'Airplane',
    image: '/images/vehicle-airplane.jpg',
    modeLabel: 'Stratosphere Express',
    routeVerb: 'Flying',
    cruisingStat: 'High-Altitude Route',
    arrivalText: 'Touching down at your selected destination preview.',
    previewTag: 'Fastest Route',
  },
  {
    id: 'train',
    name: 'Train',
    image: '/images/vehicle-train.jpg',
    modeLabel: 'Skyline Bullet Rail',
    routeVerb: 'Gliding',
    cruisingStat: 'Express Rail Line',
    arrivalText: 'Arriving smoothly at your selected destination preview.',
    previewTag: 'Smooth Panorama',
  },
  {
    id: 'car',
    name: 'Car',
    image: '/images/vehicle-car.jpg',
    modeLabel: 'Coastal Grand Tourer',
    routeVerb: 'Cruising',
    cruisingStat: 'Scenic Highway',
    arrivalText: 'Pulling into your selected destination preview.',
    previewTag: 'Open Road',
  },
  {
    id: 'bus',
    name: 'Bus',
    image: '/images/vehicle-bus.jpg',
    modeLabel: 'Panorama Sky Coach',
    routeVerb: 'Touring',
    cruisingStat: 'Guided Loop',
    arrivalText: 'Next stop reached — destination preview is ready.',
    previewTag: 'Guided Tour',
  },
  {
    id: 'helicopter',
    name: 'Helicopter',
    image: '/images/vehicle-helicopter.jpg',
    modeLabel: 'Summit Sky Rotor',
    routeVerb: 'Ascending',
    cruisingStat: 'Aerial Perspective',
    arrivalText: 'Hovering above your selected destination preview.',
    previewTag: 'Aerial View',
  },
  {
    id: 'ship',
    name: 'Ship',
    image: '/images/vehicle-ship.jpg',
    modeLabel: 'Azure Horizon Cruiser',
    routeVerb: 'Sailing',
    cruisingStat: 'Ocean Crossing',
    arrivalText: 'Docking cleanly at your selected destination preview.',
    previewTag: 'Harbour Voyage',
  },
];

export const DESTINATIONS = [
  {
    id: 'origin',
    navId: 'about',
    title: 'My Origin',
    subtitle: 'About Me',
    fullTitle: 'My Origin – About Me',
    coordinates: '13.08° N, 80.27° E',
    region: 'Origin Point',
    image: '/images/dest-origin.jpg',
    badge: 'About Preview',
    focusRotation: [0.22, -2.95, 0.05],
    highlight: '[Placeholder: Developer Story & Background]',
    description:
      '[Placeholder: Your personal story, education, engineering philosophy, and AI/ML focus will be showcased here in Phase 2.]',
    placeholders: [
      { label: 'Focus Area', value: 'AI/ML Developer (Placeholder bio pending)' },
      { label: 'Education', value: '[Placeholder: Degree, institution & graduation year]' },
      { label: 'Interests', value: '[Placeholder: Core AI/ML domains & engineering interests]' },
    ],
  },
  {
    id: 'innovation-island',
    navId: 'projects',
    title: 'Innovation Island',
    subtitle: 'Projects',
    fullTitle: 'Innovation Island – Projects',
    coordinates: '18.42° N, 64.62° W',
    region: 'Project Archipelago',
    image: '/images/dest-island.jpg',
    badge: 'Projects Preview',
    focusRotation: [0.35, -0.35, 0.05],
    highlight: '[Placeholder: Featured AI/ML & Software Projects]',
    description:
      '[Placeholder: Curated case studies, architecture overviews, live demos, and source links for your projects will appear here in Phase 2.]',
    placeholders: [
      { label: 'Project 01', value: '[Placeholder: Featured AI/ML project title & summary]' },
      { label: 'Project 02', value: '[Placeholder: Applied data or full-stack project]' },
      { label: 'Project 03', value: '[Placeholder: Research or experimental build]' },
    ],
  },
  {
    id: 'tech-city',
    navId: 'skills',
    title: 'Technology City',
    subtitle: 'Skills',
    fullTitle: 'Technology City – Skills',
    coordinates: '35.68° N, 139.69° E',
    region: 'Engineering Hub',
    image: '/images/dest-city.jpg',
    badge: 'Skills Preview',
    focusRotation: [0.45, -3.9, 0.04],
    highlight: '[Placeholder: Technical Stack & Frameworks]',
    description:
      '[Placeholder: Your verified programming languages, machine learning libraries, frontend frameworks, and cloud tools will be organized here in Phase 2.]',
    placeholders: [
      { label: 'AI / ML', value: '[Placeholder: Models, frameworks & data tools]' },
      { label: 'Languages', value: '[Placeholder: Primary programming languages]' },
      { label: 'Web & Tools', value: '[Placeholder: Frontend, backend & deployment stack]' },
    ],
  },
  {
    id: 'achievement-mountain',
    navId: 'achievements',
    title: 'Achievement Mountain',
    subtitle: 'Achievements',
    fullTitle: 'Achievement Mountain – Achievements',
    coordinates: '46.54° N, 7.98° E',
    region: 'Alpine Summit',
    image: '/images/dest-mountain.jpg',
    badge: 'Achievements Preview',
    focusRotation: [0.58, -1.65, 0.05],
    highlight: '[Placeholder: Honors, Certifications & Milestones]',
    description:
      '[Placeholder: Hackathon awards, certifications, publications, and competitive milestones will be displayed here in Phase 2.]',
    placeholders: [
      { label: 'Awards', value: '[Placeholder: Hackathon or competition recognitions]' },
      { label: 'Certifications', value: '[Placeholder: Verified technical credentials]' },
      { label: 'Highlights', value: '[Placeholder: Speaking, leadership or research notes]' },
    ],
  },
  {
    id: 'connection-harbour',
    navId: 'contact',
    title: 'Connection Harbour',
    subtitle: 'Contact',
    fullTitle: 'Connection Harbour – Contact',
    coordinates: '37.77° N, 122.42° W',
    region: 'Harbour Dock',
    image: '/images/dest-harbour.jpg',
    badge: 'Contact Preview',
    focusRotation: [0.42, 0.55, 0.04],
    highlight: '[Placeholder: Direct Contact & Social Links]',
    description:
      '[Placeholder: Your preferred contact email, LinkedIn, GitHub, and inquiry channels will be connected here in Phase 2.]',
    placeholders: [
      { label: 'Email', value: '[Placeholder: your.email@example.com]' },
      { label: 'LinkedIn', value: '[Placeholder: linkedin.com/in/your-profile]' },
      { label: 'GitHub', value: '[Placeholder: github.com/your-username]' },
    ],
  },
];

export const RESUME_PLACEHOLDER = {
  title: 'Curriculum Vitae / Resume',
  subtitle: 'Recruiter Quick Access · Phase 1 Placeholder',
  summary:
    '[Placeholder: Upload or link your official PDF resume here so recruiters can preview qualifications and download directly.]',
  sections: [
    {
      heading: 'Profile Summary',
      detail: '[Placeholder: Concise career summary tailored for AI/ML Developer roles.]',
    },
    {
      heading: 'Experience & Internships',
      detail: '[Placeholder: Roles, organizations, dates, and measurable impact.]',
    },
    {
      heading: 'Education & Certifications',
      detail: '[Placeholder: University degree, coursework, and verified certifications.]',
    },
    {
      heading: 'Core Technical Competencies',
      detail: '[Placeholder: Verified AI/ML frameworks, languages, and tooling.]',
    },
  ],
};

export const SPECIAL_FEATURES = [
  {
    id: 'passport',
    number: '01',
    title: 'Digital Passport',
    description: 'Collect digital stamps when visiting portfolio sections.',
    actionLabel: 'Preview Stamp',
    statusTag: 'Phase 2 Interactive',
    sampleDetail:
      '[Preview] Visiting each destination awards a digital travel stamp in your portfolio passport.',
    accent: 'from-amber-400/25 to-yellow-300/10',
  },
  {
    id: 'first-person',
    number: '02',
    title: 'First-Person Travel Mode',
    description: "Experience journeys through a vehicle's cockpit or window.",
    actionLabel: 'Cockpit Preview',
    statusTag: 'Phase 2 Scenic View',
    sampleDetail:
      '[Preview] Optional cockpit or cabin-window perspective while traveling between sections.',
    accent: 'from-cyan-400/25 to-sky-400/10',
  },
  {
    id: 'diary',
    number: '03',
    title: 'My Travel Diary',
    description: 'Explore my learning journey and milestones.',
    actionLabel: 'Peek Inside',
    statusTag: 'Phase 2 Chronicle',
    sampleDetail:
      '[Preview] Chronological notes documenting milestones, experiments, and key takeaways.',
    accent: 'from-blue-400/25 to-indigo-400/10',
  },
  {
    id: 'quick-travel',
    number: '04',
    title: 'Quick Travel',
    description: 'Directly access Projects, Skills, About or Contact without animations.',
    actionLabel: 'Try Quick Access',
    statusTag: 'Active Now',
    sampleDetail:
      'Use the Quick Access bar or toggle Travel Mode OFF for zero-delay recruiter navigation.',
    accent: 'from-emerald-400/20 to-cyan-400/10',
  },
  {
    id: 'loading-exp',
    number: '05',
    title: 'Travel Loading Experience',
    description:
      'Display interesting developer facts, achievements and project statistics during travel transitions.',
    actionLabel: 'Next Sample',
    statusTag: 'Active in Transit',
    sampleDetail:
      '[Placeholder Fact: Add verified developer highlights, achievements, or project metrics to display during transit.]',
    accent: 'from-yellow-400/25 to-amber-300/10',
  },
];

export const TRAVEL_FACTS = [
  {
    label: 'Travel Loading Experience',
    text: '[Placeholder Fact: Verified developer highlights and project insights will appear here during transit.]',
  },
  {
    label: 'Recruiter Shortcut',
    text: 'Use Quick Access (Projects · Resume · Contact) or toggle Travel Mode OFF anytime for instant navigation.',
  },
  {
    label: 'Interactive 3D Globe',
    text: 'Drag the Earth anywhere in open sky space to inspect world landmarks and destination beacons.',
  },
];

export const GLOBE_LANDMARKS = [
  { id: 'eiffel', name: 'Eiffel Tower', city: 'Paris', lat: 48.8566, lon: 2.3522, type: 'tower', color: '#fbbf24' },
  { id: 'colosseum', name: 'Colosseum', city: 'Rome', lat: 41.8902, lon: 12.4922, type: 'arch', color: '#f59e0b' },
  { id: 'liberty', name: 'Statue of Liberty', city: 'New York', lat: 40.6892, lon: -74.0445, type: 'statue', color: '#34d399' },
  { id: 'bigben', name: 'Big Ben', city: 'London', lat: 51.5007, lon: -0.1246, type: 'clock', color: '#fbbf24' },
  { id: 'taj', name: 'Taj Mahal', city: 'Agra', lat: 27.1751, lon: 78.0421, type: 'dome', color: '#fef3c7' },
  { id: 'torii', name: 'Torii Gate', city: 'Kyoto', lat: 34.9671, lon: 135.7727, type: 'torii', color: '#ef4444' },
  { id: 'pagoda', name: 'Golden Pagoda', city: 'Bangkok', lat: 13.7563, lon: 100.5018, type: 'pagoda', color: '#facc15' },
  { id: 'origin-pin', name: 'My Origin', city: 'About Me', lat: 13.0827, lon: 80.2707, type: 'beacon', color: '#38bdf8', destinationId: 'origin' },
];

export const GLOBE_ROUTES = [
  { from: [13.0827, 80.2707], to: [48.8566, 2.3522], color: '#38bdf8' },
  { from: [48.8566, 2.3522], to: [40.6892, -74.0445], color: '#fbbf24' },
  { from: [13.0827, 80.2707], to: [34.9671, 135.7727], color: '#fbbf24' },
  { from: [51.5007, -0.1246], to: [41.8902, 12.4922], color: '#67e8f9' },
  { from: [27.1751, 78.0421], to: [13.7563, 100.5018], color: '#fde047' },
];
