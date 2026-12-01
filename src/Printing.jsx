// Impressão de comandas e pré-contas em impressoras térmicas (58 mm ou 80 mm) ou comuns.
// Usa um iframe oculto, então não interfere no layout do painel.
// Para imprimir sem a janela de confirmação, abra o Chrome/Edge do posto da cozinha com --kiosk-printing.
const money=n=>(Number(n||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const time=v=>new Date(v||Date.now()).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});

export const paperWidth=()=>{try{return localStorage.getItem('cf:paper')||'80'}catch{return '80'}};
export function setPaperWidth(v){try{localStorage.setItem('cf:paper',v)}catch{}}

const css=width=>`@page{size:${width}mm auto;margin:0}*{box-sizing:border-box}body{margin:0;padding:3mm;width:${width}mm;font:13px/1.35 "Courier New",monospace;color:#000}
h1{font-size:${width==='58'?17:20}px;margin:0 0 2px;text-align:center}h2{font-size:15px;margin:6px 0;text-align:center}.c{text-align:center}.big{font-size:${width==='58'?22:26}px;font-weight:700;text-align:center;margin:4px 0}
hr{border:0;border-top:1px dashed #000;margin:6px 0}.row{display:flex;justify-content:space-between;gap:6px}.item{margin:6px 0}.item b{font-size:15px}.opt{padding-left:14px}.note{padding:2px 4px;margin:3px 0 0 14px;border:1px solid #000;font-weight:700}
.total{font-size:16px;font-weight:700}.qr{display:block;margin:6px auto;width:${width==='58'?40:52}mm}.small{font-size:11px}`;

function print(html){
 const frame=document.createElement('iframe');frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
 document.body.appendChild(frame);const doc=frame.contentDocument;doc.open();doc.write(html);doc.close();
 const done=()=>setTimeout(()=>frame.remove(),1500);
 const go=()=>{try{frame.contentWindow.focus();frame.contentWindow.print()}finally{done()}};
 const imgs=[...doc.images];if(!imgs.length)setTimeout(go,50);else Promise.all(imgs.map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r}))).then(go);
}

const page=(title,body)=>`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${css(paperWidth())}</style></head><body>${body}</body></html>`;

// Comanda da cozinha: letras grandes, observações destacadas, sem preços.
export function printOrder(order,restaurantName=''){
 const items=order.items.map(i=>`<div class="item"><b>${i.qty}x ${esc(i.name)}</b>${i.options?.length?`<div class="opt">${i.options.map(esc).join('<br>')}</div>`:''}${i.note?`<div class="note">OBS: ${esc(i.note)}</div>`:''}</div>`).join('');
 print(page('Comanda',`<h1>${esc(restaurantName)}</h1><div class="c small">COMANDA DE PRODUÇÃO</div><hr><div class="big">MESA ${esc(order.table_name)}</div><div class="row"><span>#${esc(order.id.slice(0,6).toUpperCase())}</span><span>${time(order.created)}</span></div><div>Cliente: ${esc(order.customer)}</div><hr>${items}<hr><div class="c small">Impresso ${time()}</div>`));
}

// Pré-conta para entregar na mesa, com QR Pix quando configurado.
export function printBill({restaurantName,table,orders,subtotal,discount=0,pixImage}){
 const valid=orders.filter(o=>o.status!=='cancelled');
 const people=[...new Set(valid.map(o=>o.customer))];
 const lines=people.map(p=>{const mine=valid.filter(o=>o.customer===p);const sum=mine.reduce((s,o)=>s+o.total,0);return `<div class="item"><b>${esc(p)}</b>${mine.flatMap(o=>o.items).map(i=>`<div class="row opt"><span>${i.qty}x ${esc(i.name)}</span><span>${money(i.qty*i.unit)}</span></div>`).join('')}<div class="row"><span>Subtotal</span><span>${money(sum)}</span></div></div>`}).join('<hr>');
 const total=subtotal-discount;
 print(page('Conta',`<h1>${esc(restaurantName)}</h1><div class="c small">CONFERÊNCIA DE CONSUMO</div><hr><div class="big">MESA ${esc(table)}</div><div class="c small">${time()}</div><hr>${lines||'<div class="c">Sem consumo</div>'}<hr><div class="row"><span>Consumo</span><span>${money(subtotal)}</span></div>${discount?`<div class="row"><span>Desconto</span><span>- ${money(discount)}</span></div>`:''}<div class="row total"><span>TOTAL</span><span>${money(total)}</span></div>${pixImage?`<hr><div class="c"><b>Pague com Pix</b></div><img class="qr" src="${pixImage}" alt="QR Pix"><div class="c small">Abra o app do banco e leia o QR Code.</div>`:''}<hr><div class="c small">Não é documento fiscal.</div>`));
}
