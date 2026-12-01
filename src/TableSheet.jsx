import React,{useState} from 'react';
import {Bell,Receipt,Check,Clock,Printer,Users,ChevronDown,X,Ban,ArrowRight,UtensilsCrossed} from 'lucide-react';
import {printOrder} from './Printing.jsx';
import {STAFF_PAY,billTitle} from './pay-labels.mjs';

const money=n=>(Number(n||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const minutes=v=>Math.max(0,Math.floor((Date.now()-Date.parse(v))/60000));
const ago=v=>{const n=minutes(v);return n<1?'agora':n<60?`há ${n} min`:`há ${Math.floor(n/60)}h${String(n%60).padStart(2,'0')}`};
const plural=(n,one,many)=>`${n} ${n===1?one:many}`;
const STATUS={sent:'Novo',accepted:'Aceito',preparing:'Em preparo',ready:'Pronto para servir',delivered:'Entregue',cancelled:'Cancelado'};
const NEXT={sent:['accepted','Aceitar pedido'],accepted:['preparing','Iniciar preparo'],preparing:['ready','Marcar como pronto'],ready:['delivered','Confirmar entrega']};
const STEPS=['sent','accepted','preparing','ready','delivered'];

function Items({items}){
 return <ul className="ts-items">{items.map((i,n)=><li key={n}><b>{i.qty}×</b><div><span>{i.name}</span>{i.options?.length>0&&<small>{i.options.join(' · ')}</small>}{i.note&&<em>Obs.: {i.note}</em>}</div><strong>{money(i.qty*i.unit)}</strong></li>)}</ul>;
}

function ActiveOrder({o,role,restaurant,act,busy}){
 const[mode,setMode]=useState(null),[reason,setReason]=useState('');
 const next=NEXT[o.status],late=minutes(o.created)>=15;
 const canCancel=role==='admin'||(role==='cashier'&&o.status==='sent');
 return <article className={'ts-order is-'+o.status}>
  <header><div><strong>{o.customer}</strong><span className={late?'late':''}><Clock size={13}/>{ago(o.created)}</span></div><span className={'ts-pill '+o.status}>{STATUS[o.status]}</span></header>
  <div className="ts-steps" aria-hidden="true">{STEPS.slice(0,4).map((s,i)=><i key={s} className={STEPS.indexOf(o.status)>=i?'on':''}/>)}</div>
  <Items items={o.items}/>
  {mode?<form className="ts-reason" onSubmit={e=>{e.preventDefault();act(mode==='cancel'?{path:'/orders/status',body:{id:o.id,status:'cancelled',reason}}:{path:'/participants/block',body:{id:o.participant_id,reason}});}}>
   <label>{mode==='cancel'?'Por que cancelar este pedido?':`Bloquear ${o.customer}? Ele não poderá enviar novos pedidos.`}<input autoFocus required maxLength={300} value={reason} onChange={e=>setReason(e.target.value)} placeholder={mode==='cancel'?'Ex.: item acabou':'Ex.: pedido de trote'}/></label>
   <div><button type="button" className="btn" onClick={()=>{setMode(null);setReason('')}}>Voltar</button><button className="btn danger" disabled={busy}>{mode==='cancel'?'Cancelar pedido':'Bloquear'}</button></div>
  </form>:<footer>
   {next&&<button className={'btn ts-main '+(o.status==='sent'||o.status==='ready'?'primary':'dark')} disabled={busy} onClick={()=>act({path:'/orders/status',body:{id:o.id,status:next[0]}})}>{busy?'Salvando…':<>{next[1]}<ArrowRight size={17}/></>}</button>}
   <button className="btn ts-icon" title="Imprimir comanda" aria-label="Imprimir comanda" onClick={()=>printOrder(o,restaurant)}><Printer size={18}/></button>
   {(canCancel||o.status==='sent')&&<details className="ts-more"><summary className="btn ts-icon" aria-label="Mais opções"><ChevronDown size={18}/></summary><div>
    {canCancel&&<button onClick={e=>{e.currentTarget.closest('details').open=false;setMode('cancel')}}><X size={15}/> Cancelar pedido</button>}
    {o.status==='sent'&&<button onClick={e=>{e.currentTarget.closest('details').open=false;setMode('block')}}><Ban size={15}/> Bloquear cliente</button>}
   </div></details>}
  </footer>}
 </article>;
}

export default function TableSheet({group,role,restaurant,run,api,Modal,onClose,onBill,onCallDone,busyCall}){
 const[busy,setBusy]=useState(null),[error,setError]=useState('');
 if(!group)return <Modal title="Mesa encerrada" onClose={onClose}><p className="muted">A conta desta mesa já foi encerrada.</p></Modal>;
 const {table,orders,calls}=group;
 const active=orders.filter(o=>!['delivered','cancelled'].includes(o.status)).sort((a,b)=>Date.parse(a.created)-Date.parse(b.created));
 const finished=orders.filter(o=>['delivered','cancelled'].includes(o.status)).sort((a,b)=>Date.parse(b.created)-Date.parse(a.created));
 async function act(id,{path,body}){if(busy)return;setBusy(id);setError('');try{await api(path,body);await run(async()=>{})}catch(e){setError(e.message)}finally{setBusy(null)}}
 return <Modal className="table-sheet" title={`Mesa ${table.name}`} onClose={onClose}>
  <div className="ts-summary">
   <div className="ts-total"><small>Total da mesa</small><strong>{money(table.total)}</strong></div>
   <div><Users size={16}/><span>{plural(table.guests,'pessoa','pessoas')}</span></div>
   <div><Receipt size={16}/><span>{plural(orders.filter(o=>o.status!=='cancelled').length,'pedido','pedidos')}</span></div>
   {table.opened&&<div><Clock size={16}/><span>Aberta {ago(table.opened)}</span></div>}
   {table.checkout_locked?<span className="ts-pill locked">Conta em conferência</span>:null}
  </div>

  {calls.length>0&&<div className="ts-calls">{calls.map(c=><div key={c.id} className={'ts-call '+c.kind}>{c.kind==='bill'?<Receipt size={20}/>:<Bell size={20}/>}<div><strong>{c.kind==='bill'?billTitle(c):'Está chamando o garçom'}</strong><small>{c.kind==='bill'&&STAFF_PAY[c.pay_method]?STAFF_PAY[c.pay_method].todo+' · ':''}{ago(c.created)}</small></div>{c.kind==='bill'&&<button className="btn" onClick={onBill}>Abrir conta</button>}<button className="btn primary" disabled={!!busyCall} onClick={()=>onCallDone(c.id)}><Check size={16}/>{busyCall===c.id?'Salvando…':'Atendido'}</button></div>)}</div>}

  {error&&<p className="error-text" role="alert">{error}</p>}

  <section className="ts-section">
   <h3>Em andamento <span>{active.length}</span></h3>
   {active.length?<div className="ts-list">{active.map(o=><ActiveOrder key={o.id} o={o} role={role} restaurant={restaurant} busy={busy===o.id} act={req=>act(o.id,req)}/>)}</div>
   :<div className="ts-empty"><UtensilsCrossed size={22}/><p>{orders.length?'Tudo entregue nesta mesa. 👌':'Nenhum pedido ainda. Os pedidos feitos pelo QR Code aparecem aqui.'}</p></div>}
  </section>

  {finished.length>0&&<details className="ts-section ts-done" open={!active.length}>
   <summary><h3>Finalizados <span>{finished.length}</span></h3><ChevronDown size={18}/></summary>
   {finished.map(o=><div key={o.id} className={'ts-row '+(o.status==='cancelled'?'is-cancelled':'')}><div><strong>{o.customer}</strong><small>{o.items.map(i=>`${i.qty}× ${i.name}`).join(', ')}</small></div><span>{o.status==='cancelled'?'Cancelado':money(o.total)}</span></div>)}
  </details>}

  <div className="ts-footer"><button className="btn dark w-full" onClick={onBill}><Receipt size={18}/>{table.checkout_locked?'Continuar fechamento da conta':'Ver conta e fechar mesa'}</button></div>
 </Modal>;
}
