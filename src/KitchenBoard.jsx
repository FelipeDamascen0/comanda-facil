import React,{useEffect,useState} from 'react';
import {Clock,Printer,ChevronDown,X,ChefHat,BellRing,Check,ArrowRight,Flame} from 'lucide-react';
import {printOrder} from './Printing.jsx';

// Quadro da cozinha pensado para o pico: um cartão por mesa, cartões compactos,
// soma do que produzir e "Prontos" como lista curta (quem age ali é o garçom).
const minutes=v=>Math.max(0,Math.floor((Date.now()-Date.parse(v))/60000));
const since=v=>{const m=minutes(v);return m<1?'agora':m+' min'};
const tone=v=>{const m=minutes(v);return m>=20?'late':m>=10?'warn':''};
const COLUMNS=[
 {id:'new',title:'Novos',statuses:['sent'],icon:BellRing,empty:'Nenhum pedido novo. Quando chegar, você ouve o alerta.'},
 {id:'cooking',title:'Preparando',statuses:['accepted','preparing'],icon:ChefHat,empty:'Nada no preparo agora.'},
 {id:'ready',title:'Prontos',statuses:['ready'],icon:Check,empty:'Nenhum pedido esperando o garçom.'},
];
// Próximo passo de cada pedido, pelo ponto de vista de quem está usando o quadro.
const stepsFor=(o,role)=>o.status==='sent'?['accepted','preparing']:o.status==='accepted'?['preparing','ready']:o.status==='preparing'?['ready']:o.status==='ready'&&role!=='kitchen'?['delivered']:null;
const labelFor=o=>o.status==='sent'?'Começar':o.status==='ready'?'Entregue':'Pronto';
const groupLabel={new:'Começar preparo',cooking:'Pedido pronto',ready:'Entregue na mesa'};

function byTable(list){
 const map=new Map();
 for(const o of list){const k=o.visit_id;if(!map.has(k))map.set(k,{key:k,table:o.table_name,orders:[]});map.get(k).orders.push(o)}
 return [...map.values()].sort((a,b)=>Date.parse(a.orders[0].created)-Date.parse(b.orders[0].created));
}

function OrderTools({o,role,restaurant,onCancel}){
 const canCancel=role==='admin'||(role==='cashier'&&o.status==='sent');
 return <span className="kt-tools">
  <button className="kt-tool" title="Imprimir comanda" aria-label={'Imprimir pedido de '+o.customer} onClick={()=>printOrder(o,restaurant)}><Printer size={16}/></button>
  {canCancel&&<details className="ts-more"><summary className="kt-tool" aria-label="Mais opções"><ChevronDown size={16}/></summary><div><button onClick={e=>{e.currentTarget.closest('details').open=false;onCancel(o)}}><X size={15}/> Cancelar pedido</button></div></details>}
 </span>;
}

function TableCard({group,col,role,restaurant,act,busy,onCancel}){
 const {orders}=group,oldest=orders[0].created,multi=orders.length>1;
 const actionable=orders.filter(o=>stepsFor(o,role));
 return <article className={'kt k-'+col}>
  <header><div className="kt-table">Mesa <b>{group.table}</b>{multi&&<small>{orders.length} pedidos</small>}</div><span className={'kt-time '+tone(oldest)}><Clock size={13}/>{since(oldest)}</span></header>
  {orders.map(o=><section key={o.id} className="kt-order">
   <div className="kt-who"><span>{o.customer}{multi&&<> · {since(o.created)}</>}</span><OrderTools o={o} role={role} restaurant={restaurant} onCancel={onCancel}/></div>
   <ul className="kt-items">{o.items.map((i,n)=><li key={n}><b>{i.qty}</b><div><span>{i.name}</span>{i.options?.length>0&&<small>{i.options.join(' · ')}</small>}{i.note&&<em>{i.note}</em>}</div></li>)}</ul>
   {multi&&stepsFor(o,role)&&<button className="kt-mini" disabled={!!busy} onClick={()=>act([o])}>{labelFor(o)} só este <ArrowRight size={14}/></button>}
  </section>)}
  {actionable.length>0&&<button className={'btn kt-main '+(col==='new'?'primary':'dark')} disabled={!!busy} onClick={()=>act(actionable)}>{busy===actionable.map(o=>o.id).join()?'Salvando…':<>{groupLabel[col]}{multi?` (${actionable.length})`:''}<ArrowRight size={17}/></>}</button>}
 </article>;
}

