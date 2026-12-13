import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';

const images=new Map();
let autoMotionLimited=false;
function imageFor(path) {
  if(!images.has(path)) {
    const image=new Image();image.src=path;
    images.set(path,image.decode().then(()=>image).catch(error=>{images.delete(path);throw error;}));
    if(images.size>4)images.delete(images.keys().next().value);
  }
  return images.get(path);
}
class PackPreview extends HTMLElement {
  static observedAttributes=['back','surface','count','quality'];
  connectedCallback() {
    clearTimeout(this.cleanup);
    if(this.attached || this.renderer || this.loading)return;
    this.attached=true;
    this.visible=true;this.alive=true;
    this.observer=new IntersectionObserver(([entry])=>{this.visible=entry.isIntersecting;if(this.visible)this.renderFrame();else this.pause();});
    this.observer.observe(this);
    this.resize=new ResizeObserver(()=>this.resizeScene());this.resize.observe(this);
    this.onVisibility=()=>document.hidden?this.pause():this.renderFrame();
    document.addEventListener('visibilitychange',this.onVisibility);
    this.onReplay=()=>this.drop();this.addEventListener('preview-drop',this.onReplay);
    this.init();
  }
  attributeChangedCallback(name,old,value) {
    if(old===value || !this.isConnected || !this.renderer)return;
    if(name==='quality') {this.dispose();this.connectedCallback();}
    else if(name==='back' || name==='surface')this.loadMaterials().catch(()=>this.classList.remove('preview-ready'));
    else {this.layout();this.renderFrame();}
  }
  async init() {
    if(this.getAttribute('quality')==='low' || document.body.dataset.graphicsQuality==='low'){this.limitMotion();return;}
    this.loading=true;
    try {
      this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power',preserveDrawingBuffer:true});
      this.renderer.outputColorSpace=THREE.SRGBColorSpace;
      this.renderer.setClearColor(0,0);
      this.scene=new THREE.Scene();
      this.camera=new THREE.PerspectiveCamera(34,1,.1,30);
      const stock=this.hasAttribute('stock');
      this.camera.position.set(stock?0:2.2,stock?2.8:3.1,stock?.01:3.4);this.camera.lookAt(0,0,0);
      this.scene.add(new THREE.HemisphereLight(0xffffff,0x183b2e,2.4));
      const lamp=new THREE.DirectionalLight(0xffe3ac,3);lamp.position.set(-2,6,3);this.scene.add(lamp);
      this.edgeMaterial=new THREE.MeshStandardMaterial({color:0xe4cf9b,metalness:.32,roughness:.55});
      this.faceMaterial=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.7});
      this.feltMaterial=new THREE.MeshStandardMaterial({color:0x183c2a,roughness:1});
      this.geometry=new THREE.BoxGeometry(.9,.018,1.44);
      this.faceGeometry=new THREE.PlaneGeometry(.87,1.41);this.faceGeometry.rotateX(-Math.PI/2);
      this.edges=new THREE.InstancedMesh(this.geometry,this.edgeMaterial,12);
      this.faces=new THREE.InstancedMesh(this.faceGeometry,this.faceMaterial,12);
      this.edges.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.faces.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.edges.frustumCulled=false;this.faces.frustumCulled=false;
      this.scene.add(this.edges,this.faces);
      this.tableGeometry=new THREE.PlaneGeometry(7,7);this.tableGeometry.rotateX(-Math.PI/2);
      this.table=new THREE.Mesh(this.tableGeometry,this.feltMaterial);this.table.position.y=-.035;
      if(!stock)this.scene.add(this.table);
      this.world=new CANNON.World({gravity:new CANNON.Vec3(0,-9.82,0),allowSleep:true});
      this.world.solver.iterations=6;
      const ground=new CANNON.Body({mass:0,shape:new CANNON.Plane()});ground.quaternion.setFromEuler(-Math.PI/2,0,0);this.world.addBody(ground);
      this.matrix=new THREE.Matrix4();this.position=new THREE.Vector3();this.rotation=new THREE.Quaternion();this.unit=new THREE.Vector3(1,1,1);
      this.layout();
      this.renderer.domElement.setAttribute('aria-hidden','true');
      this.renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();this.pause();this.classList.remove('preview-ready');});
      this.append(this.renderer.domElement);this.resizeScene();
      if(!stock){this.controls=new OrbitControls(this.camera,this.renderer.domElement);this.controls.enablePan=false;this.controls.minDistance=2.4;this.controls.maxDistance=7;this.controls.minPolarAngle=.2;this.controls.maxPolarAngle=1.35;this.controls.addEventListener('change',()=>this.renderFrame());}
      await this.loadMaterials();
      if(!this.alive)return;
      this.classList.add('preview-ready');this.renderFrame();
      if(autoMotionLimited && this.getAttribute('quality')!=='high')this.limitMotion();
    } catch {this.classList.remove('preview-ready');this.dispose();}
    finally{this.loading=false;}
  }
  async loadMaterials() {
    const generation=this.materialGeneration=(this.materialGeneration || 0)+1;
    const paths=[this.getAttribute('back') || '/images/card-back-emerald-v2.png',this.getAttribute('surface') || '/images/table-felt-v2.png'];
    const loaded=await Promise.all(paths.map(imageFor));
    if(!this.alive || generation!==this.materialGeneration)return;
    for(let i=0;i<2;i++) {
      const source=loaded[i],canvas=document.createElement('canvas');
      const crop=i===0 && paths[i].includes('/antique/atlas.png')?[357,12,310,448]:[0,0,source.width,source.height];
      const scale=Math.min(1,768/Math.max(crop[2],crop[3]));
      canvas.width=Math.round(crop[2]*scale);canvas.height=Math.round(crop[3]*scale);
      canvas.getContext('2d').drawImage(source,...crop,0,0,canvas.width,canvas.height);
      const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
      texture.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());
      const material=i===0?this.faceMaterial:this.feltMaterial;
      material.map?.dispose();material.map=texture;material.color.set(0xffffff);material.needsUpdate=true;
    }
    this.renderFrame();
  }
  layout() {
    if(!this.world)return;
    for(const body of this.bodies || [])this.world.removeBody(body);
    const count=Math.max(0,Math.min(12,Number(this.getAttribute('count') || 7)));
    this.bodies=Array.from({length:count},(_,i)=>{
      const body=new CANNON.Body({mass:.03,shape:new CANNON.Box(new CANNON.Vec3(.45,.009,.72)),linearDamping:.6,angularDamping:.8,sleepSpeedLimit:.15,sleepTimeLimit:.2});
      body.position.set(0,.012+i*.021,0);body.quaternion.setFromEuler(0,i*.012,0);body.sleep();this.world.addBody(body);return body;
    });
    this.edges.count=this.faces.count=count;this.updateInstances();
  }
  updateInstances() {
    this.bodies.forEach((body,i)=>{
      this.position.copy(body.position);this.rotation.copy(body.quaternion);
      this.matrix.compose(this.position,this.rotation,this.unit);this.edges.setMatrixAt(i,this.matrix);
      this.position.y+=.011;this.matrix.compose(this.position,this.rotation,this.unit);this.faces.setMatrixAt(i,this.matrix);
    });
    this.edges.instanceMatrix.needsUpdate=true;this.faces.instanceMatrix.needsUpdate=true;
  }
  drop() {
    if(!this.renderer || this.hasAttribute('stock') || matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.cardMotion==='false')return;
    if(autoMotionLimited && this.getAttribute('quality')!=='high'){this.limitMotion();return;}
    this.bodies.forEach((body,i)=>{body.wakeUp();body.position.set((i%2)*.06,.35+i*.1,0);body.quaternion.setFromEuler(.02,i*.025,.015);body.velocity.set(0,0,0);body.angularVelocity.set(0,0,0);});
    this.until=performance.now()+1800;this.last=0;this.slowFrames=0;this.renderFrame();
  }
  resizeScene() {
    if(!this.renderer || !this.clientWidth || !this.clientHeight)return;
    const low=(navigator.deviceMemory && navigator.deviceMemory<=4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency<=4);
    const cap=this.getAttribute('quality')==='high'?2:low?1:1.5;
    const ratio=Math.min(devicePixelRatio || 1,cap);
    this.renderer.setPixelRatio(ratio);this.renderer.setSize(this.clientWidth,this.clientHeight,false);
    this.camera.aspect=this.clientWidth/this.clientHeight;this.camera.updateProjectionMatrix();this.dataset.pixelRatio=String(ratio);this.renderFrame();
  }
  renderFrame() {
    this.pause();
    if(!this.renderer || !this.alive || !this.visible || document.hidden)return;
    const now=performance.now(),start=now;
    if(this.last && now<this.until && now-this.last>50)this.slowFrames=(this.slowFrames || 0)+1;
    if(this.slowFrames>=4 && this.getAttribute('quality')!=='high'){
      autoMotionLimited=true;this.until=0;this.layout();this.limitMotion();
    }
    if(now<(this.until || 0)) {
      this.world.step(1/60,this.last?Math.min((now-this.last)/1000,.05):1/60,3);this.last=now;this.updateInstances();
      this.frame=requestAnimationFrame(()=>this.renderFrame());this.dataset.animationActive='true';
    }
    this.renderer.render(this.scene,this.camera);
    this.dataset.drawCalls=String(this.renderer.info.render.calls);this.dataset.renderMs=(performance.now()-start).toFixed(2);
  }
  pause(){cancelAnimationFrame(this.frame);this.dataset.animationActive='false';}
  limitMotion(){this.dataset.motionLimited='true';this.dispatchEvent(new CustomEvent('preview-limited',{bubbles:true}));}
  disconnectedCallback(){this.cleanup=setTimeout(()=>{if(!this.isConnected)this.dispose();},0);}
  dispose() {
    this.alive=false;this.attached=false;this.pause();this.observer?.disconnect();this.resize?.disconnect();
    this.controls?.dispose();this.controls=null;
    document.removeEventListener('visibilitychange',this.onVisibility);this.removeEventListener('preview-drop',this.onReplay);
    for(const material of [this.faceMaterial,this.edgeMaterial,this.feltMaterial]){material?.map?.dispose();material?.dispose();}
    for(const geometry of [this.geometry,this.faceGeometry,this.tableGeometry])geometry?.dispose();
    this.renderer?.dispose();if(this.renderer && !this.renderer.getContext().isContextLost())this.renderer.forceContextLoss();this.renderer?.domElement.remove();this.renderer=null;this.classList.remove('preview-ready');
  }
}
if(!customElements.get('pack-preview'))customElements.define('pack-preview',PackPreview);
