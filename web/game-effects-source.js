import * as THREE from 'three';
export class GameEffects {
  constructor(scene,{low=false}={}){
    this.limit=low?48:112;this.cursor=0;this.items=Array.from({length:this.limit},()=>({life:0}));
    this.positions=new Float32Array(this.limit*3);this.colours=new Float32Array(this.limit*3);this.life=new Float32Array(this.limit);
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(this.positions,3).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('color',new THREE.BufferAttribute(this.colours,3).setUsage(THREE.DynamicDrawUsage));geometry.setAttribute('life',new THREE.BufferAttribute(this.life,1).setUsage(THREE.DynamicDrawUsage));
    const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexColors:true,uniforms:{pixelRatio:{value:Math.min(devicePixelRatio||1,1.5)}},vertexShader:'attribute float life; varying vec3 vColor; varying float vLife; uniform float pixelRatio; void main(){vColor=color;vLife=life;vec4 p=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*p;gl_PointSize=life>0.0?min(26.0,105.0*pixelRatio/max(1.0,-p.z)):0.0;}',fragmentShader:'varying vec3 vColor; varying float vLife; void main(){float r=length(gl_PointCoord-vec2(0.5));float alpha=smoothstep(0.5,0.1,r)*vLife;gl_FragColor=vec4(vColor,alpha*0.62);}' });
    this.mesh=new THREE.Points(geometry,material);this.mesh.frustumCulled=false;scene.add(this.mesh);
  }
  emit(x,y,z,type='dust',count=6){
    const color=new THREE.Color(type==='hit'?0xff7b58:type==='coin'?0xffd17c:0xceb891);
    for(let i=0;i<count;i++){
      const p=this.items[this.cursor++%this.limit],a=i*2.399963+(this.cursor%17),speed=type==='hit'?2.7:1.1;
      Object.assign(p,{x,y,z,vx:Math.cos(a)*speed,vy:1.1+(i%4)*.35,vz:Math.sin(a)*speed,life:type==='dust'?.38:.65,max:type==='dust'?.38:.65,color});
    }
  }
  update(dt,scroll=0){
    for(let i=0;i<this.limit;i++){
      const p=this.items[i];if(p.life>0){p.life=Math.max(0,p.life-dt);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=(p.vz+scroll)*dt;p.vy-=4*dt;this.positions.set([p.x,p.y,p.z],i*3);this.colours.set([p.color.r,p.color.g,p.color.b],i*3);}
      this.life[i]=p.life>0?p.life/p.max:0;
    }
    for(const a of Object.values(this.mesh.geometry.attributes))a.needsUpdate=true;
  }
  dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
