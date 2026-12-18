#!/usr/bin/env node
import path from 'node:path';
import {readFileSync} from 'node:fs';
import {Atlas,version,message} from './runtime.mjs';
import {tools,schemaFor} from './spec.mjs';

const help='Atlas Workshop '+version;
async function main(){
 const args=process.argv.slice(2);
 const command=args.shift();
 if(!command||command==='help'||command==='--help'){
  console.log(help+'\n'+[
   'node atlas.mjs mcp --root DIRECTORY [--readonly]',
   'node atlas.mjs live MAP.atlas',
   'node atlas.mjs projects [DIRECTORY]',
   'node atlas.mjs COMMAND MAP.atlas [JSON | @input.json | -]',
   'node atlas.mjs schema [COMMAND]',
   'protect  {"add":{"name":"保留区","box":[x,y,w,h]}} or {"remove":"保留区"}',
   ...Object.entries(tools).map(([m,[d]])=>m.padEnd(10)+d)
  ].join('\n'));
  return
 }
 if(command==='--version')return console.log(version);
 if(command==='mcp'){
  if(args[0]!=='--root'||!args[1]||args.length>3||args[2]&&args[2]!=='--readonly')throw Error('mcp --root DIRECTORY [--readonly]');
  return (await import('./mcp.mjs')).serve(args[1],args[2]==='--readonly')
 }
 if(command==='schema'){
  const keys=args.length?args:Object.keys(tools);
  console.log(JSON.stringify(Object.fromEntries(keys.map(k=>[k,schemaFor(k)])),null,2));return
 }
 if(command==='live'){
  if(args.length!==1)throw Error('live MAP.atlas');
  return (await import('./live.mjs')).live(path.resolve(args[0]))
 }
 const name=args.shift();
 if(command!=='projects'&&!name)throw Error('Specify a file. See --help.');
 const source=args.shift()||'{}';
 if(args.length)throw Error('Pass one JSON object or @input.json');
 const input=JSON.parse((source==='-'?readFileSync(0,'utf8'):source.startsWith('@')?readFileSync(source.slice(1),'utf8'):source).replace(/^\uFEFF/,''));
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Expected a JSON object');
 const root=command==='projects'?name||'.':path.dirname(path.resolve(name));
 if(command!=='projects')input.file=path.basename(name);
 const atlas=new Atlas(root);
 try{
  const result=await atlas.run(command,input);
  console.log(JSON.stringify(result))
 }finally{await atlas.close()}
}
main().catch(e=>{console.error(message(e));process.exitCode=1});
