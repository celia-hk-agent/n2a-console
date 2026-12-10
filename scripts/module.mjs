import {cpSync, existsSync, mkdirSync, rmSync, symlinkSync} from 'node:fs';
import {resolve, join, dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
const root=process.cwd(), kind='console', stage=join(root,'.module-stage');
const peer=(key,fallback)=>resolve(process.env[key]||join(root,'..',fallback));
const services=peer('N2A_SERVICES_DIR','n2a-services');
const phone=kind==='console'?peer('N2A_PHONE_DIR','n2a-phone'):root;
function copy(base, rel, dest=stage){const src=join(base,rel);if(!existsSync(src))throw Error(`Missing required peer input: ${src}`);mkdirSync(dirname(join(dest,rel)),{recursive:true});cpSync(src,join(dest,rel),{recursive:true});}
function run(...args){const p=spawnSync(args[0],args.slice(1),{cwd:stage,stdio:'inherit',env:process.env});if(p.status!==0)process.exit(p.status||1)}
rmSync(stage,{recursive:true,force:true});mkdirSync(join(stage,'n2a'),{recursive:true});
if(kind==='console')for(const rel of ['n2a/apps','n2a/os','n2a/system','n2a/phone','n2a/ui','n2a/assets','n2a/shared/calendarTypes.ts','n2a/shared/sourceTypes.ts','n2a/shared/assets','n2a/shared/res/phoneStrings.ts','n2a/app.css','n2a/vite.phone-sdk.config.ts','n2a/tsconfig.json','n2a/tsconfig.node.json','n2a/tsconfig.phone-sdk.json'])copy(phone,rel);
copy(root,'n2a');
if(kind==='console'){for(const rel of ['engineering-docs.json','planning'])copy(root,rel);copy(root,'doc-inputs');}
for(const rel of ['n2a/shared/types.ts','n2a/shared/apiSchema.ts','n2a/shared/res/apiTitles.json'])copy(services,rel);
symlinkSync(join(root,'node_modules'),join(stage,'n2a/node_modules'),'dir');
const cwd=stage;process.chdir(join(stage,'n2a'));
const npm=process.platform==='win32'?'npm.cmd':'npm';
const bin=(name)=>join(root,'node_modules','.bin',name);
const execute=(name,...args)=>{const p=spawnSync(bin(name),args,{cwd:process.cwd(),stdio:'inherit',env:process.env});if(p.status!==0)process.exit(p.status||1)};
if(process.argv[2]==='test'){execute('vitest','run','--config','vitest.config.ts');}
else if(process.argv[2]==='build'){
 if(kind==='phone'){execute('tailwindcss','-i','app.css','-o','index.css','--minify');execute('vite','build','--config','vite.phone.config.ts');execute('vite','build','--config','vite.phone-sdk.config.ts');execute('tsc','-p','tsconfig.phone-sdk.json');}
 else {execute('vite','build','--config','vite.phone-sdk.config.ts');execute('tailwindcss','-i','app.css','-o','index.css','--minify');execute('vite','build','--config','vite.console.config.ts');}
 rmSync(join(root,'dist'),{recursive:true,force:true});mkdirSync(join(root,'dist'),{recursive:true});for(const d of kind==='phone'?['dist-phone','dist-phone-sdk']:['dist-console'])cpSync(join(process.cwd(),d),join(root,'dist',d),{recursive:true});
}else {console.error('Use npm run build or npm test');process.exit(2)}
