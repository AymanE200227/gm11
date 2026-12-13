import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = (x,y,z) => new THREE.Vector3(x,y,z);
const PI = Math.PI;
const TAU = PI*2;

// Geometry is authored in the bind pose in Subway units. Every mesh uses
// the same deformation skeleton and the game remains the movement authority.
export function createMedinaHero({guard=false,backpack=null}={}) {
  const root = new THREE.Group();
  root.name = 'Medina courier';
  const bones=[], parts=new Map();
  const paint = (color,roughness=.78,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
  const materials={
    skin:paint(0xd8a17a,.72), ear:paint(0xb96f55), lip:paint(0x85423b),
    ivory:paint(0xf0e4cf), teal:paint(0x08796f,.57), silk:paint(0x128f84,.51),
    gold:paint(0xf1bb51,.26,.72), leather:paint(0x243f39,.64), sole:paint(0x3b2a23),
    silver:paint(0xd5dce5,.49), white:paint(0xf3f5fa,.48), ash:paint(0xb4becb,.56),
    eye:paint(0x243734,.34),
    sclera:paint(0xf1eee0,.48),iris:paint(0x268f72,.32),pupil:paint(0x14251f,.36),
    glint:new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.18,roughness:.25}),
  };
  if(guard){
    for(const [name,color] of Object.entries({teal:0x254570,silk:0x345883,ivory:0x7f8da6,silver:0x262027,white:0x43323b,ash:0x181a20}))materials[name].color.setHex(color);
  }
  for(const [name,material] of Object.entries(materials))material.name='courier-'+name;
  function joint(name,parent,x,y,z) {
    const node=new THREE.Bone();
    node.name=name;
    node.position.set(x,y,z);
    node.userData.skinIndex=bones.length;
    (parent??root).add(node);
    bones.push(node);
    return node;
  }
  const pelvis=joint('Pelvis',null,0,6.2,0);
  const spine=joint('Spine',pelvis,0,.82,0);
  const chest=joint('Chest',spine,0,1.12,.01);
  if(backpack){
    const bag=backpack.clone(true);
    const bounds=new THREE.Box3().setFromObject(bag), size=bounds.getSize(V());
    const pivot=new THREE.Group();
    pivot.scale.setScalar(2.36/size.y);
    pivot.rotation.y=Math.PI;
    pivot.position.set(0,-.72,-.94);
    bag.position.sub(bounds.getCenter(V()));
    pivot.add(bag);
    chest.add(pivot);
  }
  const head=joint('Head',chest,0,1.38,.04);
  const tail=joint('Ponytail',head,0,.95,-.52);
  const tailTip=joint('PonytailTip',tail,.48,.14,-1.22);
  const sash=joint('Sash',pelvis,0,.38,-.78);
  const sashTip=joint('SashTip',sash,.04,-1.1,-.72);
  const limbs=[-1,1].map(sign=>{
    const hip=joint('Hip'+sign,pelvis,sign*.73,-.29,0);
    const knee=joint('Knee'+sign,hip,0,-2.52,0);
    const ankle=joint('Ankle'+sign,knee,0,-2.65,0);
    const shoulder=joint('Shoulder'+sign,chest,sign*1.31,.58,0);
    const elbow=joint('Elbow'+sign,shoulder,sign*.18,-1.47,0);
    const wrist=joint('Wrist'+sign,elbow,sign*.12,-1.38,0);
    return {sign,hip,knee,ankle,shoulder,elbow,wrist};
  });
  root.updateMatrixWorld(true);
  const rest=new Map(bones.map(bone=>[bone,bone.getWorldPosition(V())]));
  function at(bone,x=0,y=0,z=0){return rest.get(bone).clone().add(V(x,y,z));}
  function store(name,geo,skin) {
    if(['silver','white','ash'].includes(name)&&!geo.attributes.color){
      geo.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count*3).fill(1),3));
      materials[name].vertexColors=true;
    }
    const lift={gold:.025,ash:.018,white:.045}[name]||0;
    if(lift){
      const {position,normal}=geo.attributes;
      for(let i=0;i<position.count;i++)position.setXYZ(i,
        position.getX(i)+normal.getX(i)*lift,
        position.getY(i)+normal.getY(i)*lift,
        position.getZ(i)+normal.getZ(i)*lift);
    }
    const index=[],weights=[];
    for(let i=0;i<geo.attributes.position.count;i++){
      const [first,second,mix]=Array.isArray(skin)?skin[i]:[skin,skin,0];
      index.push(first.userData.skinIndex,second.userData.skinIndex,0,0);
      weights.push(1-mix,mix,0,0);
    }
    geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(index,4));
    geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
    if(!parts.has(name))parts.set(name,[]);
    parts.get(name).push(geo);
  }
  function ellipsoid(name,bone,x,y,z,rx,ry,rz,pitch=0,secondary=bone,mix=0) {
    const small=Math.max(rx,ry,rz)<.24;
    const geometry=new THREE.SphereGeometry(1,small?10:16,small?7:10);
    geometry.scale(rx,ry,rz);
    geometry.rotateX(pitch);
    geometry.translate(...at(bone,x,y,z));
    store(name,geometry,mix?Array.from({length:geometry.attributes.position.count},()=>[bone,secondary,mix]):bone);
  }
  // Elliptical cross sections with smooth shared normals and normalized
  // weights across knees, hips, elbows and fabric transition rings.
  function sweep(name,rings,sides=14) {
    const path=new THREE.CatmullRomCurve3(rings.map(ring=>ring[0]));
    const smooth=[];
    const cubic=(a,b,c,d,t)=>.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
    for(let i=0;i<rings.length-1;i++){
      smooth.push(rings[i]);
      const a=rings[Math.max(0,i-1)],b=rings[i],c=rings[i+1],d=rings[Math.min(rings.length-1,i+2)];
      const weights=new Map();
      for(const ring of [b,c]){
        const first=ring[3],second=ring[4]??first,mix=ring[5]??0;
        weights.set(first,(weights.get(first)||0)+(1-mix)*.5);
        weights.set(second,(weights.get(second)||0)+mix*.5);
      }
      const ranked=[...weights].sort((a,b)=>b[1]-a[1]);
      const first=ranked[0],second=ranked[1]??[first[0],0];
      smooth.push([
        path.getPoint((i+.5)/(rings.length-1)),
        Math.max(.008,cubic(a[1],b[1],c[1],d[1],.5)),
        Math.max(.008,cubic(a[2],b[2],c[2],d[2],.5)),
        first[0],second[0],second[1]/(first[1]+second[1]),
      ]);
    }
    smooth.push(rings.at(-1));
    rings=smooth;
    const positions=[],uv=[],indices=[],weights=[];
    for(let i=0;i<rings.length;i++){
      const [center,width,depth,bone,second=bone,mix=0]=rings[i];
      const tangent=rings[Math.min(i+1,rings.length-1)][0].clone().sub(rings[Math.max(0,i-1)][0]).normalize();
      const axis=Math.abs(tangent.x)>.9?V(0,0,1):V(1,0,0);
      const normal=axis.addScaledVector(tangent,-axis.dot(tangent)).normalize();
      const binormal=normal.clone().cross(tangent);
      for(let j=0;j<=sides;j++){
        const angle=TAU*j/sides;
        const fold=['ivory','teal','silk'].includes(name)?1+(.05+.025*Math.cos(i*.8))*Math.sin(angle*7+Math.sin(i*.35)*.7):1;
        const p=center.clone().addScaledVector(normal,width*Math.cos(angle)*fold).addScaledVector(binormal,depth*Math.sin(angle)*fold);
        positions.push(...p);
        uv.push(j/sides,i/(rings.length-1));
        weights.push([bone,second,mix]);
      }
      if(i===0)continue;
      for(let j=0;j<sides;j++){
        const a=(i-1)*(sides+1)+j,c=i*(sides+1)+j;
        indices.push(a,c,a+1,a+1,c,c+1);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const normals=geo.attributes.normal;
    for(let i=0;i<rings.length;i++){
      const a=i*(sides+1), b=a+sides;
      const n=V().fromBufferAttribute(normals,a).add(V().fromBufferAttribute(normals,b)).normalize();
      normals.setXYZ(a,...n);normals.setXYZ(b,...n);
    }
    store(name,geo,weights);
  }
  const section=(bone,x,y,z,rx,rz,secondary=bone,mix=0)=>[at(bone,x,y,z),rx,rz,bone,secondary,mix];
  sweep('skin',[
    section(pelvis,0,.19,0,1.12,.64),section(pelvis,0,.47,0,1.03,.59,spine,.34),
    section(spine,0,.13,0,.95,.55),section(spine,0,.53,0,1.03,.58,chest,.26),
    section(chest,0,.34,.07,1.23,.59),section(chest,0,.69,.01,1.08,.46),
    section(chest,0,.96,.04,.58,.35),section(chest,0,1.15,.04,.32,.29),
    section(head,0,.13,.04,.32,.3),
  ]);
  sweep('teal',[
    section(spine,0,.37,0,1.02,.6,chest,.21),section(spine,0,.47,0,1.08,.65,chest,.29),
    section(chest,0,.25,.07,1.34,.7),section(chest,0,.61,.055,1.34,.62),
    section(chest,0,.88,.015,.96,.5),section(chest,0,1.03,.03,.55,.36),
  ]);
  sweep('gold',[
    section(spine,0,.34,0,1.02,.6,chest,.21),section(spine,0,.43,0,1.05,.625,chest,.25),
  ]);
  sweep('gold',[section(chest,0,.98,.03,.63,.392),section(chest,0,1.06,.035,.52,.36)]);
  sweep('gold',[
    section(chest,-.91,.79,-.35,.06,.06),section(chest,-.66,.63,-.47,.052,.055),
    section(chest,-.31,.48,-.60,.047,.044),section(chest,0,.37,-.67,.047,.044),
    section(chest,.31,.48,-.60,.047,.044),section(chest,.66,.63,-.47,.052,.055),
    section(chest,.91,.79,-.35,.06,.06),
  ],6);
  ellipsoid('gold',chest,0,.33,-.664,.127,.18,.043);
  sweep('ivory',[
    section(pelvis,0,-.68,0,1.13,.66),section(pelvis,0,-.3,0,1.42,.77),
    section(pelvis,0,.13,0,1.32,.72),section(pelvis,0,.36,0,1.17,.68),
  ]);
  sweep('teal',[section(pelvis,0,.15,0,1.3,.74),section(pelvis,0,.48,0,1.1,.665,spine,.19)]);
  for(const y of [.15,.46])sweep('gold',[section(pelvis,0,y,0,y<.2?1.31:1.14,.75-y*.14),
    section(pelvis,0,y+.065,0,y<.2?1.29:1.11,.75-y*.14)]);
  ellipsoid('gold',pelvis,0,.29,-.747,.38,.21,.08);
  ellipsoid('leather',pelvis,0,.29,-.82,.22,.12,.04);
  for(const {sign,hip,knee,ankle,shoulder,elbow,wrist} of limbs){
    sweep('ivory',[
      section(hip,0,.25,0,.67,.69,pelvis,.61),section(hip,sign*.14,-.46,0,.85,.77),
      section(hip,sign*.13,-1.22,0,.87,.78),section(knee,0,.44,0,.72,.68,hip,.65),
      section(knee,0,.04,-.02,.65,.61,hip,.35),section(knee,0,-.55,-.03,.74,.65),
      section(knee,0,-1.05,-.05,.73,.67),section(knee,0,-1.35,0,.61,.58),
      section(ankle,0,1.24,.02,.50,.49,knee,.48),
    ]);
    sweep('leather',[section(ankle,0,-.12,.02,.36,.36),section(ankle,0,.15,.02,.38,.38),
      section(ankle,0,.65,.02,.40,.39,knee,.25),section(ankle,0,1.27,.02,.42,.41,knee,.48)]);
    sweep('teal',[section(ankle,0,.19,.02,.48,.47),section(ankle,0,.72,.02,.51,.5,knee,.26),
      section(ankle,0,1.27,.02,.545,.534,knee,.48)]);
    for(const y of [.17,1.20])sweep('gold',[section(ankle,0,y,.02,y<1?.49:.55,y<1?.48:.54,knee,y*.37),
      section(ankle,0,y+.085,.02,y<1?.49:.55,y<1?.48:.54,knee,y*.37)]);
    for(let bead=0;bead<12;bead++){
      const angle=bead*TAU/12;
      ellipsoid('gold',ankle,Math.cos(angle)*.45,1.1+Math.sin(angle*3)*.045,.02+Math.sin(angle)*.443,.035,.055,.035,0,knee,.40);
    }
    sweep('gold',[
      section(ankle,-.13,.35,-.445,.025,.023),section(ankle,-.28,.61,-.397,.026,.023,knee,.18),
      section(ankle,0,.97,-.52,.034,.024,knee,.35),section(ankle,.28,.61,-.397,.026,.023,knee,.18),
      section(ankle,.13,.35,-.445,.025,.023),
    ],6);
    ellipsoid('teal',ankle,0,-.18,.32,.43,.37,.78);
    ellipsoid('sole',ankle,0,-.42,.34,.455,.128,.81);
    for(const z of [-.14,.1,.36,.58,.78])ellipsoid('leather',ankle,0,-.51,z,.33,.039,.065);
    sweep('skin',[
      section(shoulder,-sign*.27,.27,0,.31,.35,chest,.4),section(shoulder,0,.12,0,.43,.43),
      section(shoulder,sign*.05,-.47,0,.44,.43),section(elbow,0,.35,0,.35,.35,shoulder,.62),
      section(elbow,0,0,0,.31,.32,shoulder,.28),section(elbow,0,-.44,.02,.33,.34),
      section(wrist,0,.1,.01,.236,.25),
    ]);
    sweep('gold',[section(shoulder,sign*.055,-.37,0,.453,.45),section(shoulder,sign*.068,-.55,0,.448,.437)]);
    sweep('leather',[section(elbow,0,-.4,.02,.35,.353),section(elbow,0,-.56,.02,.348,.356),
      section(wrist,0,.02,.01,.25,.26)]);
    sweep('gold',[section(wrist,0,.065,.01,.262,.269),section(wrist,0,.16,.01,.271,.279)]);
    ellipsoid('skin',wrist,0,-.23,.055,.24,.36,.22,-.26);
    ellipsoid('leather',wrist,0,-.27,.019,.245,.23,.22,-.24);
    ellipsoid('skin',wrist,-sign*.19,-.15,.14,.11,.22,.12,-.3);
    for(let finger=0;finger<4;finger++){
      const x=(finger-1.5)*.107;
      ellipsoid('skin',wrist,x,-.49-Math.sin((finger+.4)*.7)*.045,.14,.062,.145,.075,-.54);
    }
  }
  sweep('skin',[
    section(head,0,.01,.24,.24,.26),section(head,0,.15,.13,.47,.44),
    section(head,0,.48,.1,.65,.57),section(head,0,.81,.07,.72,.57),
    section(head,0,1.06,.02,.68,.55),section(head,0,1.26,-.02,.51,.42),
    section(head,0,1.39,-.03,.04,.06),
  ],20);
  ellipsoid('skin',head,0,.56,.65,.10,.16,.15,-.11);
  ellipsoid('lip',head,0,.315,.589,.225,.038,.023);
  for(const sign of [-1,1]){
    ellipsoid('skin',head,sign*.35,.43,.49,.20,.13,.035);
    ellipsoid('sclera',head,sign*.3,.73,.618,.18,.075,.020);
    ellipsoid('iris',head,sign*.29,.73,.637,.071,.066,.010);
    ellipsoid('pupil',head,sign*.29,.73,.647,.031,.048,.006);
    ellipsoid('glint',head,sign*.29-.021,.753,.655,.014,.016,.005);
    sweep('eye',[
      section(head,sign*.13,.76,.598,.016,.014),
      section(head,sign*.25,.824,.610,.021,.016),
      section(head,sign*.40,.808,.592,.020,.015),
      section(head,sign*.53,.837,.559,.004,.004),
    ],6);
    sweep('eye',[
      section(head,sign*.15,.94,.564,.018,.014),
      section(head,sign*.31,.982,.558,.034,.021),
      section(head,sign*.49,.94,.496,.004,.004),
    ],6);
    sweep('skin',[
      section(head,sign*.59,.58,-.01,.2,.26),
      section(head,sign*.84,.74,-.09,.19,.18),
      section(head,sign*1.16,1.01,-.19,.009,.012),
    ],10);
    ellipsoid('ear',head,sign*.81,.75,.049,.168,.089,.035);
    ellipsoid('gold',head,sign*.75,.51,-.01,.12,.15,.09);
  }
  const scalp=new THREE.SphereGeometry(1,80,26),scalpColor=[];
  const scalpPosition=scalp.attributes.position;
  for(let i=0;i<scalpPosition.count;i++){
    const p=V().fromBufferAttribute(scalpPosition,i);
    const latitude=Math.acos(THREE.MathUtils.clamp(p.y,-1,1));
    const longitude=Math.atan2(p.z,p.x);
    const strand=Math.cos(longitude*38+latitude*3+Math.sin(latitude*2));
    const ridge=1+.025*strand*Math.sin(latitude);
    p.multiply(V(.745,.64,.60)).multiplyScalar(ridge).add(at(head,0,1.055,-.18));
    scalpPosition.setXYZ(i,...p);
    const tone=.84+.16*(strand+1)*.5;
    scalpColor.push(tone,tone,tone);
  }
  scalp.setAttribute('color',new THREE.Float32BufferAttribute(scalpColor,3));
  scalp.computeVertexNormals();
  store('silver',scalp,head);
  for(const sign of [-1,1])for(let i=0;i<3;i++){
    sweep(i===1?'white':'silver',[
      section(head,sign*(.12+i*.14),1.59-i*.06,.02,.14,.12),
      section(head,sign*(.31+i*.11),1.31-i*.09,.40-i*.02,.21,.16),
      section(head,sign*(.49+i*.09),.64+i*.04,.32-i*.04,.09,.105),
      section(head,sign*(.46+i*.1),.44+i*.06,.20-i*.05,.013,.015),
    ],9);
  }
  ellipsoid('gold',tail,0,0,.015,.38,.32,.24);
  for(let i=0;i<7;i++){
    const off=(i-3)*.13;
    const depth=Math.sin(i*2.39)*.065;
    sweep(i%3===0?'ash':i%2?'silver':'white',[
      section(tail,off*.52,.01,-.06+depth,.16,.16),
      section(tail,.2+off,.18,-.41+depth,.17,.19),
      section(tail,.47+off*1.55,.16,-.96+depth,.17,.16,tailTip,.38),
      section(tailTip,.33+off*1.68,-.04,-.37+depth,.14,.13),
      section(tailTip,.71+off*1.8,-.43,-.98+depth,.10,.085),
      section(tailTip,1.02+off*1.85,-.75-i*.045,-1.44+depth,.01,.012),
    ],9);
  }
  for(let strand=0;strand<22;strand++){
    const off=(strand-10.5)*.044, ripple=Math.sin(strand*2.1)*.075;
    sweep(strand%4===0?'ash':strand%2?'silver':'white',[
      section(tail,off*.4,.08,-.07,.035,.033),
      section(tail,.24+off,.29+ripple,-.43,.045,.038),
      section(tail,.5+off*1.6,.25+ripple,-.98,.042,.035,tailTip,.45),
      section(tailTip,.45+off*1.6,.02,-.52,.031,.026),
      section(tailTip,.94+off*1.9,-.34+ripple,-1.12,.021,.018),
      section(tailTip,1.21+off*2.1,-.85-Math.abs(off)*.3,-1.65,.004,.004),
    ],6);
  }
  for(const sign of [-1,1]){
    const filigree=[];
    for(let i=0;i<18;i++){
      const t=i/17,angle=t*Math.PI*2.5;
      const radius=.25*(1-t)+.035;
      const x=sign*(.53+Math.cos(angle)*radius),y=.39+Math.sin(angle)*radius;
      const z=.06-.71*Math.sqrt(Math.max(0,1-(x/1.35)**2));
      filigree.push(section(chest,x,y,z,.017,.017));
    }
    sweep('gold',filigree,6);
  }
  // A single tailored back panel, with an embroidered hem, matches the
  // supplied turnaround. Both existing fabric joints still deform the cloth.
  sweep('silk',[
    section(sash,0,0,-.035,.77,.052),
    section(sash,0,-.68,-.12,.84,.063,sashTip,.27),
    section(sashTip,0,-1.22,.30,.87,.066),
    section(sashTip,0,-2.12,.23,.65,.055),
    section(sashTip,0,-2.67,.29,.045,.029),
  ],18);
  for(const sign of [-1,1])sweep('gold',[
    section(sash,sign*.75,-.06,-.063,.029,.026),
    section(sash,sign*.82,-.69,-.15,.028,.026,sashTip,.27),
    section(sashTip,sign*.85,-1.23,.27,.027,.025),
    section(sashTip,sign*.62,-2.13,.20,.027,.025),
    section(sashTip,sign*.065,-2.61,.255,.020,.020),
  ],6);
  sweep('gold',[
    section(sashTip,-.30,-1.73,.205,.024,.019),
    section(sashTip,0,-1.46,.203,.025,.020),
    section(sashTip,.30,-1.73,.205,.024,.019),
    section(sashTip,0,-2.02,.205,.020,.018),
  ],6);
  const skeleton=new THREE.Skeleton(bones);
  const meshes=[];
  // Keep material response distinct while batching the seventeen color parts
  // into six skinned draws on the same skeleton. Linear vertex colors retain
  // the palette and the scalp relief shading without extra texture atlases.
  const drawMaterials={
    skin:paint(0xffffff,.69),leather:paint(0xffffff,.67),
    fabric:paint(0xffffff,1),gold:paint(0xffffff,.26,.72),
    hair:paint(0xffffff,.49),eyes:paint(0xffffff,.35),
  };
  const categories={skin:'skin',ear:'skin',lip:'skin',leather:'leather',sole:'leather',
    ivory:'fabric',teal:'fabric',silk:'fabric',gold:'gold',silver:'hair',white:'hair',ash:'hair',
    eye:'eyes',sclera:'eyes',iris:'eyes',pupil:'eyes',glint:'eyes'};
  const draws=new Map();
  for(const [name,geometries] of parts){
    const category=categories[name];
    for(const geometry of geometries){
      if(!geometry.attributes.color)geometry.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count*3).fill(1),3));
      const color=geometry.attributes.color,tint=materials[name].color;
      for(let i=0;i<color.count;i++)color.setXYZ(i,color.getX(i)*tint.r,color.getY(i)*tint.g,color.getZ(i)*tint.b);
    }
    if(!draws.has(category))draws.set(category,[]);
    draws.get(category).push(...geometries);
  }
  for(const [category,geometries] of draws){
    const material=drawMaterials[category];
    material.name='courier-'+category;material.vertexColors=true;
    const mesh=new THREE.SkinnedMesh(mergeGeometries(geometries),material);
    for(const geo of geometries)geo.dispose();
    mesh.frustumCulled=false;
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    root.add(mesh);
    mesh.bind(skeleton);
    meshes.push(mesh);
  }

  let cycle=0, time=0, pose='idle', wasGrounded=true, landed=0, hurt=0, fall=0;
  function legIK(limb,y,z,delta) {
    limb.footY=THREE.MathUtils.damp(limb.footY??y,y,30,delta);
    limb.footZ=THREE.MathUtils.damp(limb.footZ??z,z,30,delta);
    const down=pelvis.position.y-.29-limb.footY;
    const upper=2.52,lower=2.65;
    const length=Math.min(upper+lower-.015,Math.hypot(down,limb.footZ));
    const knee=Math.acos(THREE.MathUtils.clamp((length*length-upper*upper-lower*lower)/(2*upper*lower),-1,1));
    const hip=Math.atan2(-limb.footZ,down)-Math.atan2(lower*Math.sin(knee),upper+lower*Math.cos(knee));
    limb.hip.rotation.x=hip;
    limb.knee.rotation.x=knee;
    limb.ankle.rotation.x=-hip-knee;
  }
  function update(dt,s) {
    if(!dt&&s.paused)return;
    const delta=Math.min(.066,dt);
    time+=delta;
    if(!wasGrounded&&s.grounded)landed=.16;
    wasGrounded=s.grounded;
    landed=Math.max(0,landed-delta);
    hurt=s.stumble? .35:Math.max(0,hurt-delta);
    fall=s.crashed?Math.min(1,fall+delta*2.7):0;
    pose=s.crashed?'fall':s.idle?'idle':s.roll?'slide':s.flight?'flight':s.board?'board':!s.grounded?(s.vy>0?'jump':'hang'):landed?'land':hurt?'stumble':'run';
    if(pose==='run'||pose==='land'||pose==='stumble')cycle=(cycle+delta*Math.min(2.45,1.65+s.speed*.003))%1;
    const stride=Math.sin(cycle*TAU);
    const low=pose==='slide';
    const airborne=pose==='jump'||pose==='hang'||pose==='flight';
    const standing=pose==='idle'||pose==='board';
    const baseY=low?.8:s.crashed?5.4-fall*3.6:standing?5.6:airborne?5.75:5.37+Math.cos(cycle*TAU*2)*.19-landed;
    pelvis.position.y=THREE.MathUtils.damp(pelvis.position.y,baseY,24,delta);
    pelvis.rotation.z=THREE.MathUtils.damp(pelvis.rotation.z,(s.lean||0)*.07+fall*.28,13,delta);
    spine.rotation.x=THREE.MathUtils.damp(spine.rotation.x,low?1.25:s.crashed?1.47*fall:airborne?.17:.32,24,delta);
    chest.rotation.y=THREE.MathUtils.damp(chest.rotation.y,standing?0:stride*.18+hurt,18,delta);
    head.rotation.x=low?0:-spine.rotation.x*.38;
    for(const limb of limbs){
      const t=(cycle+(limb.sign<0?.5:0))%1;
      let footY=.67,footZ=0;
      if(low){footY=.57;footZ=limb.sign<0?2.4:1.75;}
      else if(s.crashed){footY=.63;footZ=-fall*(limb.sign<0?2.55:1.52);}
      else if(airborne){footY=limb.sign<0?2.15:2.68;footZ=limb.sign<0?-1.5:1.8;}
      else if(standing){footZ=s.board?limb.sign*.92:0;}
      else if(t<.45){footZ=THREE.MathUtils.lerp(2.14,-2.18,t/.45);}
      else{
        const swing=(t-.45)/.55;
        footZ=THREE.MathUtils.lerp(-2.18,2.14,THREE.MathUtils.smoothstep(swing,0,1));
        footY+=Math.sin(PI*swing)*2.52;
      }
      legIK(limb,footY,footZ,delta);
      const swing=standing?.11:Math.cos(t*TAU)*.72;
      const upper=low?-1.42:airborne?-.77+limb.sign*.25:swing+fall*.74;
      limb.shoulder.rotation.x=THREE.MathUtils.damp(limb.shoulder.rotation.x,upper,23,delta);
      limb.shoulder.rotation.z=limb.sign*(.17+(airborne?.19:0)+hurt*.7);
      limb.elbow.rotation.x=THREE.MathUtils.damp(limb.elbow.rotation.x,standing?-.32:low?-1.15:-1.14-Math.abs(swing)*.32,26,delta);
      limb.wrist.rotation.x=.13;
    }
    tail.position.y=THREE.MathUtils.damp(tail.position.y,low?.15:.95,30,delta);
    tail.position.z=THREE.MathUtils.damp(tail.position.z,low?-.25:-.52,30,delta);
    tail.rotation.x=low?-spine.rotation.x:standing?-.85+Math.sin(time*2)*.035:Math.sin(time*12)*.15+Math.sin(cycle*TAU)*.2-.12;
    tail.rotation.y=Math.cos(time*10)*.22+(s.lean||0)*.3;
    tailTip.rotation.x=Math.sin(time*12-.85)*.28;
    tailTip.rotation.y=Math.cos(time*10-.8)*.25;
    sash.rotation.x=low?1.35:standing?.03:.12+Math.sin(time*12-.5)*.10;
    sash.rotation.z=Math.sin(time*9)*.1;
    sashTip.rotation.x=low?.12:standing?.03:Math.sin(time*12-1.36)*.12;
    sashTip.rotation.y=Math.cos(time*10-.9)*.19;
  }
  function reset() {
    cycle=time=landed=hurt=fall=0;
    wasGrounded=true;
    pose='idle';
    pelvis.position.y=5.6;
    for(const bone of bones)bone.rotation.set(0,0,0);
    for(const limb of limbs){limb.footY=.67;limb.footZ=0;}
    tail.position.set(0,.95,-.52);
    update(.066,{idle:true,grounded:true});
  }
  reset();
  return {
    root,update,reset,
    setFabricMaps({normal,roughness}){
      const material=drawMaterials.fabric;
      material.normalMap=normal??null;material.normalScale.set(.32,.32);
      material.roughnessMap=roughness??null;material.needsUpdate=true;
    },
    diagnostics:()=>({character:'medina-courier',pose,bones:bones.length,meshes:meshes.length,backpack:!!backpack,
      hair:tailTip.rotation.x,cloth:sashTip.rotation.x,
      triangles:meshes.reduce((sum,mesh)=>sum+mesh.geometry.index.count/3,0)}),
    dispose(){
      skeleton.dispose();
      for(const mesh of meshes)mesh.geometry.dispose();
      for(const material of Object.values(materials))material.dispose();
      for(const material of Object.values(drawMaterials))material.dispose();
    },
  };
}
