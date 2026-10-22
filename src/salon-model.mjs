export const activeOrder = order => !['delivered','cancelled'].includes(order.status);
const timestamp = value => Date.parse(value) || 0;
export function groupTables({tables=[],orders=[],calls=[]}) {
  const groups = tables.filter(t=>t.visit_id).map(table=>{
    const items=orders.filter(o=>o.visit_id===table.visit_id);
    const active=items.filter(activeOrder);
    const pending=calls.filter(c=>c.visit_id===table.visit_id&&!c.done).sort((a,b)=>timestamp(a.created)-timestamp(b.created)||a.id.localeCompare(b.id));
    const counts=Object.fromEntries(['sent','accepted','preparing','ready'].map(s=>[s,active.filter(o=>o.status===s).length]));
    const attention=items.filter(o=>['sent','ready'].includes(o.status));
    const priority=pending.length?0:attention.length?1:2;
    const first=pending[0]?.created||(attention.length?attention:active).map(o=>o.created).sort()[0]||table.opened;
    return {table,orders:items,active,calls:pending,counts,priority,first};
  });
  return groups.sort((a,b)=>a.priority-b.priority||timestamp(a.first)-timestamp(b.first)||a.table.name.localeCompare(b.table.name,'pt-BR',{numeric:true}));
}
export function filterTables(groups,filter,query='') {
  const q=query.trim().toLocaleLowerCase('pt-BR');
  return groups.filter(g=>(filter==='all'||filter==='calls'&&g.calls.length||filter==='waiter'&&g.calls.some(c=>c.kind==='waiter')||filter==='bill'&&g.calls.some(c=>c.kind==='bill')||filter==='sent'&&g.counts.sent||filter==='ready'&&g.counts.ready)&&(!q||(`${g.table.name} ${g.orders.map(o=>o.customer).join(' ')}`).toLocaleLowerCase('pt-BR').includes(q)));
}
