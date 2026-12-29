import * as T from 'three';

// The chase camera always faces north. Keep the tower in the distant layer,
// and the near doors and balconies in true 3D for lateral motion.
export async function loadFronts(scene,models,layout,adaptive=false){
 const loader=new T.TextureLoader();
 const [face,landmark,fronds]=await Promise.all(['building_facade','hassan_tower','date_palm'].map(async id=>{
  const tex=await loader.loadAsync('assets/'+id+'.webp');tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;return tex;
 }));
 const plane=(w,h,map,alpha=false)=>{
  const material=alpha?new T.MeshBasicMaterial({map,alphaTest:.45,toneMapped:false}):new T.MeshStandardMaterial({map,roughness:.84});
  return new T.Mesh(new T.PlaneGeometry(w,h).translate(0,h/2,0),material);
 };
 models.front=plane(4.8,7.3,face);
 layout.assets.front={pivot:[0,0,0],dimensions:[4.8,7.3,0]};
 const tower=plane(7,18.5,landmark,true);
 if(adaptive)tower.scale.setScalar(1.18);
 tower.material.fog=false;
 tower.name='Hassan Tower • distant relief';
 tower.position.set(9,0,-150);scene.add(tower);
 const tree=plane(6,7.8,fronds,true);
 if(adaptive)tree.material.alphaToCoverage=true;
 const skyline=new T.InstancedMesh(tree.geometry,tree.material,6);
 for(let i=0;i<6;i++){
  const scale=.53+.09*(i%3);
  skyline.setMatrixAt(i,new T.Matrix4().makeScale(scale,scale,1).setPosition([-6,-4,-2,1.2,5.3,7][i],1,-46-i%3));
 }
 scene.add(skyline);
}
