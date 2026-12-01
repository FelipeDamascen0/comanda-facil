import React,{useRef,useState} from 'react';
import {requestJSON} from './Reliability.jsx';
import {Printer} from 'lucide-react';
import {pixPayload} from '../server/pix.mjs';
import PixBox,{pixImage} from './PixBox.jsx';
import {printBill} from './Printing.jsx';
const money=n=>(Number(n||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const labels={sent:'Novo pedido',accepted:'Aceito',preparing:'Em preparo',ready:'Pronto',delivered:'Entregue',cancelled:'Cancelado'};
export default function CashierBill({table,data,run,onClose,ui}){
 const{Modal,Button,Field}=ui;
 const[discount,setDiscount]=useState('0'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const gate=useRef(false);
 const orders=data.orders.filter(o=>o.visit_id===table.visit_id);
 const discountCents=Math.round(Number(discount)*100);
 const r=data.restaurant,due=table.total-(Number.isSafeInteger(discountCents)&&discountCents>=0?discountCents:0);
 const pix=r?.pix_key&&due>0?pixPayload({key:r.pix_key,name:r.pix_name,city:r.pix_city,amount:due,txid:'MESA'+table.name}):'';
 async function printPreBill(){printBill({restaurantName:r?.name||'',table:table.name,orders,subtotal:table.total,discount:due===table.total?0:discountCents,pixImage:pix?await pixImage(pix):''})}
 const canClose=!!table.checkout_locked&&orders.every(o=>['delivered','cancelled'].includes(o.status))&&Number.isSafeInteger(discountCents)&&discountCents>=0&&discountCents<=table.total;
 async function perform(path,body,finish=false){
  if(gate.current)return;gate.current=true;setBusy(true);setError('');
  try{await requestJSON('/api',path,body);await run(async()=>{});if(finish)onClose()}
  catch(e){setError(e.message)}
  finally{gate.current=false;setBusy(false)}
 }
 return <Modal className="table-detail" title={'Conta · Mesa '+table.name} onClose={()=>!busy&&onClose()}>
  <div className="checkout-status" role="status"><strong>{table.checkout_locked?'Conferência em andamento':'Conta aberta'}</strong><p>{table.checkout_locked?'Novos pedidos estão pausados. O cliente continua vendo o resumo no celular.':'Confira os itens abaixo. Bloqueie novos pedidos antes de confirmar o valor final.'}</p>
   <Button disabled={busy} onClick={()=>perform('/visits/lock',{visit_id:table.visit_id,locked:!table.checkout_locked})}>{busy?'Salvando…':table.checkout_locked?'Voltar ao atendimento':'Bloquear e conferir conta'}</Button>
  </div>
  <div className="cashier-itemized">{orders.length?orders.map(o=><section key={o.id} className={'account-order '+(o.status==='cancelled'?'is-cancelled':'')}>
   <div className="account-order-head"><strong>{o.customer}</strong><span>#{o.id.slice(0,6).toUpperCase()} · {labels[o.status]}</span></div>
   {o.items.map((item,index)=><div className="account-item" key={index}><div><strong>{item.qty}× {item.name}</strong>{item.options?.length>0&&<small>{item.options.join(', ')}</small>}{item.note&&<small>{item.note}</small>}<small>{money(item.unit)} por unidade</small></div><strong>{o.status==='cancelled'?<s>{money(item.qty*item.unit)}</s>:money(item.qty*item.unit)}</strong></div>)}
   <div className="order-subtotal"><span>{o.status==='cancelled'?'Cancelado · não cobrado':'Subtotal do pedido'}</span><strong>{o.status==='cancelled'?money(0):money(o.total)}</strong></div>
  </section>):<p className="muted">Nenhum pedido nesta mesa.</p>}</div>
  <form onSubmit={e=>{e.preventDefault();const fields=Object.fromEntries(new FormData(e.currentTarget));perform('/visits/close',{visit_id:table.visit_id,expected_total:table.total,discount:discountCents,method:fields.method,reason:fields.reason},true)}}>
   <div className="bill-total">Consumo da mesa <strong>{money(table.total)}</strong></div>
   {data.user.role==='admin'&&<><Field label="Desconto (R$)" type="number" step="0.01" min="0" max={table.total/100} value={discount} onChange={e=>setDiscount(e.target.value)} disabled={busy}/>{Number(discount)>0&&<Field label="Motivo do desconto" name="reason" required maxLength={300} disabled={busy}/>}</>}
   <label className="field">Pagamento recebido presencialmente<select name="method" disabled={busy}><option value="pix">Pix</option><option value="card">Cartão na maquininha</option><option value="cash">Dinheiro</option></select></label>
   <div className="bill-total">Total a receber <strong>{money(due)}</strong></div>
   {pix&&<PixBox payload={pix} amount={due} note="O cliente pode ler este QR Code aqui ou na pré-conta impressa. Confira o comprovante antes de encerrar."/>}
   <Button type="button" className="w-full" onClick={printPreBill}><Printer size={17}/> Imprimir pré-conta</Button>
   {!canClose&&<p className="error-text">{!table.checkout_locked?'Bloqueie a conta para conferir e encerrar.':orders.some(o=>!['delivered','cancelled'].includes(o.status))?'Entregue ou cancele os pedidos pendentes antes de encerrar.':'Confira o desconto informado.'}</p>}
   {error&&<p className="error-text" role="alert">{error}</p>}
   <p className="muted">Encerre somente após receber. O cliente verá “Conta encerrada” e poderá consultar seu resumo.</p>
   <Button className="primary w-full" disabled={busy||!canClose}>{busy?'Salvando…':'Confirmar recebimento e encerrar'}</Button>
  </form>
 </Modal>;
}
