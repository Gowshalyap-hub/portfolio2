import { sampleRiverCenterX, sampleWorldHeight } from './TerrainAndForest';

/**
 * Master Urban Planning & Footprint Validation System.
 * Ensures zero road-building intersections, clean corridor clearances around
 * avenues, railway tracks, rivers, and reserved transport facilities.
 */
export default class CityPlanner {
  constructor({ sampleHeight = sampleWorldHeight, sampleRiverX = sampleRiverCenterX } = {}) {
    this.sampleHeight = sampleHeight;
    this.sampleRiverX = sampleRiverX;
    this.corridors = [];
    this.footprints = [];
  }

  /**
   * Register a polyline corridor (road, railway, river) with clearance half-width.
   */
  registerCorridor(points, halfWidth, label = 'corridor') {
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      this.corridors.push({
        ax: a.x ?? a[0],
        az: a.z ?? a[2] ?? a[1],
        bx: b.x ?? b[0],
        bz: b.z ?? b[2] ?? b[1],
        halfWidth,
        label,
      });
    }
  }

  /**
   * Register a reserved rectangular footprint (transport terminal, park, landmark, or building).
   */
  registerReservedBox(cx, cz, halfW, halfD, label = 'reserved') {
    this.footprints.push({
      minX: cx - halfW,
      maxX: cx + halfW,
      minZ: cz - halfD,
      maxZ: cz + halfD,
      label,
    });
  }

  _distToSegment(px, pz, ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
    const projX = ax + t * dx;
    const projZ = az + t * dz;
    return Math.hypot(px - projX, pz - projZ);
  }

  canPlaceFootprint(cx, cz, halfW, halfD, { minHeight = 2.0, checkRiver = true } = {}) {
    const hC = this.sampleHeight(cx, cz);
    if (hC < minHeight) return false;

    const samplePts = [
      [cx, cz],
      [cx - halfW, cz - halfD],
      [cx + halfW, cz - halfD],
      [cx - halfW, cz + halfD],
      [cx + halfW, cz + halfD],
      [cx, cz - halfD],
      [cx, cz + halfD],
      [cx - halfW, cz],
      [cx + halfW, cz],
    ];

    // 1. Keep out of river bed
    if (checkRiver) {
      for (let i = 0; i < samplePts.length; i += 1) {
        const [px, pz] = samplePts[i];
        if (pz > -165 && pz < 360 && Math.abs(px - this.sampleRiverX(pz)) < 15) {
          return false;
        }
      }
    }

    // 2. Keep clear of all road & railway corridors
    for (let c = 0; c < this.corridors.length; c += 1) {
      const seg = this.corridors[c];
      for (let i = 0; i < samplePts.length; i += 1) {
        const [px, pz] = samplePts[i];
        if (this._distToSegment(px, pz, seg.ax, seg.az, seg.bx, seg.bz) < seg.halfWidth) {
          return false;
        }
      }
    }

    // 3. Keep clear of existing building & transport footprints
    const minX = cx - halfW;
    const maxX = cx + halfW;
    const minZ = cz - halfD;
    const maxZ = cz + halfD;
    for (let f = 0; f < this.footprints.length; f += 1) {
      const box = this.footprints[f];
      if (minX < box.maxX && maxX > box.minX && minZ < box.maxZ && maxZ > box.minZ) {
        return false;
      }
    }

    return true;
  }

  placeValidated(cx, cz, halfW, halfD, label = 'building', opts = {}) {
    if (!this.canPlaceFootprint(cx, cz, halfW, halfD, opts)) {
      return false;
    }
    this.registerReservedBox(cx, cz, halfW + 1.2, halfD + 1.2, label);
    return true;
  }
}
