import React,{useEffect,useState} from 'react';
import {Clock,Printer,ChevronDown,X,ChefHat,BellRing,Check,ArrowRight} from 'lucide-react';
import {printOrder} from './Printing.jsx';

// Quadro da cozinha: três colunas, um botão por pedido, letras grandes.
const minutes=v=>Math.max(0,Math.floor((Date.now()-Date.parse(v))/60000));
const COLUMNS=[
 {id:'new',title:'Novos',hint:'Chegaram agora',statuses:['sent'],icon:BellRing},
 {id:'cooking',title:'Preparando',hint:'Na chapa',statuses:['accepted','preparing'],icon:ChefHat},
 {id:'ready',title:'Prontos',hint:'Esperando o garçom',statuses:['ready'],icon:Check},
];

function Ticket({o,role,restaurant,onAction,busy}){
 const[cancel,setCancel]=useState(false),[reason,setReason]=useState('');
 const m=minutes(o.created),tone=m>=20?'late':m>=10?'warn':'';
 const canCancel=role==='admin'||(role==='cashier'&&o.status==='sent');
 let action=null;
 if(o.status==='sent')action={label:'Começar preparo',steps:['accepted','preparing'],cls:'primary'};
 else if(o.status==='accepted')action={label:'Começar preparo',steps:['preparing'],cls:'primary'};
 else if(o.status==='preparing')action={label:'Pedido pronto',steps:['ready'],cls:'dark'};
 else if(o.status==='ready'&&role!=='kitchen')action={label:'Entregue na mesa',steps:['delivered'],cls:'dark'};
 return <article className={'kt '+o.status}>
  <header><div className="kt-table">Mesa <b>{o.table_name}</b></div><span className={'kt-time '+tone}><Clock size={14}/>{m<1?'agora':m+' min'}</span></header>
  <div className="kt-who">{o.customer}</div>
  <ul className="kt-items">{o.items.map((i,n)=><li key={n}><b>{i.qty}</b><div><span>{i.name}</span>{i.options?.length>0&&<small>{i.options.join(' · ')}</small>}{i.note&&<em>{i.note}</em>}</div></li>)}</ul>
  {cancel?<form className="ts-reason" onSubmit={e=>{e.preventDefault();onAction(['cancelled'],reason)}}><label>Motivo do cancelamento<input autoFocus required maxLength={300} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Ex.: acabou o ingrediente"/></label><div><button type="button" className="btn" onClick={()=>setCancel(false)}>Voltar</button><button className="btn danger" disabled={busy}>Cancelar pedido</button></div></form>
  :<footer>
   {action?<button className={'btn kt-main '+action.cls} disabled={busy} onClick={()=>onAction(action.steps)}>{busy?'Salvando…':<>{action.label}<ArrowRight size={18}/></>}</button>:<span className="kt-wait">Aguardando o garçom levar</span>}
   <button className="btn ts-icon" title="Imprimir comanda" aria-label="Imprimir comanda" onClick={()=>printOrder(o,restaurant)}><Printer size={18}/></button>
   {canCancel&&<details className="ts-more"><summary className="btn ts-icon" aria-label="Mais opções"><ChevronDown size={18}/></summary><div><button onClick={e=>{e.currentTarget.closest('details').open=false;setCancel(true)}}><X size={15}/> Cancelar pedido</button></div></details>}
  </footer>}
 </article>;
}

export default function KitchenBoard({orders,role,restaurant,run,api}){
 const[busy,setBusy]=useState(null),[error,setError]=useState(''),[tab,setTab]=useState('new'),[,tick]=useState(0);
 useEffect(()=>{const t=setInterval(()=>tick(n=>n+1),30000);return()=>clearInterval(t)},[]);
 const active=orders.filter(o=>!['delivered','cancelled'].includes(o.status)).sort((a,b)=>Date.parse(a.created)-Date.parse(b.created));
 async function act(o,steps,reason){
  if(busy)return;setBusy(o.id);setError('');
  try{for(const status of steps)await api('/orders/status',{id:o.id,status,...(reason?{reason}:{})});await run(async()=>{})}
  catch(e){setError(e.message);await run(async()=>{})}
  finally{setBusy(null)}
 }
 return <div className="kitchen">
  {error&&<p className="error-text" role="alert">{error}</p>}
  <div className="kitchen-tabs" role="tablist">{COLUMNS.map(c=>{const n=active.filter(o=>c.statuses.includes(o.status)).length;return <button key={c.id} role="tab" aria-selected={tab===c.id} className={'k-'+c.id+(tab===c.id?' selected':'')} onClick={()=>setTab(c.id)}>{c.title}<b>{n}</b></button>})}</div>
  <div className="kitchen-cols">{COLUMNS.map(c=>{const list=active.filter(o=>c.statuses.includes(o.status));const Icon=c.icon;return <section key={c.id} className={'kcol k-'+c.id+(tab===c.id?' current':'')}>
   <h2><Icon size={18}/>{c.title}<b>{list.length}</b><small>{c.hint}</small></h2>
   {list.length?list.map(o=><Ticket key={o.id} o={o} role={role} restaurant={restaurant} busy={busy===o.id} onAction={(steps,reason)=>act(o,steps,reason)}/>):<p className="kcol-empty">{c.id==='new'?'Nenhum pedido novo. Quando chegar, você ouve o alerta.':c.id==='cooking'?'Nada no preparo agora.':'Nenhum pedido esperando.'}</p>}
  </section>})}</div>
 </div>;
}
