import * as THREE from 'three';
import CityPlanner from '../aboutMeWorld/CityPlanner';
import ProjectsTerrain, { sampleProjectsRiverX, sampleProjectsWorldHeight } from './ProjectsTerrain';
import ProjectsOceanAndSky from './ProjectsOceanAndSky';
import ProjectsRoadAndRail from './ProjectsRoadAndRail';
import ProjectsArchitecture from './ProjectsArchitecture';
import ProjectsLivingEntities from './ProjectsLivingEntities';
import ProjectsExplorerRig from './ProjectsExplorerRig';
import { DEFAULT_PROJECTS_VIEW } from './projectsViews';

/**
 * Shared World Factory for the Projects Destination World (Innovation Island).
 */
export function createProjectsWorld({ onReady, stage = 'Projects World' } = {}) {
  return async (engine, root) => {
    if (engine.camera?.instance) {
      const { pos, target } = DEFAULT_PROJECTS_VIEW;
      engine.camera.controls.maxDistance = 1150;
      engine.camera.controls.minDistance = 24;
      engine.camera.defaultDistance = new THREE.Vector3(...pos).distanceTo(new THREE.Vector3(...target));
      engine.camera.controls.setLookAt(pos[0], pos[1], pos[2], target[0], target[1], target[2], false);
    }

    const oceanAndSky = new ProjectsOceanAndSky({ engine });
    oceanAndSky.init(root);

    const terrain = new ProjectsTerrain({ engine });
    await terrain.init(root);

    const planner = new CityPlanner({
      sampleHeight: sampleProjectsWorldHeight,
      sampleRiverX: sampleProjectsRiverX,
    });

    const roads = new ProjectsRoadAndRail({ engine, planner });
    await roads.init(root);

    const architecture = new ProjectsArchitecture({ engine, planner });
    await architecture.init(root);

    const living = new ProjectsLivingEntities({ engine });
    await living.init(root);

    const explorer = new ProjectsExplorerRig({ engine, landmarks: architecture });
    explorer.init();

    const controller = {
      landmarks: architecture,
      explorer,
      focusExhibition: () => explorer.focusExhibition(),
      setExploreMode: () => explorer.setExploreMode(),
      setJoystickInput: (x, y) => explorer.setJoystickInput(x, y),
      flyToDistrict: (view) => {
        if (!view || !engine.camera) return null;
        architecture.setLandmarkHighlight(view.id === 'exhibition' || view.id === 'interior');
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
        architecture.update(delta);
        living.update(delta, elapsed);
        explorer.update(delta);
      },
      destroy() {
        explorer.destroy();
        living.destroy();
        architecture.destroy();
        roads.destroy();
        oceanAndSky.destroy();
        terrain.destroy();
      },
    };

    if (onReady) {
      onReady({
        factoryName: 'createProjectsWorld (src/worlds/projectsWorld)',
        stage,
        stats: terrain.stats,
        controller,
      });
    }

    return controller;
  };
}
