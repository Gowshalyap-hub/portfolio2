import * as THREE from 'three';

/**
 * Converts latitude/longitude (degrees) into a 3D point on a sphere of given radius.
 * Matches standard equirectangular UV mapping used on Three.js SphereGeometry.
 */
export function latLonToVector3(lat, lon, radius = 2.2) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);

  const x = -(radius * Math.sin(phi) * Math.cos(theta));
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);

  return new THREE.Vector3(x, y, z);
}

/**
 * Returns a quaternion that aligns local +Y with the outward normal at `position`.
 */
export function getNormalQuaternion(position) {
  const up = new THREE.Vector3(0, 1, 0);
  const normal = position.clone().normalize();
  return new THREE.Quaternion().setFromUnitVectors(up, normal);
}

/**
 * Maps (lon, lat) in degrees to 2D equirectangular canvas pixels.
 */
function lonLatToXY(lon, lat, width, height) {
  const x = ((lon + 180) / 360) * width;
  const y = ((90 - lat) / 180) * height;
  return [x, y];
}

function drawContinent(ctx, points, width, height, fillStyle, strokeStyle, lineWidth = 4) {
  if (!points.length) return;
  ctx.beginPath();
  points.forEach(([lon, lat], idx) => {
    const [x, y] = lonLatToXY(lon, lat, width, height);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  if (strokeStyle) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

// Detailed continental outlines [lon, lat]
const CONTINENTS = {
  northAmerica: [
    [-168, 65], [-160, 71], [-140, 70], [-125, 72], [-100, 74], [-80, 70],
    [-62, 66], [-55, 52], [-66, 44], [-75, 36], [-81, 25], [-84, 30],
    [-90, 29], [-97, 26], [-96, 19], [-87, 21], [-83, 10], [-78, 8],
    [-85, 11], [-94, 15], [-105, 20], [-112, 28], [-117, 32], [-124, 41],
    [-125, 49], [-136, 58], [-152, 60], [-164, 55],
  ],
  greenland: [
    [-52, 60], [-42, 60], [-22, 70], [-18, 81], [-45, 83], [-68, 77], [-55, 68],
  ],
  southAmerica: [
    [-78, 9], [-72, 12], [-62, 10], [-50, 1], [-35, -6], [-39, -18],
    [-46, -24], [-53, -33], [-62, -40], [-67, -50], [-69, -55], [-74, -52],
    [-73, -40], [-71, -30], [-70, -18], [-77, -12], [-81, -5], [-79, 2],
  ],
  europe: [
    [-9, 37], [-9, 43], [-2, 44], [-4, 48], [2, 51], [8, 54], [6, 59],
    [10, 64], [18, 69], [28, 71], [42, 68], [58, 68], [58, 55], [46, 48],
    [38, 45], [29, 41], [23, 38], [18, 40], [15, 38], [12, 42], [8, 44],
    [3, 43], [-5, 36],
  ],
  uk: [
    [-6, 50], [1.5, 51], [1.5, 53], [-2, 58], [-6, 57], [-5, 53],
  ],
  africa: [
    [-17, 15], [-13, 28], [-6, 36], [10, 37], [12, 33], [24, 32], [32, 31],
    [38, 22], [43, 12], [51, 12], [48, 2], [41, -3], [40, -14], [35, -24],
    [28, -33], [19, -35], [15, -26], [12, -14], [9, -2], [9, 4], [2, 6],
    [-8, 5], [-16, 11],
  ],
  madagascar: [
    [44, -25], [47, -25], [50, -15], [49, -12], [44, -17],
  ],
  asia: [
    [28, 41], [36, 37], [35, 31], [42, 13], [54, 17], [59, 22], [56, 26],
    [49, 30], [62, 25], [69, 23], [73, 19], [77, 8], [81, 13], [86, 20],
    [92, 22], [97, 16], [100, 13], [104, 2], [104, 10], [109, 13], [108, 21],
    [116, 23], [122, 31], [120, 37], [126, 38], [129, 35], [131, 43], [140, 48],
    [142, 56], [156, 52], [162, 60], [176, 66], [170, 70], [135, 72], [105, 76],
    [75, 73], [60, 70], [58, 54], [46, 48], [38, 45],
  ],
  japan: [
    [130, 32], [135, 34], [140, 36], [142, 41], [145, 44], [141, 45], [137, 38], [132, 35],
  ],
  indonesia: [
    [96, 5], [105, -6], [114, -8], [108, -2], [98, 2],
  ],
  australia: [
    [114, -22], [122, -17], [131, -12], [136, -12], [142, -11], [146, -18],
    [153, -26], [150, -37], [141, -38], [132, -32], [122, -34], [115, -34], [113, -27],
  ],
  antarctica: [
    [-180, -72], [-120, -74], [-60, -66], [0, -70], [60, -68], [120, -67], [180, -72], [180, -90], [-180, -90],
  ],
};

/**
 * Generates procedural Earth textures (albedo map, roughness map, cloud layer).
 */
export function createEarthTextures() {
  const width = 2048;
  const height = 1024;

  // 1. Albedo Canvas
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Deep royal-to-azure ocean gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0, '#1e4fa3');
  oceanGrad.addColorStop(0.22, '#0c52c9');
  oceanGrad.addColorStop(0.5, '#0b6fe8');
  oceanGrad.addColorStop(0.78, '#0c52c9');
  oceanGrad.addColorStop(1, '#1b4794');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle equirectangular latitude/longitude cartography lines
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.12)';
  ctx.lineWidth = 1;
  for (let lat = -60; lat <= 60; lat += 30) {
    const [, y] = lonLatToXY(0, lat, width, height);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (let lon = -150; lon <= 180; lon += 30) {
    const [x] = lonLatToXY(lon, 0, width, height);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  // Coastal turquoise shelves around continents
  Object.entries(CONTINENTS).forEach(([key, pts]) => {
    if (key === 'antarctica') return;
    drawContinent(
      ctx,
      pts,
      width,
      height,
      'rgba(56, 189, 248, 0.28)',
      'rgba(56, 189, 248, 0.48)',
      18
    );
  });

  // Land gradient fill
  const landGrad = ctx.createLinearGradient(0, 0, 0, height);
  landGrad.addColorStop(0, '#dbeafe');
  landGrad.addColorStop(0.16, '#279b64');
  landGrad.addColorStop(0.36, '#34b669');
  landGrad.addColorStop(0.52, '#5ec969');
  landGrad.addColorStop(0.7, '#34a868');
  landGrad.addColorStop(0.86, '#7cb86c');
  landGrad.addColorStop(1, '#e2e8f0');

  Object.entries(CONTINENTS).forEach(([key, pts]) => {
    const fill = key === 'antarctica' || key === 'greenland' ? '#edf4ff' : landGrad;
    const stroke = key === 'antarctica' ? '#cbd5e1' : 'rgba(187, 247, 208, 0.72)';
    drawContinent(ctx, pts, width, height, fill, stroke, 3);
  });

  // Warm highland/desert regions
  const deserts = [
    [15, 22, 120, 52],
    [46, 23, 55, 32],
    [133, -24, 70, 38],
    [-110, 35, 50, 34],
    [95, 41, 65, 28],
  ];
  deserts.forEach(([lon, lat, rx, ry]) => {
    const [x, y] = lonLatToXY(lon, lat, width, height);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, rx);
    g.addColorStop(0, 'rgba(232, 198, 124, 0.58)');
    g.addColorStop(1, 'rgba(232, 198, 124, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 2. Cloud Layer Canvas (soft drifting cloud bands)
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 1024;
  cloudCanvas.height = 512;
  const cCtx = cloudCanvas.getContext('2d');
  cCtx.clearRect(0, 0, 1024, 512);

  for (let i = 0; i < 160; i++) {
    const x = (Math.sin(i * 47.3) * 0.5 + 0.5) * 1024;
    const y = (Math.cos(i * 23.1) * 0.4 + 0.5) * 512;
    const rx = 28 + (i % 5) * 14;
    const ry = 10 + (i % 4) * 5;
    const angle = (i % 5) * 0.18 - 0.35;

    // Draw across horizontal UV wrap boundaries to prevent any longitude seam
    const offsets = [0];
    if (x - rx < 0) offsets.push(1024);
    if (x + rx > 1024) offsets.push(-1024);

    offsets.forEach((dx) => {
      cCtx.save();
      cCtx.translate(x + dx, y);
      cCtx.rotate(angle);
      cCtx.scale(1, ry / rx);
      const g = cCtx.createRadialGradient(0, 0, 2, 0, 0, rx);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
      g.addColorStop(0.55, 'rgba(240, 249, 255, 0.24)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0)');
      cCtx.fillStyle = g;
      cCtx.beginPath();
      cCtx.arc(0, 0, rx, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.restore();
    });
  }

  const mapTexture = new THREE.CanvasTexture(canvas);
  mapTexture.colorSpace = THREE.SRGBColorSpace;
  mapTexture.wrapS = THREE.RepeatWrapping;
  mapTexture.anisotropy = 8;

  const cloudTexture = new THREE.CanvasTexture(cloudCanvas);
  cloudTexture.colorSpace = THREE.SRGBColorSpace;
  cloudTexture.wrapS = THREE.RepeatWrapping;

  return { mapTexture, cloudTexture };
}
