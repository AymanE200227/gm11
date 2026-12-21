import * as T from 'three';

export function coil(tether,tip){
 const brass=new T.MeshStandardMaterial({color:0xf6bd58,metalness:.48,roughness:.32,emissive:0x46230c});
 const points=[];
 for(let i=0;i<=96;i++){
  const u=i/96,a=16*Math.PI*u,r=.081*Math.min(1,u*28,(1-u)*28);
  points.push(new T.Vector3(Math.cos(a)*r,u-.5,Math.sin(a)*r));
 }
 const helix=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),96,.014,6,false),brass);
 tether.add(helix);
 tether.material=new T.MeshStandardMaterial({color:0x480e24,roughness:.54});
 const rim=new T.Mesh(new T.TorusGeometry(.177,.017,6,24),brass);
 rim.rotation.x=Math.PI/2;rim.position.y=.067;tip.add(rim);
}

export function shield(field){
 field.material.vertexShader='varying vec3 cell;\n'+field.material.vertexShader.replace('vec4 p=', 'cell=position;vec4 p=');
 field.material.fragmentShader=`
 varying vec3 cell;
 varying float rim;
 void main(){
  vec2 coord=cell.xy*5.;
  vec2 span=vec2(1.,1.73205);
  vec2 a=mod(coord,span)-span*.5;
  vec2 b=mod(coord+span*.5,span)-span*.5;
  vec2 q=abs(dot(a,a)<dot(b,b)?a:b);
  float edge=max(q.x,dot(q,vec2(.5,.866025)));
  float line=smoothstep(.458,.49,edge);
  gl_FragColor=vec4(.12,.96,1.,.065+.26*line+.77*pow(rim,1.7));
 }`;
}
