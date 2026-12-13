import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const GOLD=0xd8ac64,STONE=0xc9b69a,PALE=0xf0dec0,TEAL=0x13746b;
const PURPLE=0x65395e,WOOD=0x684637,DARK=0x193640,WARM=0xffcd83;
const PERIOD=112;

// Decorative layer, aligned to the night world's 14 eight-metre bays. Geometry
// is original, opaque and texture-free. Low quality reduces motifs/tessellation;
// 'auto' is a fixed middle tier, not a hardware/performance detection promise.
function buildMotifs(low) {
  const models=new Map(),sources=new Map(),matrix=new THREE.Matrix4();
  const position=new THREE.Vector3(),scale=new THREE.Vector3(),quaternion=new THREE.Quaternion(),euler=new THREE.Euler();
  const source=(name,make)=>{if(!sources.has(name))sources.set(name,make());return sources.get(name);};
  const box=()=>source('box',()=>new THREE.BoxGeometry(1,1,1));
  const cylinder=()=>source('cylinder',()=>new THREE.CylinderGeometry(1,1,1,low?8:12));
  const cone=()=>source('cone',()=>new THREE.ConeGeometry(1,1,low?8:12));
  const sphere=()=>source('sphere',()=>new THREE.SphereGeometry(1,low?8:12,low?5:8));
  const dome=()=>source('dome',()=>new THREE.SphereGeometry(1,low?10:16,low?5:8,0,Math.PI*2,0,Math.PI/2));
  const gem=()=>source('gem',()=>new THREE.OctahedronGeometry(1));
  const ring=()=>source('ring',()=>new THREE.TorusGeometry(1,.07,4,low?12:20));
  function motif(name,draw) {
    const pieces=[[],[]];
    const p=(geometry,color,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0,lit=false)=>{
      let g=geometry.clone();if(g.index){const indexed=g;g=g.toNonIndexed();indexed.dispose();}
      position.set(x,y,z);scale.set(sx,sy,sz);quaternion.setFromEuler(euler.set(rx,ry,rz));matrix.compose(position,quaternion,scale);g.applyMatrix4(matrix);
      const c=new THREE.Color(color),colors=new Float32Array(g.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3){colors[i]=c.r;colors[i+1]=c.g;colors[i+2]=c.b;}
      g.setAttribute('color',new THREE.BufferAttribute(colors,3));pieces[lit?1:0].push(g);
    };
    draw(p);
    models.set(name,pieces.map(list=>{if(!list.length)return null;const g=mergeGeometries(list);list.forEach(piece=>piece.dispose());g.computeBoundingBox();g.computeBoundingSphere();return g;}));
  }
  const horseshoe=source('horseshoe',()=>{
    // Continuous horseshoe surround: no plane across the entrance opening.
    const s=new THREE.Shape();s.moveTo(-1.02,0);s.lineTo(-1.02,1.65);
    s.bezierCurveTo(-1.36,2.34,-.72,2.92,0,3.20);
    s.bezierCurveTo(.72,2.92,1.36,2.34,1.02,1.65);s.lineTo(1.02,0);
    s.lineTo(.82,0);s.lineTo(.82,1.70);
    s.bezierCurveTo(1.13,2.30,.60,2.72,0,2.98);
    s.bezierCurveTo(-.60,2.72,-1.13,2.30,-.82,1.70);s.lineTo(-.82,0);s.closePath();
    const g=new THREE.ExtrudeGeometry(s,{depth:.16,steps:1,bevelEnabled:true,bevelSegments:1,bevelSize:.025,bevelThickness:.02,curveSegments:low?5:9});
    g.translate(0,0,-.08);return g;
  });
  function tile(p,x,y,z,size=.16) {
    // Two crossed squares form an eight-point zellige star with an enamel inset.
    for(const angle of [0,Math.PI/4])p(box(),GOLD,x,y,z,size,size,.025,0,0,angle);
    p(gem(),TEAL,x,y,z+.025,size*.48,size*.48,.025);
  }
  function lamp(p,x,y,z,size=1) {
    for(const side of [-1,1])p(cylinder(),GOLD,x,y+side*.18*size,z,.14*size,.055*size,.14*size);
    p(cylinder(),WARM,x,y,z,.115*size,.28*size,.115*size,0,0,0,true);
    p(cone(),GOLD,x,y+.26*size,z,.18*size,.18*size,.18*size);
    p(gem(),GOLD,x,y-.26*size,z,.07*size,.14*size,.07*size);
    for(const side of [-1,1])p(box(),GOLD,x+side*.12*size,y,z,.025*size,.37*size,.025*size);
  }
  motif('portal',p=>{
    p(horseshoe,PALE);p(box(),TEAL,0,3.28,-.015,2.65,.20,.26);
    p(box(),GOLD,0,3.43,.01,2.78,.08,.30);
    for(const side of [-1,1]){
      p(box(),STONE,side*1.15,1.12,-.04,.18,2.24,.24);
      p(box(),TEAL,side*1.15,.42,.10,.20,.80,.10);
      p(box(),GOLD,side*1.15,2.22,.02,.34,.14,.32);
      for(const y of [.20,.47,.74])tile(p,side*1.15,y,.165,.10);
      p(box(),WOOD,side*1.42,2.45,.12,.42,.055,.055);lamp(p,side*1.52,2.13,.15,.8);
    }
    for(const x of [-.70,-.35,0,.35,.70])tile(p,x,3.25,.14,.12);
    p(gem(),GOLD,0,3.68,0,.13,.24,.13);
  });
  motif('minaret',p=>{
    // Square Moroccan tower, stepped gallery, merlons and a brass finial.
    p(box(),STONE,0,3.8,0,2.25,7.6,2.25);
    for(const y of [1.0,4.8,7.4])p(box(),PALE,0,y,0,2.43,.22,2.43);
    p(box(),TEAL,0,5.62,0,2.29,.50,2.29);
    for(const side of [-1,1]){
      for(const x of [-.48,.48]){
        p(box(),DARK,x,6.5,side*1.137,.35,1.0,.025);
        p(dome(),PALE,x,7.0,side*1.15,.24,.32,.055);
        p(box(),WARM,x,6.5,side*1.16,.12,.68,.025,0,0,0,true);
      }
      for(const z of [-.48,.48]){
        p(box(),DARK,side*1.137,6.5,z,.025,1.0,.35);
        p(box(),WARM,side*1.16,6.5,z,.025,.68,.12,0,0,0,true);
      }
    }
    p(box(),PALE,0,7.85,0,2.70,.35,2.70);
    for(const side of [-1,1])for(const q of [-1,0,1]){
      p(box(),PALE,side*1.20,8.20,q*.92,.24,.44,.40);
      p(box(),PALE,q*.92,8.20,side*1.20,.40,.44,.24);
    }
    p(box(),TEAL,0,8.55,0,1.12,1.15,1.12);p(dome(),TEAL,0,9.12,0,.78,.65,.78);
    p(cylinder(),GOLD,0,10,0,.035,.75,.035);
    for(let n=0;n<3;n++)p(sphere(),GOLD,0,9.7+n*.24,0,.15-n*.035,.15-n*.035,.15-n*.035);
    p(gem(),WARM,0,10.28,0,.08,.17,.08,0,0,0,true);
  });
  motif('dome',p=>{
    p(cylinder(),PALE,0,.28,0,1.18,.56,1.18);
    p(cylinder(),GOLD,0,.58,0,1.22,.10,1.22);p(dome(),TEAL,0,.61,0,1.23,1.16,1.23);
    for(let n=0;n<(low?6:10);n++){
      const a=n*Math.PI*2/(low?6:10);
      p(box(),PALE,Math.cos(a)*1.19,.29,Math.sin(a)*1.19,.055,.32,.08,0,-a);
    }
    p(cylinder(),GOLD,0,1.96,0,.035,.55,.035);p(sphere(),GOLD,0,2.18,0,.12,.12,.12);
  });
  function stall(p,cloth) {
    p(box(),WOOD,0,.60,0,1.80,.85,.52);p(box(),GOLD,0,1.05,.02,1.88,.08,.60);
    for(const x of [-.86,.86])p(box(),WOOD,x,1.38,0,.065,2.32,.065);
    p(box(),cloth,0,2.48,.10,2.12,.09,.92,-.12);
    for(const x of [-.80,-.40,0,.40,.80])p(box(),PALE,x,2.50,.10,.12,.035,.91,-.12);
    p(box(),cloth,0,2.35,.55,2.12,.22,.035);
    for(const x of [-.85,-.43,0,.43,.85])p(gem(),GOLD,x,2.20,.56,.07,.11,.02);
    p(box(),GOLD,0,2.68,0,2.0,.045,.045);lamp(p,0,2.16,.24,.65);
  }
  motif('spice-stall',p=>{
    stall(p,PURPLE);
    for(const [i,color] of [0xca773c,0xbe4e38,0xdcb64c,0x82923e].entries()){
      const x=-.64+i*.43;p(cylinder(),GOLD,x,1.16,.12,.19,.15,.19);
      p(cone(),color,x,1.35,.12,.18,.29,.18);
    }
    for(const x of [-.52,.52]){p(sphere(),WOOD,x,.25,.53,.23,.29,.20);p(ring(),GOLD,x,.49,.53,.15,.06,.15,Math.PI/2);}
  });
  motif('carpet-stall',p=>{
    stall(p,TEAL);
    for(const [i,color] of [PURPLE,TEAL,0xa45140].entries()){
      const x=-.55+i*.55;p(box(),color,x,1.73,-.10,.44,1.10,.055);
      p(box(),GOLD,x,2.24,-.06,.43,.045,.04);p(box(),GOLD,x,1.23,-.06,.43,.045,.04);
      tile(p,x,1.75,-.055,.16);
      p(cylinder(),color,x,1.18,.30,.13,.44,.13,0,0,Math.PI/2);
      p(cylinder(),GOLD,x+.225,1.18,.30,.075,.015,.075,0,0,Math.PI/2);
    }
  });
  motif('tea-stall',p=>{
    stall(p,0xa34f45);
    p(cylinder(),GOLD,0,1.14,.18,.40,.055,.27);
    p(sphere(),GOLD,0,1.33,.18,.17,.19,.14);p(cone(),GOLD,0,1.53,.18,.13,.12,.13);
    p(cylinder(),GOLD,.20,1.41,.18,.04,.29,.04,0,0,-.85);
    p(ring(),GOLD,-.18,1.36,.18,.12,.13,.65);
    for(const x of [-.48,.43,.66]){
      p(cylinder(),TEAL,x,1.24,.26,.06,.18,.06);
      p(cylinder(),WARM,x,1.34,.26,.055,.025,.055,0,0,0,true);
    }
    p(cylinder(),WOOD,-.64,.31,.42,.25,.43,.25);p(cylinder(),PURPLE,.64,.31,.42,.25,.43,.25);
  });
  const pennant=source('pennant',()=>{
    const s=new THREE.Shape();s.moveTo(-.28,0);s.lineTo(.28,0);s.lineTo(.25,-.38);s.lineTo(0,-.61);s.lineTo(-.25,-.38);s.closePath();
    return new THREE.ExtrudeGeometry(s,{depth:.025,bevelEnabled:false,steps:1,curveSegments:1});
  });
  motif('banner',p=>{
    // Lowest point >=5.19m. This intentionally spans above the clear roadway.
    p(box(),WOOD,0,0,0,8.5,.035,.035);
    for(let i=0;i<(low?7:11);i++){
      const x=low?(i-3)*1.05:(i-5)*.69,sag=.23*(1-(x/4.25)**2);
      p(pennant,i%3===0?TEAL:i%3===1?PURPLE:0xb16145,x,-sag,0,1,1,1,0,.10*Math.sin(i));
      p(gem(),GOLD,x,-sag-.22,.045,.08,.09,.025);
    }
    for(const x of [-3.8,3.8])lamp(p,x,-.28,0,.85);
  });
  for(const g of sources.values())g.dispose();
  return models;
}

