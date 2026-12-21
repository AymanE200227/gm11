import * as T from 'three';

// The chase camera always faces north. Keep the tower in the distant layer,
// and the near doors and balconies in true 3D for lateral motion.
export async function loadFronts(scene,models,layout){
 const loader=new T.TextureLoader();
 const [face,door,landmark,fronds]=await Promise.all(['building_facade','turquoise_door','hassan_tower','date_palm'].map(async id=>{
  const tex=await loader.loadAsync('assets/'+id+'.webp');tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;return tex;
 }));
 const plane=(w,h,map,alpha=false)=>{
  const material=alpha?new T.MeshBasicMaterial({map,alphaTest:.45,toneMapped:false}):new T.MeshStandardMaterial({map,roughness:.84});
  return new T.Mesh(new T.PlaneGeometry(w,h).translate(0,h/2,0),material);
 };
 for(const [id,map,w,h] of [['front',face,7.25,7.3],['doorway',door,2.2,3.05]]){
  models[id]=plane(w,h,map);
  layout.assets[id]={pivot:[0,0,0],dimensions:[w,h,0]};
 }
 const tower=plane(7.7,12.1,landmark,true);
 tower.name='Hassan Tower • distant relief';
 tower.position.set(3.25,-.75,-51);scene.add(tower);
 const tree=plane(6,7.8,fronds,true);
 const skyline=new T.InstancedMesh(tree.geometry,tree.material,6);
 for(let i=0;i<6;i++){
  const scale=.53+.09*(i%3);
  skyline.setMatrixAt(i,new T.Matrix4().makeScale(scale,scale,1).setPosition([-6,-4,-2,1.2,5.3,7][i],1,-46-i%3));
 }
 scene.add(skyline);
}
