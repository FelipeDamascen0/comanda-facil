import React,{useState} from 'react';
import {Bell,Receipt,Clock,ArrowRight,Search,Check,Armchair} from 'lucide-react';
import {groupTables,filterTables} from './salon-model.mjs';
const money=n=>(Number(n||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const elapsed=value=>{const n=Math.max(0,Math.floor((Date.now()-Date.parse(value))/60000));return n<1?'agora':`${n} min`;};
const names={sent:'Novos',accepted:'Aceitos',preparing:'Em preparo',ready:'Prontos'};

export default function SalonBoard({data,run,api,Modal,OrderBoard,Bill}){
 const[filter,setFilter]=useState('all'),[query,setQuery]=useState(''),[selected,setSelected]=useState(null),[bill,setBill]=useState(null),[busy,setBusy]=useState(null);
 const groups=groupTables(data),visible=filterTables(groups,filter,query);
 const current=groups.find(g=>g.table.visit_id===selected),billTable=data.tables.find(t=>t.visit_id===bill);
 const filters=[['all','Ocupadas',groups.length],['calls','Chamados',groups.filter(g=>g.calls.length).length],['waiter','Atendente',groups.filter(g=>g.calls.some(c=>c.kind==='waiter')).length],['bill','Conta',groups.filter(g=>g.calls.some(c=>c.kind==='bill')).length],['sent','Novos',groups.filter(g=>g.counts.sent).length],['ready','Prontos',groups.filter(g=>g.counts.ready).length]];
 async function done(id){if(busy)return;setBusy(id);try{await run(()=>api('/calls/done',{id}))}finally{setBusy(null)}}
 const callList=(g)=>g.calls.length>0&&<div className="table-requests">{g.calls.map(c=><div className={'table-request '+c.kind} key={c.id}><div>{c.kind==='bill'?<Receipt size={18}/>:<Bell size={18}/>}<strong>{c.kind==='bill'?'Pediu a conta':'Chama atendente'}</strong><time dateTime={c.created}>{elapsed(c.created)}</time></div><div className="request-actions">{c.kind==='bill'&&<button className="btn" onClick={()=>{setSelected(null);setBill(g.table.visit_id)}}>Ver conta</button>}<button className="btn request-done" aria-label={`Concluir ${c.kind==='bill'?'conta':'chamado'} da mesa ${g.table.name}`} disabled={!!busy} onClick={()=>done(c.id)}><Check size={15}/>{busy===c.id?'Salvando…':'Atendido'}</button></div></div>)}</div>;
 return <section className="salon-board" aria-label="Atendimento por mesa">
  <div className="salon-toolbar"><div className="salon-filters" aria-label="Filtrar mesas">{filters.map(([id,name,count])=><button key={id} aria-pressed={filter===id} className={filter===id?'selected':''} onClick={()=>setFilter(id)}>{name}<b>{count}</b></button>)}</div><label className="search"><Search size={17}/><input aria-label="Buscar mesa ou cliente" placeholder="Mesa ou cliente" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
  <div className="salon-list-heading"><span>{visible.length} {visible.length===1?'mesa':'mesas'}</span><small>Chamados primeiro · mais antigos antes</small></div>
  {visible.length?<div className="salon-grid">{visible.map(g=><article className={'salon-table '+(g.calls.length?'needs-attention':'')} key={g.table.visit_id}>
    <div className="salon-table-head"><h2>Mesa {g.table.name}</h2><span>{g.table.checkout_locked?'Em conferência':`${g.table.guests} ${g.table.guests===1?'pessoa':'pessoas'}`}</span></div>
    {callList(g)}
    <div className="table-order-counts">{Object.entries(g.counts).filter(([,n])=>n).map(([status,n])=><button key={status} className={'count-'+status} onClick={()=>setSelected(g.table.visit_id)}>{n} {n===1?({sent:'Novo',accepted:'Aceito',preparing:'Em preparo',ready:'Pronto'}[status]):names[status]}</button>)}{!g.active.length&&<span className="muted">Sem pedidos em andamento</span>}</div>
    <div className="table-summary"><strong>{money(g.table.total)}</strong>{g.active.length>0&&<span><Clock size={14}/>{elapsed(g.active[0].created)}</span>}</div>
    <button className="btn dark w-full" onClick={()=>setSelected(g.table.visit_id)}>Ver pedidos <ArrowRight size={16}/></button>
  </article>)}</div>:<div className="salon-empty"><Armchair size={24}/><p>{query?'Nenhuma mesa encontrada.':filter==='all'?'Nenhuma mesa ocupada.':'Nenhuma mesa neste filtro.'}</p></div>}
  {selected&&<Modal className="table-detail" title={current?`Mesa ${current.table.name}`:'Mesa encerrada'} onClose={()=>setSelected(null)}>{current?<>{callList(current)}<div className="table-detail-summary"><span>{current.orders.length} pedidos · {money(current.table.total)}</span><button className="btn" onClick={()=>{setSelected(null);setBill(current.table.visit_id)}}>Ver conta <Receipt size={16}/></button></div><OrderBoard orders={current.orders} role={data.user.role} run={run} restaurant={data.restaurant.name} compact/></>:<p>A conta desta mesa foi encerrada.</p>}</Modal>}
  {bill&&<>{billTable?<Bill table={billTable} data={data} run={run} onClose={()=>setBill(null)}/>:<Modal title="Mesa encerrada" onClose={()=>setBill(null)}><p>A conta foi encerrada.</p></Modal>}</>}
 </section>;
}