/** Additive night-medina decoration. distance is travelled world metres.
 * No colliders, gameplay obstacles, realtime lights, textures or asset requests.
 * Ground-level bounds remain outside |x|<=3.35; banner clearance is >5m.
 */
export function createMedinaDetails(scene,{quality='auto'}={}) {
  const low=quality==='low',models=buildMotifs(low);
  const materials=[new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.16}),new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})];
  const root=new THREE.Group();root.name='runner-medina-details';scene.add(root);
  const entries=new Map(),dummy=new THREE.Object3D();let disposed=false,lastDistance=NaN;
  function add(kind,x,y,offset,angle=0,size=1) {
    if(!entries.has(kind))entries.set(kind,[]);
    entries.get(kind).push({x,y,offset,angle,size});
  }
  for(let n=0;n<14;n++)for(const side of [-1,1]){
    const offset=n*8,angle=side>0?-Math.PI/2:Math.PI/2;
    // Front-facing geometry has +Z depth. Rotating toward the road ensures the
    // market's innermost edge is 4.08-.63=3.45, outside the reserved lanes.
    if(n%4===1&&(!low||n%8===1))add('portal',side*4.04,.18,offset-2.25,angle,.85);
    if(n%2===0&&(!low||n%4===0)){
      const type=(n/2+(side>0?1:0))%3;
      add(['spice-stall','carpet-stall','tea-stall'][type],side*4.08,.12,offset+.65,angle,.88);
    }
    if(n%5===2&&(!low||side>0)){
      const height=4.5+((n*7+(side>0?2:0))%5)*.72;
      add('dome',side*6.55,height+.70,offset,0,.90);
    }
  }
  // Set above and beyond the existing roofline, never inside a running lane.
  for(let n=0;n<(low?2:4);n++)add('minaret',(n%2?1:-1)*(10.8+(n%2)*1.8),3.5,n*28+11,0,.95+(n%2)*.13);
  for(let n=0;n<(low?3:5);n++)add('banner',0,6.05,n*PERIOD/(low?3:5)+3,0,1);
  const batches=[];
  for(const [kind,placements] of entries){
    const pair=models.get(kind).map((geometry,i)=>{
      if(!geometry)return null;
      const mesh=new THREE.InstancedMesh(geometry,materials[i],placements.length);
      mesh.name='medina-'+kind+(i?'-glow':'');mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(mesh);return mesh;
    });batches.push({placements,pair});
  }
  function update(distance) {
    if(disposed||!Number.isFinite(distance))return;
    // Both signs, backwards resets and long sessions wrap consistently. Reduce
    // distance before subtraction to avoid subtracting huge coordinates per item.
    const travelled=((distance%PERIOD)+PERIOD)%PERIOD;
    if(travelled===lastDistance)return;lastDistance=travelled;
    for(const {placements,pair} of batches){
      for(let i=0;i<placements.length;i++){
        const p=placements[i],z=18-((p.offset-travelled+PERIOD*2)%PERIOD);
        dummy.position.set(p.x,p.y,z);dummy.rotation.set(0,p.angle,0);dummy.scale.setScalar(p.size);dummy.updateMatrix();
        for(const mesh of pair)mesh?.setMatrixAt(i,dummy.matrix);
      }
      for(const mesh of pair)if(mesh)mesh.instanceMatrix.needsUpdate=true;
    }
  }
  function dispose() {
    if(disposed)return;disposed=true;root.removeFromParent();
    for(const {pair} of batches)for(const mesh of pair)mesh?.dispose();
    root.clear();batches.length=0;entries.clear();
    for(const pair of models.values())for(const geometry of pair)geometry?.dispose();
    models.clear();materials.forEach(m=>m.dispose());
  }
  update(0);return {update,dispose};
}
