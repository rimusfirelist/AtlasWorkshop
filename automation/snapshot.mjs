import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';

const repo=path.resolve(import.meta.dirname,'..');
const git=(...args)=>execFileSync('git',args,{cwd:repo,encoding:'utf8'}).trim();
const version=JSON.parse(fs.readFileSync(new URL('./package.json',import.meta.url))).version;
if(!/^\d+\.\d+\.\d+-snapshot\.\d+$/.test(version))throw Error('Choose a snapshot version first');
if(git('status','--porcelain'))throw Error('Commit the tested files first.');
const commit=git('rev-parse','HEAD'),id='AtlasWorkshop-v'+version;
const ref='refs/atlas-snapshots/v'+version;
const dir=path.join(repo,'dist','snapshots',id);
const archive=path.join(dir,id+'-source.zip');
const bad=git('ls-tree','-r','--name-only','HEAD').split('\n').filter(n=>/(^|\/)(dist|\.atlas-local|\.atlas-history|\.signing|node_modules|\.env|\.packages)(\/|$)|\.(atlas|pfx|pem|key|jks|msi|apk|exe|dll|keystore|log)$/i.test(n));
if(bad.length)throw Error('Check tracked files before taking the snapshot: '+bad.join(', '));
if(fs.existsSync(dir)||git('for-each-ref','--format=%(objectname)',ref))throw Error('Snapshot already exists. Increase the snapshot number.');
fs.mkdirSync(dir,{recursive:true});
git('archive','--format=zip','--prefix='+id+'/','--output='+archive,commit);
const sha256=createHash('sha256').update(fs.readFileSync(archive)).digest('hex');
const manifest={version,commit,created:new Date().toISOString(),archive:path.basename(archive),sha256};
fs.writeFileSync(path.join(dir,'snapshot.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
git('update-ref',ref,commit,'');
console.log(archive,sha256)
