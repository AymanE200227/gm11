import * as THREE from 'three';

const east=Math.PI/2, west=-east;
const building=(model,edge,z,height,yaw=0)=>({model,edge,z,height,yaw});
export const rabatLots={
  gate:[
    building('udayas-kasbah',-32,143,38,Math.PI-.26),
    building('medina-corner',57,142,28,west),
  ],
  railway:[
    building('medina-corner',-34,58,33,east),
    building('medina-corner',-38,127,40,east-.11),
    {model:'rabat-tram',center:47,z:97,length:64,base:.28},
    building('roadwork-barrier',-31,136,4,Math.PI+.28),
  ],
  street:[
    building('medina-corner',34,47,28,west),
    building('medina-corner',-39,128,34,east+.11),
    building('souk-cart',-33,57,10,east),
    building('souk-cart',35,104,9,west),
  ],
  station:[
    {model:'bouregreg-quay',edge:57,z:45,length:90,width:7,height:11,yaw:east,base:-9},
    {model:'bouregreg-quay',edge:57,z:135,length:90,width:7,height:11,yaw:east,base:-9},
    building('medina-corner',-35,80,29,east),
    {model:'rabat-tram',center:47,z:111,length:64,base:.28},
  ],
  palace:[
    building('hassan-tower',-38,113,77,Math.PI-.30),
    building('mohammed-v-mausoleum-clean',36,105,38,Math.PI+.46),
  ],
};

function addLevels(parent,pivot,source,z,switchAt){
  const near=source.getObjectByName('Near'),far=source.getObjectByName('Far');
  for(const [meshGroup,range] of [[near,{detailNear:switchAt}],[far,{detailFar:switchAt}]]){
    const level=meshGroup.clone(true);
    // Preserve any transforms on the source scene's ancestry.
    level.matrix.copy(meshGroup.matrixWorld);
    level.matrixAutoUpdate=false;
    level.traverse(mesh=>{
      if(!mesh.isMesh)return;
      Object.assign(mesh.userData,range,{detailZ:z,instanceKey:'rabat:'+mesh.geometry.uuid+':'+mesh.material.uuid});
    });
    pivot.add(level);
  }
  parent.add(pivot);
}

export function addRabatLandmarks(root,district,kit,lowPower){
  for(const lot of rabatLots[district]){
    const source=kit.get(lot.model);
    if(!source)continue;
    source.updateMatrixWorld(true);
    const pivot=new THREE.Group();
    pivot.name=lot.model;
    pivot.rotation.y=lot.yaw??0;
    const rotation=new THREE.Matrix4().makeRotationY(pivot.rotation.y);
    const bounds=new THREE.Box3().setFromObject(source).applyMatrix4(rotation);
    const size=bounds.getSize(new THREE.Vector3());
    const middle=bounds.getCenter(new THREE.Vector3());
    const scale=lot.length?lot.length/size.z:lot.height/size.y;
    // The quay spans a whole half-block but only rises to promenade level.
    const dimensions=lot.width
      ? new THREE.Vector3(lot.width/size.x,lot.height/size.y,scale)
      : new THREE.Vector3(scale,scale,scale);
    const anchor=lot.center===undefined?(lot.edge<0?bounds.max.x:bounds.min.x):middle.x;
    const pose=new THREE.Group();
    pose.scale.copy(dimensions);
    pose.position.set((lot.center??lot.edge)-dimensions.x*anchor,
      (lot.base??.14)-dimensions.y*bounds.min.y,lot.z-dimensions.z*middle.z);
    pose.add(pivot);
    const switchAt=lot.model==='souk-cart'?(lowPower?65:100):(lowPower?105:160);
    addLevels(pose,pivot,source,lot.z,switchAt);
    root.add(pose);
  }
}

