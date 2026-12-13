import {botShot} from './pool-engine.js';
self.onmessage=({data})=>self.postMessage(botShot(data,'strong'));
