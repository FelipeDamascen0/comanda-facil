import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {database} from '../server/db.mjs';import {api} from '../server/api.mjs';import {hashPassword} from '../server/security.mjs';
import {crc16,pixPayload,normalizePixKey} from '../server/pix.mjs';

test('Pix: CRC do exemplo oficial, normalização de chaves e valor no payload',()=>{
 const sample='00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***6304';
 assert.equal(crc16(sample),'1D3D');
 assert.equal(normalizePixKey('phone','(11) 98765-4321'),'+5511987654321');
 assert.equal(normalizePixKey('cpf','529.982.247-25'),'52998224725');
 assert.throws(()=>normalizePixKey('cpf','111.111.111-11'));
 assert.equal(normalizePixKey('email','Caixa@Bar.com.br'),'caixa@bar.com.br');
 const p=pixPayload({key:'caixa@bar.com.br',name:'Bar do Zé Ação',city:'São Paulo',amount:12350,txid:'MESA 07'});
 assert.match(p,/5406123\.50/);assert.match(p,/5914BAR DO ZE ACAO/);assert.match(p,/6009SAO PAULO/);assert.match(p,/0506MESA07/);
 assert.equal(p.slice(-4),crc16(p.slice(0,-4)));
});

async function setup(env={}){
 const DB=database(':memory:');for(const f of ['0001','0002','0003','0004','0005','0006','0007','0008'])DB.exec(fs.readFileSync(new URL(`../server/migrations/${f}.sql`,import.meta.url),'utf8'));
 const password=await hashPassword('TestingSecure!123');
 for(const r of ['a','b']){await DB.prepare('INSERT INTO restaurants(id,name,slug) VALUES(?,?,?)').bind(r,'Casa '+r,r).run();await DB.prepare("INSERT INTO subscriptions(restaurant_id,status,starts,expires,reference) VALUES(?,'active','2020-01-01','2030-01-01','t')").bind(r).run();for(const role of ['admin','cashier','kitchen'])await DB.prepare('INSERT INTO users(id,restaurant_id,name,email,role,password) VALUES(?,?,?,?,?,?)').bind(r+role,r,role,role+'@'+r+'.test',role,password).run();}
 const client=()=>({cookies:{},async call(path,body){const r=await api(new Request('http://local/api'+path,{method:body?'POST':'GET',headers:{cookie:Object.entries(this.cookies).map(([k,v])=>k+'='+v).join('; '),...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB,...env});const c=r.headers.get('set-cookie');if(c){const [k,v]=c.split(';')[0].split('=');this.cookies[k]=v}return {status:r.status,data:r.headers.get('content-type')?.includes('json')?await r.json():r}}});
 return {DB,client};
}

test('PIN da equipe só funciona em aparelho autorizado, isolado por restaurante',async()=>{
 const {client}=await setup();const admin=client(),device=client(),stranger=client(),otherAdmin=client();
 assert.equal((await admin.call('/login',{email:'admin@a.test',password:'TestingSecure!123'})).status,200);
 const pin=(await admin.call('/users/pin',{id:'acashier'})).data.pin;assert.match(pin,/^\d{6}$/);
 assert.equal((await admin.call('/users/pin',{id:'aadmin'})).status,400,'admin não recebe PIN');
 await otherAdmin.call('/login',{email:'admin@b.test',password:'TestingSecure!123'});
 assert.equal((await otherAdmin.call('/users/pin',{id:'acashier'})).status,404,'outro restaurante não gera PIN');
 assert.equal((await stranger.call('/login-pin',{pin})).status,403,'aparelho não autorizado');
 device.cookies.staff=admin.cookies.staff;assert.equal((await device.call('/devices/trust',{name:'Tablet cozinha'})).status,200);
 delete device.cookies.staff;assert.equal((await device.call('/device')).data.trusted,true);
 assert.equal((await device.call('/login-pin',{pin:pin==='123456'?'654321':'123456'})).status,401);
 assert.equal((await device.call('/login-pin',{pin})).status,200);
 const st=await device.call('/state');assert.equal(st.data.user.role,'cashier');
 const list=(await admin.call('/devices')).data;assert.equal(list.length,1);
 assert.equal((await admin.call('/devices/revoke',{id:list[0].id})).status,200);
 delete device.cookies.staff;assert.equal((await device.call('/login-pin',{pin})).status,403,'aparelho revogado');
});

test('Pix na conta do cliente, sinal de mudanças e fotos no R2',async()=>{
 const objects=new Map();const MEDIA={async put(k,v){objects.set(k,v)},async get(k){return objects.has(k)?{body:objects.get(k)}:null}};
 const {DB,client}=await setup({MEDIA});const admin=client(),guest=client();
 await admin.call('/login',{email:'admin@a.test',password:'TestingSecure!123'});
 assert.equal((await admin.call('/pix',{type:'cpf',key:'000.000.000-00',name:'Casa',city:'Recife'})).status,400);
 assert.equal((await admin.call('/pix',{type:'email',key:'caixa@casa.com.br',name:'Casa A',city:'Recife'})).status,200);
 const png=Buffer.from('89504E470D0A1A0A0000000D49484452','hex').toString('base64');
 const up=await admin.call('/media',{mime:'image/png',data:png});assert.equal(up.status,201);
 const row=await DB.prepare('SELECT storage,data FROM media').first();assert.equal(row.storage,'r2');assert.equal(row.data,'');assert.equal(objects.size,1);
 const img=await admin.call(up.data.url.replace('/api',''));assert.equal(img.status,200);
 await DB.prepare("UPDATE restaurants SET logo=?,hours_mode='open',override_until=? WHERE id='a'").bind(up.data.url,Date.now()+3600000).run();
 await DB.prepare("INSERT INTO products(id,restaurant_id,name,category,price,version,image) VALUES('p','a','Chopp','Bebidas',1200,'v1',?)").bind(up.data.url).run();
 const before=(await admin.call('/pulse')).data.rev;
 await admin.call('/tables',{name:'07'});const qr=(await DB.prepare('SELECT qr FROM tables').first()).qr;
 assert.ok((await admin.call('/pulse')).data.rev>before,'mesa nova muda o sinal');
 assert.equal((await guest.call('/join',{qr,name:'Ana'})).status,200);
 assert.equal((await guest.call('/guest/order',{idem:'x',items:[{product_id:'p',qty:2,options:[]}],expected_total:2400})).status,201);
 const account=(await guest.call('/guest/state')).data.account;
 assert.match(account.pix,/caixa@casa\.com\.br/);assert.match(account.pix,/540524\.00/);
 const kitchen=client();await kitchen.call('/login',{email:'kitchen@a.test',password:'TestingSecure!123'});
 assert.equal((await kitchen.call('/pix',{clear:true})).status,403);
});

test('Cliente escolhe a forma de pagamento ao pedir a conta e a equipe vê',async()=>{
 const {DB,client}=await setup();const admin=client(),guest=client();
 await admin.call('/login',{email:'admin@a.test',password:'TestingSecure!123'});
 await DB.prepare("INSERT INTO media(id,restaurant_id,mime,data,bytes) VALUES('m','a','image/png','iVBORw0KGgo=',8)").run();
 await DB.prepare("UPDATE restaurants SET logo='/api/media/m',hours_mode='open',override_until=? WHERE id='a'").bind(Date.now()+3600000).run();
 await admin.call('/tables',{name:'05'});const qr=(await DB.prepare('SELECT qr FROM tables').first()).qr;
 await guest.call('/join',{qr,name:'Lia'});
 assert.equal((await guest.call('/guest/call',{kind:'bill',method:'cheque'})).status,400);
 const first=await guest.call('/guest/call',{kind:'bill',method:'card'});assert.equal(first.data.call.pay_method,'card');
 const changed=await guest.call('/guest/call',{kind:'bill',method:'cash'});assert.equal(changed.data.call.id,first.data.call.id,'mesmo chamado');assert.equal(changed.data.call.pay_method,'cash');
 const st=(await admin.call('/state')).data;assert.equal(st.calls.filter(c=>c.kind==='bill').length,1);assert.equal(st.calls[0].pay_method,'cash');
 assert.equal((await guest.call('/guest/state')).data.account.calls.find(c=>c.kind==='bill').pay_method,'cash');
 assert.equal((await guest.call('/guest/call',{kind:'waiter',method:'pix'})).data.call.pay_method,'','garçom não guarda forma de pagamento');
});

test('Conta dividida: pagamentos parciais, sem pagar a mais, fecha só quando quitada',async()=>{
 const {DB,client}=await setup();const admin=client(),cashier=client(),other=client(),ana=client(),bia=client();
 await admin.call('/login',{email:'admin@a.test',password:'TestingSecure!123'});await cashier.call('/login',{email:'cashier@a.test',password:'TestingSecure!123'});await other.call('/login',{email:'admin@b.test',password:'TestingSecure!123'});
 await DB.prepare("INSERT INTO media(id,restaurant_id,mime,data,bytes) VALUES('m','a','image/png','iVBORw0KGgo=',8)").run();
 await DB.prepare("UPDATE restaurants SET logo='/api/media/m',hours_mode='open',override_until=?,pix_key='caixa@casa.com.br',pix_name='Casa',pix_city='Recife' WHERE id='a'").bind(Date.now()+3600000).run();
 await DB.prepare("INSERT INTO products(id,restaurant_id,name,category,price,version,image) VALUES('p','a','Prato','Pratos',3000,'v1','/api/media/m')").run();
 await admin.call('/tables',{name:'09'});const qr=(await DB.prepare('SELECT qr FROM tables').first()).qr;
 await ana.call('/join',{qr,name:'Ana'});await bia.call('/join',{qr,name:'Bia'});
 await ana.call('/guest/order',{idem:'a',items:[{product_id:'p',qty:2,options:[]}],expected_total:6000});
 await bia.call('/guest/order',{idem:'b',items:[{product_id:'p',qty:1,options:[]}],expected_total:3000});
 const st=(await admin.call('/state')).data;const t=st.tables.find(x=>x.name==='09');for(const o of st.orders)for(const s of ['accepted','preparing','ready','delivered'])await admin.call('/orders/status',{id:o.id,status:s});
 assert.equal((await other.call('/visits/payments',{visit_id:t.visit_id,amount:1000,method:'pix'})).status,409,'outro restaurante não registra');
 assert.equal((await cashier.call('/visits/payments',{visit_id:t.visit_id,amount:9001,method:'card'})).status,409,'não aceita pagar a mais');
 assert.equal((await cashier.call('/visits/payments',{visit_id:t.visit_id,amount:6000,method:'pix',payer:'Ana'})).status,201);
 assert.equal((await DB.prepare('SELECT checkout_locked l FROM visits WHERE id=?').bind(t.visit_id).first()).l,1,'pausa pedidos ao receber');
 assert.equal((await bia.call('/guest/order',{idem:'c',items:[{product_id:'p',qty:1,options:[]}],expected_total:3000})).status,409);
 const acc=(await bia.call('/guest/state')).data.account;assert.equal(acc.paid,6000);assert.equal(acc.remaining,3000);assert.match(acc.pix,/54043000\.00|540530\.00/);
 assert.equal((await cashier.call('/visits/close',{visit_id:t.visit_id,expected_total:9000})).status,409,'falta receber');
 assert.equal((await cashier.call('/visits/discount',{visit_id:t.visit_id,discount:500,reason:'cortesia'})).status,403,'desconto só admin');
 assert.equal((await admin.call('/visits/discount',{visit_id:t.visit_id,discount:3001,reason:'x'})).status,409,'desconto maior que o restante');
 assert.equal((await admin.call('/visits/discount',{visit_id:t.visit_id,discount:500,reason:'cortesia'})).status,200);
 const pay=await cashier.call('/visits/payments',{visit_id:t.visit_id,amount:2500,method:'cash',payer:'Bia',cash_given:5000});assert.equal(pay.status,201);
 const ids=(await admin.call('/state')).data.payments.map(p=>p.id);assert.equal(ids.length,2);
 const close=await cashier.call('/visits/close',{visit_id:t.visit_id,expected_total:9000});assert.equal(close.status,200,JSON.stringify(close.data));
 const v=await DB.prepare('SELECT status,method,discount FROM visits WHERE id=?').bind(t.visit_id).first();assert.deepEqual({...v},{status:'closed',method:'mixed',discount:500});
 assert.equal((await DB.prepare('SELECT amount FROM payments WHERE visit_id=?').bind(t.visit_id).first()).amount,8500);
 assert.equal((await cashier.call('/visits/payments/remove',{id:ids[0]})).status,404,'conta encerrada não desfaz');
});
