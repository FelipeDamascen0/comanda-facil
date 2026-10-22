import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groupTables,filterTables} from '../src/salon-model.mjs';
test('20 mesas: agrupa pedidos pela visita e preserva ambos os chamados com prioridade por espera',()=>{
 const tables=Array.from({length:20},(_,i)=>({id:`t${i}`,name:String(i+1),visit_id:`v${i}`,opened:'2026-10-19T15:00:00Z'}));
 const orders=tables.flatMap((t,i)=>['sent','preparing','ready'].map((status,j)=>({id:`o${i}-${j}`,visit_id:t.visit_id,status,customer:`Cliente ${i}`,created:`2026-10-19T15:0${j}:00Z`})));
 const calls=tables.map((t,i)=>({id:`c${i}`,visit_id:t.visit_id,kind:i%2?'bill':'waiter',created:`2026-10-19T15:${String(i).padStart(2,'0')}:00Z`,done:0}));
 calls.push({id:'second',visit_id:'v0',kind:'bill',created:'2026-10-19T15:30:00Z',done:0});
 const groups=groupTables({tables,orders,calls});assert.equal(groups.length,20);assert.equal(groups[0].table.visit_id,'v0');assert.equal(groups[0].calls.length,2);assert.equal(groups[0].orders.length,3);assert.deepEqual(groups[0].counts,{sent:1,accepted:0,preparing:1,ready:1});
 assert.equal(filterTables(groups,'bill').length,11);assert.equal(filterTables(groups,'waiter').length,10);assert.equal(filterTables(groups,'calls').length,20);assert.equal(filterTables(groups,'ready').length,20);assert.equal(filterTables(groups,'all','Cliente 19').length,1);
 calls[0].done=1;const updated=groupTables({tables,orders,calls});assert.equal(updated[0].table.visit_id,'v1');assert.equal(updated.find(g=>g.table.visit_id==='v0').calls[0].kind,'bill');
});
test('Mesas vazias, visitas anteriores e pedidos finalizados não poluem a fila ativa',()=>{
 const tables=[{id:'t',name:'1',visit_id:'new'},{id:'free',name:'2',visit_id:null}];
 const orders=[{id:'old',visit_id:'old',status:'sent'},{id:'done',visit_id:'new',status:'delivered'},{id:'cancel',visit_id:'new',status:'cancelled'}];
 const groups=groupTables({tables,orders,calls:[{id:'oldcall',visit_id:'old',kind:'bill'}]});assert.equal(groups.length,1);assert.equal(groups[0].orders.length,2);assert.equal(groups[0].active.length,0);assert.equal(groups[0].calls.length,0);assert.equal(filterTables(groups,'sent').length,0);
});
