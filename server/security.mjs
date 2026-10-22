const hex=buf=>Array.from(new Uint8Array(buf),b=>b.toString(16).padStart(2,'0')).join('');
export const token=()=>crypto.randomUUID()+crypto.randomUUID();
export const digest=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
export async function hashPassword(password,salt=crypto.randomUUID()) {const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);return salt+':'+hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:100000,hash:'SHA-256'},key,256));}
export async function verifyPassword(p,h){const got=await hashPassword(p,h.split(':')[0]);let diff=got.length^h.length;for(let i=0;i<h.length;i++)diff|=got.charCodeAt(i)^h.charCodeAt(i);return diff===0}
