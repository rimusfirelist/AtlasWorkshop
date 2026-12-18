'use strict';
// Deploy only the web tree of an existing version tag. Never stage the working directory.
const {execFileSync}=require('node:child_process');
const tag=process.argv[2],push=process.argv[3]==='--push';
if(!/^v\d+\.\d+\.\d+$/.test(tag))throw Error('Usage: node platforms/publish-pages.cjs vX.Y.Z [--push]');
function git(args,input){
 return execFileSync('git',args,{cwd:require('node:path').resolve(__dirname,'..'),encoding:'utf8',input,maxBuffer:8*1024*1024}).trimEnd()
}
const commit=git(['rev-parse','--verify','refs/tags/'+tag+'^{commit}']);
const show=file=>git(['show',commit+':'+file]);
const log=show('CHANGELOG.md');
if(!log.includes('## '+tag+' ')||'v'+JSON.parse(show('platforms/macos/package.json')).version!==tag)
 throw Error('Release version or changelog missing');
const client=show('web/index.html');
if(!client.includes('Atlas Workshop '+tag+' '))throw Error('Unexpected HTML version');
const files=git(['ls-tree','-r','--name-only',commit,'--','web','notices']).split('\n');
if(files.some(n=>!/^web\/[\w./-]+\.(html|css|js|svg|png|webmanifest|webp)$|^notices\/[\w.-]+\.txt$/.test(n)))throw Error('Unexpected asset');
const entries=git(['ls-tree',commit+':web']).split('\n');
const blob=text=>git(['hash-object','-w','--stdin'],text);
const index=client.replace(/(src|href)="([\w./-]+\.(?:css|js|png|svg|webmanifest))"/g,(_,k,url)=>k+'="'+url+'?v='+tag+'"');
const row=(file,data)=>'100644 blob '+blob(data)+'\t'+file;
const tree=git(['mktree'],[
 ...entries.filter(s=>!s.endsWith('\tindex.html')),git(['ls-tree',commit,'--','notices','THIRD_PARTY.md']),
 row('index.html',index+'\n'),row('.nojekyll',''),row('version.json',JSON.stringify({version:tag,commit})+'\n')
].join('\n')+'\n');
console.log(tag,commit,tree);
if(push){
 git(['fetch','origin','refs/heads/gh-pages:refs/remotes/origin/gh-pages','refs/heads/main:refs/remotes/origin/main']);
 git(['merge-base','--is-ancestor',commit,'origin/main']);
 if(!git(['ls-remote','origin','refs/tags/'+tag,'refs/tags/'+tag+'^{}']).includes(commit+'\t'))throw Error('Tag has not been published');
 const parent=git(['rev-parse','origin/gh-pages']);
 const previous=git(['ls-tree',parent,'version.json']);
 if(previous){
  const old=JSON.parse(git(['show',parent+':version.json']));
  git(['merge-base','--is-ancestor',old.commit,commit]);
 }
 if(tree!==git(['rev-parse',parent+'^{tree}'])){
  const release=git(['commit-tree',tree,'-p',parent,'-m','Publish Atlas Workshop '+tag+' from '+commit]);
  git(['push','origin',release+':refs/heads/gh-pages']);
  console.log('Pages commit',release)
 }
}
