import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// Prepare the same application and database for an additional, shorter Pages URL.
// The existing Worker stays available for previously printed QR codes.
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const workerConfig=JSON.parse(fs.readFileSync(path.join(root,'wrangler.jsonc'),'utf8'));
const project=process.argv[2]||'comanda-facil';
if(!/^[a-z0-9][a-z0-9-]{0,57}[a-z0-9]$/.test(project))throw new Error('Nome de projeto inválido.');
const dist=path.join(root,'dist');
if(!fs.existsSync(path.join(dist,'index.html')))throw new Error('Execute o build antes de preparar o Pages.');
const stage=path.join(root,'.data','pages-'+Date.now());
fs.mkdirSync(stage,{recursive:true});
const assets=path.join(stage,'public');
fs.cpSync(dist,assets,{recursive:true});
const modules=path.join(assets,'_worker.js');
fs.mkdirSync(modules);
fs.copyFileSync(path.join(root,'server','worker.mjs'),path.join(modules,'index.js'));
for(const name of ['api.mjs','platform.mjs','security.mjs','schedule.mjs','media.mjs','pix.mjs']){
  fs.copyFileSync(path.join(root,'server',name),path.join(modules,name));
}
fs.writeFileSync(path.join(stage,'wrangler.jsonc'),JSON.stringify({
  name:project,
  pages_build_output_dir:'./public',
  compatibility_date:workerConfig.compatibility_date,
  d1_databases:workerConfig.d1_databases.map(({binding,database_name,database_id})=>({binding,database_name,database_id})),
  ...(workerConfig.r2_buckets?{r2_buckets:workerConfig.r2_buckets.map(({binding,bucket_name})=>({binding,bucket_name}))}:{})
},null,2));
fs.writeFileSync(path.join(root,'.data','pages-stage.txt'),stage);
console.log('Preparado: '+stage);
console.log('Banco existente preservado. O projeto Pages ainda precisa ser autorizado e publicado.');
