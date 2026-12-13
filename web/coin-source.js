import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

let model;
const loader = new GLTFLoader();
// Use the image path allowed by img-src blob:, without broadening connect-src.
loader.register(parser => {
  parser.textureLoader = new THREE.TextureLoader(parser.options.manager);
  return { name: 'GAME11_IMAGE_TEXTURES' };
});
class GameCoin extends HTMLElement {
  async connectedCallback() {
    clearTimeout(this.cleanup);
    if (this.renderer) {this.resume?.();return;}
    if (this.loading) return;
    this.innerHTML = '<img src="/images/coin-ten.png" alt="كوينز">';
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.dataset.graphicsQuality==='low') return;
    this.loading=true;
    try {
      model ||= loader.loadAsync('/models/coin-ten.glb');
      const gltf = await model;
      if (!this.isConnected) return;
      const renderer = this.renderer = new THREE.WebGLRenderer({ alpha:true, antialias:true, preserveDrawingBuffer:true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(Math.max(32,this.clientWidth),Math.max(32,this.clientHeight),false);
      renderer.setClearColor(0, 0);
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(35, 1, .01, 20);
      camera.position.z = 1.9;
      const coin = gltf.scene.clone(true);
      scene.add(coin, new THREE.HemisphereLight(0xffffff, 0x486f58, 3));
      const light = new THREE.DirectionalLight(0xffe2a1, 4);
      light.position.set(2, 3, 4); scene.add(light);
      renderer.render(scene, camera);
      renderer.domElement.setAttribute('aria-hidden', 'true');
      this.append(renderer.domElement); this.classList.add('coin-ready');
      let last = 0;
      this.visible = true;
      this.drop();
      this.onclick = () => this.drop();
      const frame = time => {
        if (!this.isConnected || document.hidden || !this.visible || document.body.dataset.graphicsQuality==='low') {this.dataset.animationActive='false';return;}
        this.frame = requestAnimationFrame(frame);this.dataset.animationActive='true';
        if(time-last<33)return;
        const delta = Math.min((time-last)/1000, .05); last = time;
        coin.rotation.y += delta * (time < this.boost ? 7 : 1.6);
        coin.rotation.x = Math.sin(time / 2800) * .12;
        renderer.render(scene, camera);
      };
      this.resume=()=>{cancelAnimationFrame(this.frame);if(this.visible&&!document.hidden&&document.body.dataset.graphicsQuality!=='low'){last=performance.now();this.frame=requestAnimationFrame(frame);}else this.dataset.animationActive='false';};
      this.observer=new IntersectionObserver(entries=>{this.visible=entries[0].isIntersecting;this.resume();});this.observer.observe(this);
      this.resize=new ResizeObserver(()=>{if(!this.clientWidth||!this.clientHeight)return;renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setSize(this.clientWidth,this.clientHeight,false);camera.aspect=this.clientWidth/this.clientHeight;camera.updateProjectionMatrix();renderer.render(scene,camera);});this.resize.observe(this);
      document.addEventListener('visibilitychange',this.resume);this.resume();
    } catch { this.renderer?.dispose(); } finally {this.loading=false;}
  }
  drop() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('quiet-effects')) return;
    this.boost = performance.now() + 1300;
    this.classList.remove('coin-drop');
    void this.offsetWidth;
    this.classList.add('coin-drop');
  }
  disconnectedCallback() {
    this.cleanup = setTimeout(() => {
    if (this.isConnected) return;
    cancelAnimationFrame(this.frame); this.observer?.disconnect();this.resize?.disconnect();document.removeEventListener('visibilitychange',this.resume);
    this.renderer?.dispose(); this.renderer?.forceContextLoss();
    this.renderer = null;
    }, 0);
  }
}
customElements.define('game-coin', GameCoin);