function ReadyList({groups,role,act,busy}){
 return <ul className="k-ready-list">{groups.map(g=>{const items=g.orders.reduce((n,o)=>n+o.items.reduce((s,i)=>s+i.qty,0),0);return <li key={g.key}>
  <div><b>Mesa {g.table}</b><small>{[...new Set(g.orders.map(o=>o.customer))].join(', ')} · {items} {items===1?'item':'itens'}</small></div>
  <span className={'kt-time '+tone(g.orders[0].updated||g.orders[0].created)}><Clock size={13}/>{since(g.orders[0].updated||g.orders[0].created)}</span>
  {role!=='kitchen'&&<button className="btn" disabled={!!busy} onClick={()=>act(g.orders)}>Entregue</button>}
 </li>})}</ul>;
}

export default function KitchenBoard({orders,role,restaurant,run,api}){
 const[busy,setBusy]=useState(null),[error,setError]=useState(''),[tab,setTab]=useState('new'),[cancel,setCancel]=useState(null),[reason,setReason]=useState(''),[,tick]=useState(0);
 useEffect(()=>{const t=setInterval(()=>tick(n=>n+1),30000);return()=>clearInterval(t)},[]);
 const active=orders.filter(o=>!['delivered','cancelled'].includes(o.status)).sort((a,b)=>Date.parse(a.created)-Date.parse(b.created));
 const cols=Object.fromEntries(COLUMNS.map(c=>[c.id,active.filter(o=>c.statuses.includes(o.status))]));
 // Soma do que ainda precisa ser produzido (novos + em preparo).
 const todo={};for(const o of [...cols.new,...cols.cooking])for(const i of o.items)todo[i.name]=(todo[i.name]||0)+i.qty;
 const todoList=Object.entries(todo).sort((a,b)=>b[1]-a[1]);
 async function act(list,key){
  if(busy)return;setBusy(key||list.map(o=>o.id).join());setError('');
  try{for(const o of list)for(const status of stepsFor(o,role))await api('/orders/status',{id:o.id,status});await run(async()=>{})}
  catch(e){setError(e.message);await run(async()=>{})}
  finally{setBusy(null)}
 }
 async function doCancel(e){e.preventDefault();if(busy)return;setBusy('cancel');setError('');try{await api('/orders/status',{id:cancel.id,status:'cancelled',reason});setCancel(null);setReason('');await run(async()=>{})}catch(err){setError(err.message)}finally{setBusy(null)}}
 return <div className="kitchen">
  {todoList.length>0&&<div className="k-todo" aria-label="Produzir agora"><span><Flame size={16}/> Produzir agora</span>{todoList.map(([name,qty])=><b key={name}><i>{qty}×</i> {name}</b>)}</div>}
  {error&&<p className="error-text" role="alert">{error}</p>}
  {cancel&&<form className="ts-reason k-cancel" onSubmit={doCancel}><label>Cancelar o pedido de {cancel.customer} (Mesa {cancel.table_name})? Informe o motivo.<input autoFocus required maxLength={300} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Ex.: acabou o ingrediente"/></label><div><button type="button" className="btn" onClick={()=>{setCancel(null);setReason('')}}>Voltar</button><button className="btn danger" disabled={!!busy}>Cancelar pedido</button></div></form>}
  <div className="kitchen-tabs" role="tablist">{COLUMNS.map(c=><button key={c.id} role="tab" aria-selected={tab===c.id} className={'k-'+c.id+(tab===c.id?' selected':'')} onClick={()=>setTab(c.id)}>{c.title}<b>{byTable(cols[c.id]).length}</b></button>)}</div>
  <div className="kitchen-cols">{COLUMNS.map(c=>{const groups=byTable(cols[c.id]);const Icon=c.icon;return <section key={c.id} className={'kcol k-'+c.id+(tab===c.id?' current':'')}>
   <h2><Icon size={18}/>{c.title}<b title="Mesas">{groups.length}</b>{c.id==='new'&&cols.new.length>1&&<button className="k-all" disabled={!!busy} onClick={()=>act(cols.new,'all')}>{busy==='all'?'Salvando…':`Começar todos (${cols.new.length})`}</button>}</h2>
   {!groups.length?<p className="kcol-empty">{c.empty}</p>:c.id==='ready'?<ReadyList groups={groups} role={role} busy={busy} act={list=>act(list)}/>:<div className="kcol-grid">{groups.map(g=><TableCard key={g.key} group={g} col={c.id} role={role} restaurant={restaurant} busy={busy} act={list=>act(list)} onCancel={setCancel}/>)}</div>}
  </section>})}</div>
 </div>;
}
