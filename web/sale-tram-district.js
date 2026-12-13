import * as THREE from 'three';

// edge is the closest permitted X to the tracks, measured after rotation.
// The positive-side tram reservation runs the whole line, centered at X=47.
const west = -Math.PI / 2;
const east = Math.PI / 2;
const lot = (model, edge, z, height, yaw) => ({model, edge, z, height, yaw});
export const saleLots = {
  gate: [
    lot('royal-riad', -40, 35, 41, east+.22), lot('tiled-gate', -45, 112, 46, Math.PI-.62),
    lot('rose-arcade', 63, 47, 43, west-.26), lot('apartment', 60, 137, 51, west-.18),
    lot('tram', 47, 103, 0, Math.PI),
  ],
  railway: [
    lot('rose-arcade', -41, 36, 42, east+.14), lot('apartment', -44, 119, 55, east+.18),
    lot('imperial-arch', 64, 62, 73, Math.PI+.54), lot('royal-riad', 61, 148, 45, west),
  ],
  street: [
    lot('imperial-arch', -40, 60, 70, Math.PI-.48), lot('royal-riad', -42, 148, 45, east+.18),
    lot('apartment', 62, 48, 48, west), lot('rose-arcade', 61, 123, 45, west-.12),
  ],
  station: [
    lot('apartment', -42, 44, 52, east+.2), lot('rose-arcade', -41, 130, 41, east),
    lot('tiled-gate', 60, 60, 48, Math.PI+.64), lot('apartment', 64, 143, 55, west),
    lot('tram', 47, 71, 0, Math.PI),
  ],
  palace: [
    lot('royal-riad', -38, 43, 54, east+.3), lot('tiled-gate', -42, 132, 46, Math.PI-.74),
    lot('rose-arcade', 61, 34, 41, west), lot('royal-riad', 63, 127, 52, west-.26),
  ],
};

export function addSaleLandmarks(root, district, kit, lowPower) {
  for (const {model, edge, z, height, yaw} of saleLots[district]) {
    const source = kit.get(model);
    if (!source) continue;
    const pivot = new THREE.Group();
    pivot.name = model;
    pivot.rotation.y = yaw;
    pivot.add(source.clone(true));
    const bounds = new THREE.Box3().setFromObject(pivot);
    const size = bounds.getSize(new THREE.Vector3());
    const tram = model === 'tram';
    const scale = tram ? 64 / size.z : height / size.y;
    pivot.scale.setScalar(scale);
    const anchorX = tram ? (bounds.min.x + bounds.max.x) / 2 : edge > 0 ? bounds.min.x : bounds.max.x;
    pivot.position.set(edge - scale * anchorX, (tram ? .28 : .14) - scale * bounds.min.y,
      z - scale * (bounds.max.z + bounds.min.z) / 2);
    const switchAt = lowPower ? 90 : 155;
    for (const level of ['Near','Far']) {
      pivot.getObjectByName(level).traverse(mesh => {
        if (!mesh.isMesh) return;
        mesh.userData.instanceKey = 'sale:' + mesh.geometry.uuid + ':' + mesh.material.uuid;
        mesh.userData.detailZ = z;
        if (level === 'Near') mesh.userData.detailNear = switchAt;
        else mesh.userData.detailFar = switchAt;
      });
    }
    root.add(pivot);
  }
}
