export const MAX_IMAGE_BYTES=350000;
export function decodeImage(mime,data){
 if(!['image/jpeg','image/png','image/webp'].includes(mime)||typeof data!=='string'||data.length>Math.ceil(MAX_IMAGE_BYTES/3)*4||!data.length||!/^[A-Za-z0-9+/]*={0,2}$/.test(data))throw new Error('Envie uma foto JPG, PNG ou WebP de até 350 KB após otimização.');
 let raw;try{raw=Uint8Array.from(atob(data),x=>x.charCodeAt(0))}catch{throw new Error('Arquivo de imagem inválido.')}
 const starts=(bytes,offset=0)=>bytes.every((n,i)=>raw[offset+i]===n);
 const valid=mime==='image/jpeg'?starts([255,216,255]):mime==='image/png'?starts([137,80,78,71,13,10,26,10]):starts([82,73,70,70])&&starts([87,69,66,80],8);
 if(!valid||raw.length<12||raw.length>MAX_IMAGE_BYTES)throw new Error('O conteúdo não corresponde ao formato de imagem.');return raw;
}
export async function ownImage(db,path,tenant){if(typeof path!=='string'||!/^\/api\/media\/[a-f0-9-]{36}$/.test(path))return false;return !!await db.prepare('SELECT id FROM media WHERE id=? AND restaurant_id=?').bind(path.split('/').pop(),tenant).first()}
