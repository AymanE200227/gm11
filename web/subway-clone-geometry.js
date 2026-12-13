import * as THREE from 'three';

// glTF primitives may share a POSITION buffer while drawing different indices.
// Bounds over every buffer vertex incorrectly include hidden shadow/LOD parts.
export function contactGeometry(mesh){
  const source=mesh.geometry,materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
  const solid=m=>m&&!m.transparent&&!/shadow|outlin/i.test(m.name),indices=[];
  const groups=source.groups.length?source.groups:[{start:0,count:source.index?.count??source.attributes.position.count,materialIndex:0}];
  for(const group of groups){if(!solid(materials[group.materialIndex]))continue;const start=Math.max(group.start,source.drawRange.start),end=Math.min(group.start+group.count,source.drawRange.start+source.drawRange.count);for(let i=start;i<end;i++)indices.push(source.index?source.index.getX(i):i);}
  if(!indices.length)return null;
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',source.attributes.position);geometry.setIndex(indices);
  const bounds=new THREE.Box3(),point=new THREE.Vector3();for(const i of indices)bounds.expandByPoint(point.fromBufferAttribute(source.attributes.position,i));geometry.boundingBox=bounds;geometry.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
  return geometry;
}

export function normalizedQuaternionSamples(input){
  const values=[...input];for(let i=0;i<values.length;i+=4){const length=Math.hypot(...values.slice(i,i+4));if(length<1e-8){values[i]=values[i+1]=values[i+2]=0;values[i+3]=1;}else for(let j=0;j<4;j++)values[i+j]/=length;}return values;
}
