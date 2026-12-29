import * as T from 'three';

// Bake the twelve repeating shop bays from the chase direction, once at load.
// Project on the horizontal axis only. Keep verticals straight and preserve
// each part's depth within its tile. Pavement, masonry, palms and all gameplay
// objects stay in 3D. A 5 x 11 metre tile includes the full awning and flag.
const width=5,height=11,columns=6;
const yaw=0.165;
export function bakeFronts(renderer,scene,batches){
 const stage=new T.Scene(),matrix=new T.Matrix4();
 const target=new T.WebGLRenderTarget(1152,832,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,colorSpace:T.SRGBColorSpace});
 const camera=new T.OrthographicCamera(0,width*columns,height*2,0,.1,32);
 camera.position.z=16;
 // The lamp positions and sun direction stay unchanged in the live scene.
 // Each side has a slightly different view, but both see warm sky fill.
 stage.add(new T.HemisphereLight(0xd5eaff,0xe0ac90,1.83));
 const sun=new T.DirectionalLight(0xffe0b6,3.25),fill=new T.DirectionalLight(0xfff3dd,1.18);
 sun.position.set(-7,12,-7);fill.position.set(2,5,32);stage.add(sun,fill);
 const instances=[];
 for(const {n,items} of batches.values()){
  if(!items[0].bay)continue;
  const temp=new T.InstancedMesh(n.geometry,n.material,items.length);
  temp.frustumCulled=false;temp.count=0;
  for(const {bay,local,tint} of items){
   if(bay.i>=columns)continue;
   matrix.makeRotationY(bay.side*yaw);
   const x=bay.side*5.4;
   const tx=matrix.elements[0]*x+matrix.elements[8]*bay.z;
   const tz=matrix.elements[2]*x+matrix.elements[10]*bay.z;
   matrix.setPosition(width*(bay.i+.5)-tx,bay.side>0?height:0,-tz).multiply(local);
   temp.setMatrixAt(temp.count,matrix);temp.setColorAt(temp.count++,new T.Color(tint));
  }
  stage.add(temp);instances.push(temp);
 }
 const old=renderer.getRenderTarget(),color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
 try{
  renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.render(stage,camera);
 }finally{
  renderer.setRenderTarget(old);renderer.setClearColor(color,alpha);
  instances.forEach(mesh=>mesh.dispose());
 }
 // One draw for the whole distant street. Only Z changes each frame.
 const geometry=new T.BufferGeometry(),position=new T.BufferAttribute(new Float32Array(36*12),3);
 const uv=new T.BufferAttribute(new Float32Array(36*8),2),indices=[],tiles=[];
 const dx=width/2*Math.cos(yaw),dz=width/2*Math.sin(yaw);
 for(const side of [-1,1])for(let i=0;i<18;i++){
  const base=tiles.length*4;
  for(let j=0;j<4;j++){
   const right=j%2,top=j>>1;
   uv.setXY(base+j,(i%columns+.003+.994*right)/columns,((side>0?1:0)+.002+.996*top)/2);
   position.setXYZ(base+j,side*5.4+(right?dx:-dx),height*top,0);
  }
  tiles.push({base,z:-5*(i+.5),depth:dz*side});
  indices.push(base,base+1,base+2,base+2,base+1,base+3);
 }
 geometry.setAttribute('position',position.setUsage(T.DynamicDrawUsage));
 geometry.setAttribute('uv',uv);
 geometry.setIndex(indices);geometry.index.setUsage(T.DynamicDrawUsage);
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map:target.texture,alphaTest:.38}));
 mesh.frustumCulled=false;mesh.name='Far shopfronts';scene.add(mesh);

 return {update(distance,wrap){

  let count=0;
  for(const tile of tiles){
   const z=wrap(tile.z+distance);
   if(z>=-22||z< -62)continue;
   const {base,depth}=tile;
   position.setZ(base,z-depth);position.setZ(base+1,z+depth);
   position.setZ(base+2,z-depth);position.setZ(base+3,z+depth);
   const at=base/4*6;
   for(let j=0;j<6;j++)geometry.index.array[count++]=indices[at+j];
  }
  geometry.setDrawRange(0,count);
  position.needsUpdate=true;
  // Move both transition edges together at exact bay boundaries.
  geometry.index.needsUpdate=true;
 },dispose(){target.dispose()}};
}
