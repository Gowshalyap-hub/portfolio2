import React, { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const ENV_MODEL_PATHS = {
  commonTree1: '/models/env/CommonTree_1.glb',
  commonTree3: '/models/env/CommonTree_3.glb',
  birchTree1: '/models/env/BirchTree_1.glb',
  pineTree2: '/models/env/PineTree_2.glb',
  palmTree1: '/models/env/PalmTree_1.glb',
  bush1: '/models/env/Bush_1.glb',
  bushBerries1: '/models/env/BushBerries_1.glb',
  rockMoss2: '/models/env/Rock_Moss_2.glb',
  rock4: '/models/env/Rock_4.glb',
  streetlight: '/models/env/Streetlight_Single.glb',
  signStop: '/models/env/Sign_Stop.glb',
  signTriangle: '/models/env/Sign_Triangle.glb',
  house1: '/models/env/House1.glb',
  house2: '/models/env/House2.glb',
  storyBalcony: '/models/env/2Story_Balcony_Mat.glb',
  building1Large: '/models/env/Building1_Large.glb',
  building2Large: '/models/env/Building2_Large.glb',
  building3Big: '/models/env/Building3_Big.glb',
  story1Sign: '/models/env/1Story_Sign_Mat.glb',
  story2Sign: '/models/env/2Story_Sign_Mat.glb',
  story2Columns: '/models/env/2Story_Columns_Mat.glb',
  story3Balcony: '/models/env/3Story_Balcony_Mat.glb',
  story4Wide: '/models/env/4Story_Wide_2Doors_Roof_Mat.glb',
  story6Stack: '/models/env/6Story_Stack_Mat.glb',
  trafficLight: '/models/env/TrafficLight.glb',
  streetlightDouble: '/models/env/Streetlight_Double.glb',
  signNoParking: '/models/env/Sign_NoParking.glb',
  bench1: '/models/env/Bench_1.glb',
  tableRound: '/models/env/Table_RoundSmall.glb',
  chair1: '/models/env/Chair_1.glb',
  flowers: '/models/env/Flowers.glb',
  boat: '/models/env/Boat.glb',
  boatSail: '/models/env/BoatWSail.glb',
};

Object.values(ENV_MODEL_PATHS).forEach((path) => {
  useGLTF.preload(path, '/draco/gltf/');
});

/**
 * Normalizes a GLB scene so its base sits at y = 0, centered on XZ,
 * scaled to `targetHeight`, with natural shadow casting & PBR roughness.
 */
function buildNormalizedTemplate(gltfScene, targetHeight) {
  const wrapper = new THREE.Group();
  const clone = gltfScene.clone(true);

  clone.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = true;
    child.receiveShadow = true;
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        if (m.roughness !== undefined && m.roughness < 0.45) {
          m.roughness = 0.65;
        }
        if (m.envMapIntensity !== undefined) {
          m.envMapIntensity = 0.85;
        }
      });
    }
  });

  // Compute unscaled bounds
  clone.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const safeH = Math.max(size.y, 0.001);
  const s = targetHeight / safeH;

  clone.scale.setScalar(s);
  clone.position.set(-center.x * s, -box.min.y * s, -center.z * s);
  wrapper.add(clone);
  return wrapper;
}

/**
 * Renders a normalized environmental GLB asset at the given transform.
 */
export function EnvModel({
  assetKey,
  targetHeight = 6,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}) {
  const path = ENV_MODEL_PATHS[assetKey];
  const { scene } = useGLTF(path, '/draco/gltf/');

  const instance = useMemo(() => {
    const template = buildNormalizedTemplate(scene, targetHeight);
    return template;
  }, [scene, targetHeight]);

  return (
    <primitive
      object={instance.clone(true)}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  );
}

/**
 * Batch-renders multiple placements of the same GLB asset efficiently
 * by sharing geometries & materials from one normalized template.
 */
export function EnvModelGroup({ assetKey, targetHeight = 6, items = [] }) {
  const path = ENV_MODEL_PATHS[assetKey];
  const { scene } = useGLTF(path, '/draco/gltf/');

  const template = useMemo(
    () => buildNormalizedTemplate(scene, targetHeight),
    [scene, targetHeight]
  );

  const clones = useMemo(
    () =>
      items.map((item, idx) => ({
        key: `${assetKey}-${idx}`,
        obj: template.clone(true),
        position: item.position,
        rotation: item.rotation || [0, 0, 0],
        scale: item.scale ?? 1,
      })),
    [template, items, assetKey]
  );

  return (
    <group>
      {clones.map((c) => (
        <primitive
          key={c.key}
          object={c.obj}
          position={c.position}
          rotation={c.rotation}
          scale={c.scale}
        />
      ))}
    </group>
  );
}
