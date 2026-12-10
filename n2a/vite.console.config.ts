import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import {cpSync,existsSync} from 'node:fs';
export default defineConfig({plugins:[react(),{name:'console-public-assets',closeBundle(){if(existsSync('public/infra'))cpSync('public/infra','dist-console/infra',{recursive:true});}}],publicDir:false,define:{'import.meta.env.VITE_N2A_STANDALONE':'true'},resolve:{alias:{'@n2a/phone/time':path.resolve(__dirname,'dist-phone-sdk/time.js'),'@n2a/phone':path.resolve(__dirname,'dist-phone-sdk/index.js'),'@':path.resolve(__dirname,'.')}},build:{outDir:'dist-console',rollupOptions:{input:{studio:path.resolve(__dirname,'studio.html'),infra:path.resolve(__dirname,'infra.html')}}}});
