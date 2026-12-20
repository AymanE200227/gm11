import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createRunnerWorld as daylight} from './runner-day-world-source.js';

const sand=0xffc078,jade=0x138775,clay=0xc9563d,blue=0x15619b,gold=0xf7ae31,cream=0xffedc9;
const paint=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.84,...extra});
const palette=[jade,clay,blue,gold];

// Small palette meshes are merged once per block. Moving an entire block keeps
// the trims, rail markings and awnings synchronized with the eight metre bays.
function sculpture(){
  const pieces=[];
  function add(geo,c,x,y,z,rx=0,ry=0,rz=0){
    const g=geo.index?geo.toNonIndexed():geo;
    if(g!==geo)geo.dispose();
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
    const col=new THREE.Color(c),v=new Float32Array(g.attributes.position.count*3);
    for(let n=0;n<v.length;n+=3)col.toArray(v,n);
    g.setAttribute('color',new THREE.BufferAttribute(v,3));
    pieces.push(g);
  }
  const box=(c,x,y,z,w,h,d,rx,ry,rz)=>add(new THREE.BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
  const post=(c,x,y,z,r1,r2,h,sides=8)=>add(new THREE.CylinderGeometry(r1,r2,h,sides),c,x,y,z);
  function finish(){
    const geo=mergeGeometries(pieces);
    for(const g of pieces)g.dispose();
    return geo;
  }
  return {add,box,post,finish};
}

function buildBlock(index,low,kasbah){
  const {add,box,post,finish}=sculpture();
  for(let bay=0;bay<2;bay++){
    const z=bay*8-4;
    for(const side of [-1,1]){
      const fabric=palette[(index+bay+(side===1?2:0))%4];
      if(kasbah){
        const x=side*3.54,p=z+2.26;
        post(0x196376,x,.39,p,.25,.17,.68,10);
        post(gold,x,.68,p,.28,.26,.07);
        post(0x244c35,x,1.41,p,.044,.061,1.52);
        for(let j=0;j<(low?14:29);j++){
          const a=j*2.4,dx=Math.cos(a)*.23,dz=Math.sin(a)*.28;
          add(new THREE.IcosahedronGeometry(.16),j%3?0x477538:0xf13276,x+dx,.89+(j%6)*.16,p+dz);
          if(j%3===0)add(new THREE.OctahedronGeometry(.092),0xff86af,x+dx-side*.1,1+(j%6)*.16,p+dz);
        }
        const iron=0x613323;
        box(iron,side*3.97,3.8,p,1.35,.064,.065);
        post(iron,x,3.62,p,.025,.025,.39);
        post(0xffc459,x,3.22,p,.19,.145,.51,6);
        post(iron,x,3.56,p,.04,.25,.22,6);
        post(iron,x,2.91,p,.21,.064,.16,6);
        for(let k=0;k<6;k++)post(iron,x+.17*Math.cos(k*1.047),3.22,p+.17*Math.sin(k*1.047),.016,.016,.5,4);
        box(0x971f31,side*4.35,4.34,z-.8,.045,2.57,1.35);
        for(let n=-2;n<3;n++)box(gold,side*4.31,4.34+n*.48,z-.8,.055,.32,.32,.785);
        for(let n of [-1,1])box(gold,side*4.31,4.34,z-.8+n*.56,.055,2.53,.065);
      }
      // Red and white painted curbs, tiled dado and a projecting striped awning.
      for(let n=0;n<4;n++)box(n%2?cream:clay,side*3.43,.085,z+n*2-3,.16,.23,1.99);
      box(fabric,side*4.47,.58,z-1.35,.2,.69,4.1);
      box(cream,side*4.41,1,z-1.35,.15,.11,4.16);
      box(0x294259,side*4.51,1.67,z-1.35,.12,1.35,3.92);
      for(let n=0;n<9;n++){
        const c=n%2?cream:fabric,zz=z-3.28+n*.48;
        box(c,side*3.92,2.48,zz,1.31,.08,.48,0,0,.25*side);
        box(c,side*3.3,2.24,zz,.068,.23,.48);
        if(!low)box(n%2?cream:gold,side*4.35,.59,zz,.08,.24,.24,Math.PI/4);
      }
      const stalls=(index+bay+(side<0?1:0))%3;
      for(let n=0;n<3;n++){
        const zz=z-2.72+n*1.32;
        box(0x915030,side*4.02,.58,zz,.7,.63,1.24);
        box(0xffcb81,side*4.02,.9,zz,.81,.09,1.29);
        if(stalls===0){
          for(let k=0;k<(low?2:4);k++)add(new THREE.IcosahedronGeometry(.215),[0xff8721,0xd53749,0x93bc32][n],side*3.89,1.04,zz-.45+k*.29);
        }else if(stalls===1){
          post(0xa3492f,side*3.93,1.09,zz,.33,.24,.3);
          post([0xffaf20,0xf4501d,0xc88d3b][n],side*3.93,1.46,zz,.02,.31,.47);
        }else{
          for(let k=0;k<3;k++)box(palette[(n+k)%4],side*3.95,1.03+.16*k,zz,.62,.145,.91);
        }
      }
      if((index+bay)%2===0){
        for(const zz of [-2.02,.12]){
          box(0x246268,side*4.15,2.81,z+zz,.72,.33,1.41);
          for(let n=-2;n<=2;n++)add(new THREE.OctahedronGeometry(.18),n%2?0xf24c63:0x59ad49,side*3.93,3.03,z+zz+n*.25);
        }
      }
      if(bay===(side>0?0:1)){
        const x=side*3.72,p=z+3.48;
        post(0x924f2e,x,2.53,p,.095,.2,4.72,7);
        for(let n=0;n<(low?7:11);n++){
          const angle=n*2.4,radius=.69;
          add(new THREE.OctahedronGeometry(1).scale(.36,.14,1.27),[0x178772,0x65a53b,0x337b38][n%3],
            x+Math.sin(angle)*radius,4.85+(n%3)*.23,p+Math.cos(angle)*radius,n%2?.36:-.26,angle);
        }
      }
    }
    // Inlaid lane markers are below the official pickup and collision planes.
    for(const side of [-1,1])for(let n=0;n<4;n++)box(0xffdfad,side*1.125,.004,z+n*2-3,.063,.01,1.02);
  }
  if(index%2===0){
    for(let i=-6;i<=6;i++){
      const x=i*.64,y=11.55+.023*i*i;
      box(0x67442d,x,y,0,.69,.038,.035,0,0,.07*i);
      add(new THREE.ConeGeometry(.27,.47,3),palette[(i+6+index)%4],x,y-.22,0,Math.PI,0,0);
    }
  }
  // Keep clear of both rooftop jumps with boots and the flying runner.
  if(index===1){
    for(const s of [-1,1]){
      box(sand,s*3.94,6,0,.86,12,1.08);
      for(const h of [1.2,5.7,9.4,11.8])box(jade,s*3.94,h,0,1.04,.3,1.28);
      post(gold,s*3.94,12.9,0,0,.7,1.8,4);
    }
    box(clay,0,11.98,0,8,.54,.95);
    box(jade,0,12.35,0,8.4,.24,1.05);
    for(let i=-6;i<=6;i++)box(i%2?cream:gold,i*.54,11.99,.49,.27,.27,.05,0,0,Math.PI/4);
  }
  return finish();
}

function skyline(scene,kasbah){
  const {add,box,post,finish}=sculpture();
  for(let n=-11;n<=11;n++){
    const y=3+Math.cos(n*2.4)*3;
    add(new THREE.DodecahedronGeometry(1).scale(13,7+y,8),n%2?0xef996c:0xe8886e,n*8,0,-106);
  }
  if(kasbah){
    const x=4,z=-88;
    box(0xd29765,x,17,z,10,34,10);
    box(0xb07a50,x,33.5,z,10.45,.78,10.45);
    for(let i=-4;i<=4;i++){
      box(0xf4c58b,x+i*1.08,34.45,z+4.77,.71,1,.65);
      for(let j=0;j<7;j++)box(0x98623f,x+i,24+j*1.14,z+5.04,.72,.72,.11,0,0,.785);
    }
    for(const i of [-1,0,1]){
      box(0x603f32,x+i*2.55,17,z+5.1,1.38,5,.1);
      add(new THREE.TorusGeometry(.75,.19,4,10,Math.PI),0xf6c087,x+i*2.55,19.5,z+5.26);
    }
    for(const i of [-1,1])box(0xf2bf83,x+i*4.67,16.5,z+5.16,.44,33,.4);
  }else{
  // A stepped sandstone minaret and four bands of green glazed tiles.
  const x=-1.7,z=-94;
  box(0xe9a065,x,12,z,6,24,6);
  for(let j=0;j<3;j++){
    box(0xffcf91,x,13+4*j,z+3.03,5.8,.3,.15);
    for(let i=-1;i<=1;i++){
      box(0x97492f,x+i*1.6,15+j*4,z+3.08,.87,1.8,.12);
      post(0x97492f,x+i*1.6,16+j*4,z+3.09,.03,.58,.7,4);
    }
  }
  for(const h of [23.7,24.3,25,28.2])box(h===24.3?cream:jade,x,h,z,h>26?3.8:6.6,.41,h>26?3.8:6.6);
  box(sand,x,26.6,z,3.3,3,3.3);
  post(jade,x,29.4,z,0,3.1,2.4,4);
  post(gold,x,31,z,.09,.09,3);
  for(let i=0;i<3;i++)add(new THREE.OctahedronGeometry(.53-i*.12),gold,x,30.7+i*.8,z);
  }
  const backdrop=new THREE.Mesh(finish(),new THREE.MeshBasicMaterial({vertexColors:true,fog:false}));
  scene.add(backdrop);
  const sky=new THREE.Mesh(new THREE.SphereGeometry(145,32,18),new THREE.ShaderMaterial({
    side:THREE.BackSide,depthWrite:false,
    vertexShader:'varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:`varying vec3 d;
    void main(){
      vec3 dir=normalize(d);
      vec3 c=mix(vec3(1.,.72,.43),vec3(.14,.68,.94),smoothstep(.025,.44,dir.y));
      c=mix(c,vec3(.022,.22,.66),smoothstep(.4,1.,dir.y));
      float sun=distance(dir,normalize(vec3(.15,.36,-1.)));
      c+=vec3(1.,.63,.24)*.48*exp(-sun*9.);
      c=mix(c,vec3(1.,.965,.77),1.-smoothstep(.062,.065,sun));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  }));
  scene.add(sky);
}

function tint(hex){
  const data=new Uint8Array([hex>>16,(hex>>8)&255,hex&255,255]);
  const texture=new THREE.DataTexture(data,1,1);
  texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;
  return texture;
}
export async function createDawn(scene,materials,quality,kasbah=false){
  const low=quality==='low';
  const base=await daylight(scene,{...materials,stone:paint(0xbd8969),ivory:paint(cream),dark:paint(0x6f4935)},{quality});
  scene.fog=new THREE.Fog(0xffd9a0,28,103);
  for(const lamp of scene.children){
    if(lamp.isHemisphereLight){lamp.color.set(0xfff7dc);lamp.groundColor.set(0xffc2ad);lamp.intensity=1.9}
    if(lamp.isDirectionalLight){lamp.color.set(lamp.position.z>0?0xd3eaff:0xffe0ad);lamp.intensity=lamp.position.z>0?1.12:2.45}
    if(lamp.isPointLight)lamp.visible=false;
  }
  skyline(scene,kasbah);
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84,flatShading:true});
  const versions=Array.from({length:4},(_,i)=>buildBlock(i,low,kasbah));
  const sections=Array.from({length:8},(_,i)=>{
    const block=new THREE.Mesh(versions[i%4],material);
    scene.add(block);
    return block;
  });
  const street=new THREE.Mesh(new THREE.PlaneGeometry(6.84,146),paint(0xcda585));
  street.rotation.x=-Math.PI/2;street.position.set(0,-.015,-55);scene.add(street);
  const update=distance=>{
    for(const [i,block] of sections.entries()){
      block.position.z=14-((i*16-distance%128+256)%128);
      block.visible=block.position.z>(low?-60:-92);
    }
  };
  update(0);
  const maps={wood:tint(0xffead0),vehiclePaint:tint(0xf13936),vehicleGlass:tint(0x477591),vehicleGrille:tint(0x6d858c),vehicleTyre:tint(0x333333)};
  return {...base,propsMaterials:maps,details:{update,dispose(){for(const texture of Object.values(maps))texture.dispose()}}};
}

