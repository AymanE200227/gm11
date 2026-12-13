import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
export async function createRunnerCoins(scene){
  const gltf=await new GLTFLoader().loadAsync('assets/coin-ten.glb');gltf.scene.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(gltf.scene),center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3()),scale=.58/Math.max(size.x,size.y,size.z);
  const normalize=new THREE.Matrix4().makeScale(scale,scale,scale).multiply(new THREE.Matrix4().makeTranslation(-center.x,-center.y,-center.z)),parts=[],matrix=new THREE.Matrix4();
  gltf.scene.traverse(n=>{if(!n.isMesh)return;const mesh=new THREE.InstancedMesh(n.geometry,n.material,96);mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);parts.push({mesh,base:normalize.clone().multiply(n.matrixWorld)});});
  return {set(index,transform){for(const p of parts)p.mesh.setMatrixAt(index,matrix.multiplyMatrices(transform,p.base));},commit(count){for(const p of parts){p.mesh.count=count;p.mesh.instanceMatrix.needsUpdate=true;}},parts:parts.length};
}
