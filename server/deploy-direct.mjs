// Cloudflare documented Direct Upload API, avoiding native bundler limitations on Windows.
// https://developers.cloudflare.com/workers/static-assets/direct-upload/
import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';
const config=JSON.parse(fs.readFileSync('wrangler.jsonc','utf8'));
const account=process.env.CLOUDFLARE_ACCOUNT_ID;
const token=process.env.CLOUDFLARE_API_TOKEN||(process.env.WRANGLER_AUTH_FILE?fs.readFileSync(process.env.WRANGLER_AUTH_FILE,'utf8').match(/^oauth_token\s*=\s*"([^"]+)"/m)?.[1]:null);
if(!account||!token)throw new Error('Configure a conta e o token autorizado ou WRANGLER_AUTH_FILE. Nunca publique credenciais.');
async function call(route,method='GET',body,auth=token){const res=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+route,{method,headers:{authorization:'Bearer '+auth,...(body&&!(body instanceof FormData)?{'content-type':'application/json'}:{})},...(body?{body:body instanceof FormData?body:JSON.stringify(body)}:{})});const data=await res.json();if(!res.ok||data.success===false)throw new Error('Cloudflare '+res.status+': '+JSON.stringify(data.errors||data));return data.result;}
const script=config.name;
const existing=await call('/workers/scripts');if(existing.some(x=>x.id===script)&&!process.argv.includes('--update'))throw new Error('Worker já existe. Use --update somente para atualizar este projeto.');
const manifest={},byHash=new Map(),mime={'.html':'text/html','.css':'text/css','.js':'application/javascript','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'};
function walk(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())walk(file);else{const bytes=fs.readFileSync(file),hash=createHash('sha256').update(bytes).digest('hex').slice(0,32),url='/'+path.relative('dist',file).replaceAll('\\','/');manifest[url]={hash,size:bytes.length};byHash.set(hash,{bytes,mime:mime[path.extname(file)]||'application/octet-stream'});}}}walk('dist');
const upload=await call('/workers/scripts/'+script+'/assets-upload-session','POST',{manifest});let completion=upload.jwt;
for(const bucket of upload.buckets||[]){const form=new FormData();for(const hash of bucket){const file=byHash.get(hash);form.set(hash,new Blob([file.bytes.toString('base64')],{type:file.mime}),hash)}const result=await call('/workers/assets/upload?base64=true','POST',form,upload.jwt);if(result?.jwt)completion=result.jwt;}
const form=new FormData();form.set('metadata',new Blob([JSON.stringify({main_module:'worker.mjs',compatibility_date:config.compatibility_date,bindings:[{type:'assets',name:'ASSETS'},{type:'d1',name:'DB',id:config.d1_databases[0].database_id},...(config.r2_buckets||[]).map(r=>({type:'r2_bucket',name:r.binding,bucket_name:r.bucket_name}))],assets:{jwt:completion,config:{not_found_handling:'single-page-application',run_worker_first:['/api/*']}}})],{type:'application/json'}));
for(const name of ['worker.mjs','api.mjs','platform.mjs','security.mjs','schedule.mjs','media.mjs','pix.mjs'])form.set(name,new Blob([fs.readFileSync('server/'+name)],{type:'application/javascript+module'}),name);
await call('/workers/scripts/'+script,'PUT',form);console.log('Worker e arquivos publicados.');
let sub;try{sub=await call('/workers/subdomain')}catch(e){if(!e.message.includes('10007'))throw e;sub={}};if(!sub.subdomain)sub=await call('/workers/subdomain','PUT',{subdomain:'comanda-facil-'+account.slice(0,8)});
await call('/workers/scripts/'+script+'/subdomain','POST',{enabled:true,previews_enabled:false});
const url='https://'+script+'.'+sub.subdomain+'.workers.dev';fs.mkdirSync('.data',{recursive:true});fs.writeFileSync('.data/deployed-url.txt',url);console.log('URL: '+url);
