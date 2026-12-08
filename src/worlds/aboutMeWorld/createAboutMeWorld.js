import * as THREE from 'three';
import TerrainAndForest from './TerrainAndForest';
import OceanAndSky from './OceanAndSky';
import RoadAndTransportSystem from './RoadAndTransportSystem';
import LandmarksAndArchitecture from './LandmarksAndArchitecture';
import LivingEntities from './LivingEntities';
import ExplorerRig from './ExplorerRig';
import CityPlanner from './CityPlanner';
import SurfaceArrivalController from './surfaceArrivals';
import { DEFAULT_ABOUT_ME_VIEW } from './districtViews';

/**
 * Shared World Factory for the rebuilt About Me 3D World.
 * Used identically by both the isolated test route (?about-me-v2=1)
 * and the active About Me destination in App.jsx.
 */
export function createAboutMeWorld({ onReady, stage = 'Modern Island' } = {}) {
  return async (engine, root) => {
    if (engine.camera?.instance) {
      const { pos, target } = DEFAULT_ABOUT_ME_VIEW;
      engine.camera.controls.maxDistance = 1150;
      engine.camera.controls.minDistance = 24;
      engine.camera.defaultDistance = new THREE.Vector3(...pos).distanceTo(new THREE.Vector3(...target));
      engine.camera.controls.setLookAt(pos[0], pos[1], pos[2], target[0], target[1], target[2], false);
    }

    const oceanAndSky = new OceanAndSky({ engine });
    oceanAndSky.init(root);

    const terrainAndForest = new TerrainAndForest({ engine });
    await terrainAndForest.init(root);

    const planner = new CityPlanner();

    const roads = new RoadAndTransportSystem({ engine, planner });
    await roads.init(root);

    const landmarks = new LandmarksAndArchitecture({ engine, planner });
    await landmarks.init(root);

    const living = new LivingEntities({ engine });
    await living.init(root);

    const explorer = new ExplorerRig({ engine, landmarks });
    explorer.init();

    const surfaceArrivals = new SurfaceArrivalController({ engine, parentGroup: root });
    await surfaceArrivals.preload();

    const runSurfaceArrival = (starter, options = {}) => {
      explorer.setMovementEnabled(false);
      Promise.resolve(
        starter({
          ...options,
          onArriveDestination: () => {
            explorer.setMovementEnabled(true);
            options?.onArriveDestination?.();
          },
        })
      ).catch(() => {
        explorer.setMovementEnabled(true);
      });
    };

    const controller = {
      landmarks,
      explorer,
      focusPavilion: () => explorer.focusPavilion(),
      focusDestination: (id) => explorer.focusDestination(id),
      focusDestinationExterior: (id) => explorer.focusDestinationExterior(id),
      focusTransportCentre: (id) => explorer.focusTransportCentre(id),
      setExploreMode: () => explorer.setExploreMode(),
      setJoystickInput: (x, y) => explorer.setJoystickInput(x, y),
      startAirplaneArrival: (options) => {
        explorer.setMovementEnabled(false);
        try {
          landmarks.startAirplaneArrival({
            ...options,
            onArriveDestination: () => {
              explorer.setMovementEnabled(true);
              options?.onArriveDestination?.();
            },
          });
        } catch (error) {
          explorer.setMovementEnabled(true);
          throw error;
        }
      },
      startHelicopterArrival: (options) => {
        explorer.setMovementEnabled(false);
        try {
          landmarks.startHelicopterArrival({
            ...options,
            onArriveDestination: (destination) => {
              explorer.setMovementEnabled(true);
              options?.onArriveDestination?.(destination);
            },
          });
        } catch (error) {
          explorer.setMovementEnabled(true);
          throw error;
        }
      },
      startCarArrival: (options) => runSurfaceArrival((opts) => surfaceArrivals.startCarArrival(opts), options),
      startBusArrival: (options) => runSurfaceArrival((opts) => surfaceArrivals.startBusArrival(opts), options),
      startTrainArrival: (options) => runSurfaceArrival((opts) => surfaceArrivals.startTrainArrival(opts), options),
      startShipArrival: (options) => {
        landmarks.setStaticCruiseShipVisible(false);
        return runSurfaceArrival((opts) => surfaceArrivals.startShipArrival(opts), options);
      },
      setAirplaneFlightMode: (mode) => landmarks.setAirplaneFlightMode(mode),
      setAirplaneCameraView: (view) => landmarks.setAirplaneCameraView(view),
      setAirplaneAutoCycle: (enabled) => landmarks.setAirplaneAutoCycle(enabled),
      setHelicopterFlightMode: (mode) => landmarks.setHelicopterFlightMode(mode),
      setHelicopterCameraView: (view) => landmarks.setHelicopterCameraView(view),
      setHelicopterAutoCycle: (enabled) => landmarks.setHelicopterAutoCycle(enabled),
      flyToDistrict: (view) => {
        if (!view || !engine.camera) return null;
        landmarks.setLandmarkHighlight(view.id === 'landmark');
        return engine.camera.flyTo({
          position: view.pos,
          target: view.target,
          duration: 0.9,
        });
      },
      zoomIn: () => engine.camera?.zoomBy(0.78, true),
      zoomOut: () => engine.camera?.zoomBy(1.28, true),
      resetZoom: () => engine.camera?.resetZoom(true),
      update(delta, elapsed) {
        roads.update(delta, elapsed);
        landmarks.update(delta);
        living.update(delta, elapsed);
        surfaceArrivals.update(delta);
        explorer.update(delta);
      },
      destroy() {
        surfaceArrivals.destroy();
        explorer.destroy();
        living.destroy();
        landmarks.destroy();
        roads.destroy();
        oceanAndSky.destroy();
        terrainAndForest.destroy();
      },
    };

    if (onReady) {
      onReady({
        factoryName: 'createAboutMeWorld (src/worlds/aboutMeWorld)',
        stage,
        stats: terrainAndForest.stats,
        controller,
      });
    }

    return controller;
  };
}
