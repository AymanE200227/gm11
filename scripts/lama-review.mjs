import {once} from 'node:events';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {startLocalArcade} from '../server/local-arcade.js';

// Keep review data separate from the main local server.
process.env.HOST='127.0.0.1';
process.env.PORT='3112';
process.env.DATA_DIR=resolve('output/lama-review/data');
mkdirSync(process.env.DATA_DIR,{recursive:true});
const arcade=startLocalArcade(3113);
await once(arcade,'listening');
await import('../server/index.js');
