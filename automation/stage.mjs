// Only ship the driver, documentation and lockfile-resolved production dependencies.
import {mkdirSync,copyFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';

const [root,expected,mode]=process.argv.slice(2);
const source=file=>new URL(file,import.meta.url);
if(!root||JSON.parse(readFileSync(source('package.json'))).version!==expected)throw Error('Driver and application versions differ');
const dir=join(root,'automation');
mkdirSync(dir);
for(const file of ['atlas.mjs','editor.mjs','live-ui.mjs','live.mjs','mcp.mjs','runtime.mjs','spec.mjs','store.mjs','package.json','package-lock.json','README.md']){
 copyFileSync(source(file),join(dir,file));
}
const win=process.platform==='win32';
execFileSync(win?'npm.cmd':'npm',['ci','--omit=dev','--ignore-scripts','--no-bin-links','--no-fund','--no-audit',...(mode==='--offline'?['--offline']:[])],{cwd:dir,stdio:'inherit',shell:win});
const actual=execFileSync(process.execPath,['atlas.mjs','--version'],{cwd:dir,encoding:'utf8'}).trim();
if(actual!==expected)throw Error('Staged driver failed version check');