export function dawnMenu(){
  document.body.classList.add('dawn');
  document.title='شروق الرباط · لمة';
  for(const t of document.querySelectorAll('#overlay h1,#loading h2'))t.textContent='شروق الرباط';
  for(const t of document.querySelectorAll('.eyebrow,#loading small'))t.textContent='LAMA  ✦  RABAT';
  const css=document.createElement('style');
  css.textContent=`
    .dawn #loading{background:linear-gradient(150deg,#096e75,#062c3e 60%,#583659)}
    .dawn #loading img{display:none}
    .dawn .hud{background:linear-gradient(135deg,#063637f7,#071e31ef);box-shadow:0 4px 14px #06213138;border-radius:18px}
    .dawn #objective{background:#082932db;padding:4px 12px;border-radius:16px;color:#fff5cf}
    .dawn .controls button,.dawn #audio-toggle{background:#042f35e6;color:#ffe8a7;border-color:#ffdc83;border-radius:18px}
    .dawn #overlay .eyebrow{font-weight:800;letter-spacing:.24em;color:#ffda83}
    .dawn #overlay h1{font-weight:900;color:#fff4d0;text-shadow:0 3px 0 #7d4411,0 4px 15px #031a32}
    .dawn #start{background:linear-gradient(#ffdf85,#ffaa35);color:#412012;border-radius:30px;min-width:152px;box-shadow:0 4px 0 #86401d,0 7px 18px #04213355}
    .dawn #challenge-strip{background:#05292ee0;border-radius:16px;color:#ffe9b0}
    .dawn #overlay{overflow-y:auto}
  `;
  document.head.append(css);
}
