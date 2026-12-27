import * as Three from 'three';

function falloffTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const context=canvas.getContext('2d');
  const gradient=context.createRadialGradient(32,32,0,32,32,31);
  gradient.addColorStop(0,'rgba(255,255,255,.68)');
  gradient.addColorStop(.32,'rgba(255,255,255,.43)');
  gradient.addColorStop(.73,'rgba(255,255,255,.11)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  context.fillStyle=gradient;
  context.fillRect(0,0,64,64);
  return new Three.CanvasTexture(canvas);
}

// Each fixture owns a fixed color and pool of light. The two shadowless
// point lights add nearby character response in High without growing shader cost.
export function createStreetLighting(scene, fixtures, wrap, high){
  const texture=falloffTexture();
  const material=new Three.MeshBasicMaterial({map:texture,transparent:true,opacity:.21,
    depthWrite:false,blending:Three.AdditiveBlending,toneMapped:false});
  const ground=new Three.InstancedMesh(new Three.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,fixtures.length);
  ground.name='Baked lantern pools';
  ground.frustumCulled=false;
  ground.instanceMatrix.setUsage(Three.DynamicDrawUsage);
  ground.renderOrder=1;
  scene.add(ground);
  const emitters=high?[1,2].map(()=>{
    const light=new Three.PointLight(0xffca74,0,4.4,2);
    scene.add(light);
    return light;
  }):[];
  const matrix=new Three.Matrix4();
  const nearest=[];
  function compare(a,b){return a.rank-b.rank}
  return function update(distance,cameraZ){
    let count=0;
    nearest.length=0;
    for(const fixture of fixtures){
      const z=wrap(fixture.z+distance);
      if(z< -35||z>cameraZ+2)continue;
      matrix.makeScale(3.25,1,4.05).setPosition(fixture.x*.89,.165,z);
      ground.setMatrixAt(count,matrix);
      ground.setColorAt(count++,fixture.color);
      if(emitters.length&&z>-12){
        fixture.rank=Math.abs(z-1.7);fixture.depth=z;nearest.push(fixture);
      }
    }
    ground.count=count;
    ground.instanceMatrix.needsUpdate=true;
    if(ground.instanceColor)ground.instanceColor.needsUpdate=true;
    if(!emitters.length)return;
    nearest.sort(compare);
    for(let i=0;i<emitters.length;i++){
      const light=emitters[i];
      const candidate=nearest[i];
      light.intensity=candidate?3.2:0;
      if(!candidate)continue;
      light.position.set(candidate.x,2.8,candidate.depth);
      light.color.copy(candidate.color);
    }
  };
}
