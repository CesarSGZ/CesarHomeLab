// Builds dist/: the only directory Cloudflare Pages serves as static assets.
// Allowlist on purpose: anything not listed here (workers, migrations, Python
// engines, video sources, docs, tests, config) stays in the repository only.
// Pages Functions are still bundled from ./functions at the project root, so
// their imports from control/ keep working at build time.
import {appendFileSync,cpSync,existsSync,mkdirSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,extname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const out=join(root,'dist');

export const PUBLIC_DIRECTORIES=['assets','control'];
export const PUBLIC_ROOT_FILES=['_headers','_routes.json'];
export const PUBLIC_ROOT_EXTENSIONS=['.html','.css','.js'];

export function publicRootFiles(directory=root){
  return readdirSync(directory).filter(name=>{
    if(name.startsWith('.')||!statSync(join(directory,name)).isFile())return false;
    return PUBLIC_ROOT_FILES.includes(name)||PUBLIC_ROOT_EXTENSIONS.includes(extname(name));
  }).sort();
}

// A stream does not know its length: functions/assets/[[path]].js reads it from this header to send video in parts.
export function videoHeaders(directory=out){
  return readdirSync(join(directory,'assets'),{recursive:true}).filter(name=>name.endsWith('.mp4')).sort()
    .map(name=>`\n/assets/${name.replaceAll('\\','/')}\n  X-File-Size: ${statSync(join(directory,'assets',name)).size}\n`).join('');
}

// The Training app keeps its page as one piece: its version is what its files say, so any change reaches the phone by itself.
export function stampTraining(directory=out){
  const file=join(directory,'control/entreno/sw.js'),worker=readFileSync(file,'utf8'),sums={};
  for(const [,path] of worker.split('const SHELL')[1].split('];')[0].matchAll(/'([^']+)'/g))sums[path]=createHash('sha256').update(readFileSync(join(directory,path.endsWith('/')?path+'index.html':path))).digest('hex').slice(0,16);
  const version=createHash('sha256').update(worker+JSON.stringify(sums)).digest('hex').slice(0,12);
  writeFileSync(file,worker.replace("const VERSION = 'dev'",`const VERSION = '${version}'`).replace('const SUMS = {}',`const SUMS = ${JSON.stringify(sums)}`));
}

export function buildPagesDist(){
  rmSync(out,{recursive:true,force:true});
  mkdirSync(out);
  for(const name of publicRootFiles())cpSync(join(root,name),join(out,name));
  for(const name of PUBLIC_DIRECTORIES){
    if(!existsSync(join(root,name)))throw new Error(`missing public directory ${name}`);
    cpSync(join(root,name),join(out,name),{recursive:true});
  }
  stampTraining();
  appendFileSync(join(out,'_headers'),videoHeaders());
  return out;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  buildPagesDist();
  console.log(`Pages output ready in dist/: ${[...publicRootFiles(),...PUBLIC_DIRECTORIES.map(d=>d+'/')].join(', ')}`);
}
