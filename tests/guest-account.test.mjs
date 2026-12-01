import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {database} from '../server/db.mjs';
import {api} from '../server/api.mjs';
import {hashPassword} from '../server/security.mjs';

async function fixture(){
 const DB=database(':memory:');
 for(const name of ['0001','0002','0003','0004','0005','0006','0007','0008'])DB.exec(fs.readFileSync(new URL(`../server/migrations/${name}.sql`,import.meta.url),'utf8'));
 await DB.prepare("INSERT INTO restaurants(id,name,slug,logo,hours_mode,override_until) VALUES('r','Teste isolado','r','/logo.png','open',?)").bind(Date.now()+3600000).run();
 await DB.prepare("INSERT INTO subscriptions(restaurant_id,status,starts,expires,reference) VALUES('r','active','2020-01-01','2030-01-01','test')").run();
 await DB.prepare("INSERT INTO users(id,restaurant_id,email,name,role,password) VALUES('u','r','qa@example.test','Caixa','admin',?)").bind(await hashPassword('TestOnlyPassword123!')).run();
 await DB.prepare("INSERT INTO tables(id,restaurant_id,name,qr) VALUES('t','r','1','qr')").run();
 await DB.prepare("INSERT INTO products(id,restaurant_id,name,category,price,version) VALUES('p','r','Item','Pratos',1200,'1')").run();
 function client(){return {cookie:'',async call(path,body){
  const response=await api(new Request('https://app.test/api'+path,{method:body?'POST':'GET',headers:{cookie:this.cookie,...(body?{'content-type':'application/json',origin:'https://app.test'}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB});
  if(response.headers.has('set-cookie'))this.cookie=response.headers.get('set-cookie').split(';')[0];
  return {status:response.status,data:await response.json()};
 }}}
 const admin=client();await admin.call('/login',{email:'qa@example.test',password:'TestOnlyPassword123!'});
 const first=client(),second=client();await first.call('/join',{qr:'qr',name:'Primeiro'});await second.call('/join',{qr:'qr',name:'Segundo'});
 return {DB,admin,first,second,client};
}
const order=(idem,qty=1)=>({idem,items:[{product_id:'p',qty,unit:1200,options:[]}],expected_total:1200*qty});

test('Chamados confirmados são únicos por tipo e persistem no resumo durante a conferência',async()=>{
 const{DB,admin,first,second}=await fixture();
 try{
  const calls=await Promise.all([first.call('/guest/call',{kind:'waiter'}),second.call('/guest/call',{kind:'waiter'})]);
  assert(calls.every(c=>c.status===200));assert.equal(calls[0].data.call.id,calls[1].data.call.id);
  const bill=await first.call('/guest/call',{kind:'bill'});
  let state=(await first.call('/guest/state')).data;
  assert.equal(state.account.calls.length,2);
  const visit=state.participant.visit_id;
  await admin.call('/calls/done',{id:calls[0].data.call.id});
  state=(await first.call('/guest/state')).data;
  assert.equal(state.account.calls.find(c=>c.kind==='waiter').done,1);
  assert.equal(state.account.calls.find(c=>c.kind==='bill').done,0);
  const repeated=await first.call('/guest/call',{kind:'waiter'});assert.notEqual(repeated.data.call.id,calls[0].data.call.id);
  await admin.call('/visits/lock',{visit_id:visit,locked:true});
  const locked=await first.call('/guest/state');assert.equal(locked.status,200);assert.equal(locked.data.account.locked,true);
  assert.equal(locked.data.account.calls.find(c=>c.kind==='bill').id,bill.data.call.id);
  assert.equal((await first.call('/guest/order',order('locked'))).status,409);
  await admin.call('/visits/lock',{visit_id:visit,locked:false});
  assert.equal((await first.call('/guest/state')).data.account.locked,false);
 }finally{DB.close()}
});

test('Conta encerrada mantém resumo privado e desconto correto, sem permitir novas ações',async()=>{
 const{DB,admin,first,second,client}=await fixture();
 try{
  const one=await first.call('/guest/order',order('one')),two=await second.call('/guest/order',order('two',2));
  const cancelled=await first.call('/guest/order',order('cancel'));
  await admin.call('/orders/status',{id:cancelled.data.id,status:'cancelled',reason:'Teste isolado'});
  for(const id of [one.data.id,two.data.id])for(const status of ['accepted','preparing','ready','delivered'])assert.equal((await admin.call('/orders/status',{id,status})).status,200);
  let state=(await first.call('/guest/state')).data;
  assert.equal(state.account.total,3600);assert.equal(state.orders.length,2);assert(!state.orders.some(o=>o.id===two.data.id));
  assert.equal((await first.call('/guest/receipt')).status,401);
  await admin.call('/visits/lock',{visit_id:state.participant.visit_id,locked:true});
  assert.equal((await admin.call('/visits/close',{visit_id:state.participant.visit_id,expected_total:3600,discount:600,reason:'Teste',method:'pix'})).status,200);
  const receipt=await first.call('/guest/receipt');
  assert.equal(receipt.status,200);assert.equal(receipt.data.account.status,'closed');
  assert.equal(receipt.data.account.total,3000);assert.equal(receipt.data.account.discount,600);assert.equal(receipt.data.orders.length,2);
  assert(!receipt.data.orders.some(o=>o.id===two.data.id));
  assert.equal((await first.call('/guest/state')).status,401);
  assert.equal((await first.call('/guest/call',{kind:'bill'})).status,401);
  assert.equal((await first.call('/guest/order',order('after'))).status,401);
  assert.equal((await client().call('/guest/receipt')).status,401);
  const next=client();await next.call('/join',{qr:'qr',name:'Nova visita'});
  assert.equal((await next.call('/guest/state')).data.account.total,0);
  assert.equal((await next.call('/guest/receipt')).status,401);
  assert.equal((await first.call('/guest/receipt')).data.account.total,3000);
  await DB.prepare('UPDATE participants SET blocked=1 WHERE id=?').bind(state.participant.id).run();
  assert.equal((await first.call('/guest/receipt')).status,401);
  await DB.prepare("UPDATE visits SET closed='2020-01-01T00:00:00.000Z' WHERE id=?").bind(state.participant.visit_id).run();
  assert.equal((await second.call('/guest/receipt')).status,401);
 }finally{DB.close()}
});
