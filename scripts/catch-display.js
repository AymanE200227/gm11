import * as T from 'three';
import model from './catch-luma.json';
import {createScale,canProject} from './catch-scale.js';

// Bake the eight hidden units into GLSL constants. No weight texture, CPU
// inference, GPU readback or additional framework in the game loop.
const vec=a=>'vec4('+a.map(x=>x.toFixed(8)).join(',')+')';
function layer(i){
 const rows=model.weights.slice(i,i+4).map(w=>'dot(f,'+vec(w)+')');
 const bias=vec(model.bias.slice(i,i+4));
 return 'dot(max(vec4('+rows.join(',')+')+'+bias+',0.)-max('+bias+',0.),'+vec(model.output.slice(i,i+4))+')';
}
const fragmentShader=`
uniform sampler2D sourceFrame;
uniform vec2 texel;
varying vec2 uv0;
#ifdef ROAD_PROJECTION
 uniform vec4 masks[4];
 uniform vec4 motion;
 vec2 projectRoad(vec2 p){
  if(motion.x<=0.)return p;
  vec2 ray=p-vec2(.5,motion.y);
  float inverseDepth=max(-ray.y*motion.z,abs(ray.x)*motion.w);
  float weight=1.;
  for(int i=0;i<4;++i){
   vec2 q=(p-masks[i].xy)*masks[i].zw;
   weight*=smoothstep(.75,2.2,dot(q,q));
  }
  // Limit the displacement next to a stationary silhouette. Large UV
  // deltas here otherwise bend the cross-street paving at the runner's feet.
  vec2 shift=ray*min(.05,motion.x*inverseDepth);
  vec2 pixels=abs(shift)/texel;
  return p-shift*(weight/max(1.,max(pixels.x,pixels.y)/3.));
 }
#endif
float network(vec4 f){return ${layer(0)}+${layer(4)};}
vec3 tap(vec2 p){return texture2D(sourceFrame,p).rgb;}
void main(){
 vec2 p=uv0;
 #ifdef ROAD_PROJECTION
  p=projectRoad(p);
 #endif
 vec3 c=tap(p);
 vec3 y=vec3(.299,.587,.114);
 float l=dot(tap(p-texel.xy*vec2(1,0))-c,y);
 float r=dot(tap(p+texel.xy*vec2(1,0))-c,y);
 float u=dot(tap(p+texel.xy*vec2(0,1))-c,y);
 float d=dot(tap(p-texel.xy*vec2(0,1))-c,y);
 vec4 f=vec4(l+r,u+d,abs(l-r),abs(u-d));
 // Suppress ringing at high-contrast silhouettes and thin window bars.
 float contrast=max(max(abs(l),abs(r)),max(abs(u),abs(d)));
 float delta=clamp(.5*(network(f)+network(f.yxwz)),-.06,.06);
 delta*=1.-.65*smoothstep(.14,.48,contrast);
 gl_FragColor=vec4(clamp(c+delta,0.,1.),1.);
}`;

export function createDisplay(renderer,project){
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
 const motion=new T.Vector4(),masks=Array.from({length:4},()=>new T.Vector4());
 const uniforms={sourceFrame:{value:null},texel:{value:new T.Vector2()},motion:{value:motion},masks:{value:masks}};
 const material=new T.ShaderMaterial({
  uniforms,defines:project?{ROAD_PROJECTION:1}:{},depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 uv0; void main(){uv0=position.xy*.5+.5;gl_Position=vec4(position,1.);}',
  fragmentShader
 });
 const tri=new T.Mesh(geometry,material),screen=new T.Camera();
 tri.frustumCulled=false;
 const controller=createScale(),eye=new T.Vector3(),point=new T.Vector3();
 const stats={rendered:0,projected:0,projectionEnabled:project};
 let frame,last=0,previousDistance,previousFov,eligible=false,disabled=false;
 function reset(){last=0;eligible=false;controller.reset()}
 function dispose(){frame?.dispose();frame=null;geometry.dispose();material.dispose()}
 function draw(scene,camera,state,game,actors,seat){
  if(window.daylightReport)window.daylightReport.resolution=stats;
  if(disabled||state!=='playing'){
   reset();renderer.render(scene,camera);return;
  }
  const now=performance.now(),dt=last?now-last:0;
  last=now;
  const canvas=renderer.domElement,width=canvas.width,height=canvas.height,ratio=renderer.getPixelRatio();
  const scale=controller.sample(dt);
  const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  const distance=game.distance+(game.members[seat]?.gap||0);
  const auto=renderer.info.autoReset,clear=renderer.autoClear,shaderError=renderer.debug.onShaderError;
  renderer.info.reset();
  try{
   if(!frame||frame.image.width!==w||frame.image.height!==h){
    frame?.dispose();
    frame=new T.FramebufferTexture(w,h);
    frame.minFilter=frame.magFilter=T.LinearFilter;
    uniforms.sourceFrame.value=frame;
    uniforms.texel.value.set(1/w,1/h);
    eligible=false;
   }
   const travel=distance-previousDistance;
   if(eligible&&canProject(dt,travel,camera.position.distanceTo(eye),Math.abs(camera.fov-previousFov),game)){
    motion.x=travel;eligible=false;stats.projected++;
   }else{
    // Resolve the MSAA backbuffer in display space before reconstructing it.
    renderer.setViewport(0,0,w/ratio,h/ratio);
    renderer.render(scene,camera);
    renderer.copyFramebufferToTexture(frame);
    renderer.setViewport(0,0,width/ratio,height/ratio);
    stats.rendered++;
    eligible=project&&!game.members[seat]?.caught;
    if(project){
     eye.copy(camera.position);previousFov=camera.fov;previousDistance=distance;
     const span=2/camera.projectionMatrix.elements[5];
     point.set(eye.x,eye.y,eye.z-100).project(camera);
     motion.set(0,.5+.5*point.y,span/eye.y,span*camera.aspect/5.4);
     for(let i=0;i<4;i++){
      const root=actors[i]?.root;
      if(!root?.visible){masks[i].set(-2,-2,1,1);continue}
      const inv=Math.max(.01,eye.z-root.position.z)*span;
      point.copy(root.position);point.y+=.95;point.project(camera);
      masks[i].set(.5+.5*point.x,.5+.5*point.y,inv*camera.aspect/.74,inv/1.18);
     }
    }
   }
   // The triangle overwrites every output pixel. A second depth/color
   // clear would waste bandwidth on mobile tile renderers.
   renderer.info.autoReset=false;renderer.autoClear=false;
   renderer.debug.onShaderError=(gl,program)=>{stats.shaderError=gl.getProgramInfoLog(program)||'link failure'};
   renderer.render(tri,screen);
   if(stats.shaderError)throw Error(stats.shaderError);
   stats.width=width;stats.height=height;stats.w=w;stats.h=h;stats.scale=scale;
  }catch(error){
   disabled=true;stats.fallback=String(error);
   renderer.setViewport(0,0,width/ratio,height/ratio);
   renderer.info.autoReset=auto;renderer.autoClear=clear;renderer.debug.onShaderError=shaderError;
   dispose();renderer.render(scene,camera);
  }finally{renderer.info.autoReset=auto;renderer.autoClear=clear;renderer.debug.onShaderError=shaderError}
 }
 return {draw,dispose,reset,prime:()=>renderer.compileAsync(tri,screen)};
}
