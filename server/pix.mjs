// Pix "copia e cola" estático (BR Code / EMV), conforme o Manual de Padrões do Pix do Banco Central.
// Não confirma pagamento: o caixa continua conferindo o recebimento antes de encerrar a conta.

const ascii=(value,max)=>String(value||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9 .,\-]/g,'').replace(/\s+/g,' ').trim().toUpperCase().slice(0,max);
const field=(id,value)=>id+String(value.length).padStart(2,'0')+value;

export function crc16(payload){
 let crc=0xFFFF;
 for(let i=0;i<payload.length;i++){
  crc^=payload.charCodeAt(i)<<8;
  for(let bit=0;bit<8;bit++)crc=crc&0x8000?((crc<<1)^0x1021)&0xFFFF:(crc<<1)&0xFFFF;
 }
 return crc.toString(16).toUpperCase().padStart(4,'0');
}

const digits=v=>String(v||'').replace(/\D/g,'');
function validCpf(c){if(!/^\d{11}$/.test(c)||/^(\d)\1+$/.test(c))return false;for(const n of [9,10]){let s=0;for(let i=0;i<n;i++)s+=Number(c[i])*(n+1-i);if((s*10%11)%10!==Number(c[n]))return false}return true}
function validCnpj(c){if(!/^\d{14}$/.test(c)||/^(\d)\1+$/.test(c))return false;for(const n of [12,13]){const w=n===12?[5,4,3,2,9,8,7,6,5,4,3,2]:[6,5,4,3,2,9,8,7,6,5,4,3,2];const s=w.reduce((sum,x,i)=>sum+x*Number(c[i]),0)%11;if((s<2?0:11-s)!==Number(c[n]))return false}return true}

// Normaliza a chave conforme o tipo escolhido. Lança erro com mensagem amigável.
export function normalizePixKey(type,raw){
 const v=String(raw||'').trim();
 if(type==='cpf'){const c=digits(v);if(!validCpf(c))throw new Error('CPF inválido para a chave Pix.');return c}
 if(type==='cnpj'){const c=digits(v);if(!validCnpj(c))throw new Error('CNPJ inválido para a chave Pix.');return c}
 if(type==='phone'){let c=digits(v);if(c.length===10||c.length===11)c='55'+c;if(!/^55\d{10,11}$/.test(c))throw new Error('Celular inválido. Use DDD + número.');return '+'+c}
 if(type==='email'){const c=v.toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)||c.length>77)throw new Error('E-mail inválido para a chave Pix.');return c}
 if(type==='random'){const c=v.toLowerCase();if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(c))throw new Error('Chave aleatória inválida. Copie exatamente como aparece no banco.');return c}
 throw new Error('Escolha o tipo da chave Pix.');
}

export function pixPayload({key,name,city,amount,txid}){
 if(!key)return '';
 const merchant=field('00','br.gov.bcb.pix')+field('01',key);
 const id=(String(txid||'').replace(/[^A-Za-z0-9]/g,'').slice(0,25))||'***';
 let payload=field('00','01')+field('26',merchant)+field('52','0000')+field('53','986');
 if(Number.isSafeInteger(amount)&&amount>0)payload+=field('54',(amount/100).toFixed(2));
 payload+=field('58','BR')+field('59',ascii(name,25)||'RESTAURANTE')+field('60',ascii(city,15)||'BRASIL')+field('62',field('05',id))+'6304';
 return payload+crc16(payload);
}
