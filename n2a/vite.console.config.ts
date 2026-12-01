import {defineConfig} from 'vite';
import path from 'node:path';
import base from './vite.n2a.config';

// Separate release entrypoints; shared adapters still live in the integration tree.
export default defineConfig({...base, resolve:{alias:{'@n2a/phone/time':path.resolve(__dirname,'dist-phone-sdk/time.js'),'@n2a/phone':path.resolve(__dirname,'dist-phone-sdk/index.js'),'@':path.resolve(__dirname,'.')}}, build:{...base.build, outDir:'dist-console',
  rollupOptions:{input:{studio:path.resolve(__dirname,'studio.html'),infra:path.resolve(__dirname,'infra.html')}}}});
