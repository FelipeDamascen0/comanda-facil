import React,{useRef,useState} from 'react';
import {Printer,QrCode,CreditCard,Banknote,ChevronDown,AlertTriangle,Lock,Unlock,Check,Percent} from 'lucide-react';
import {requestJSON} from './Reliability.jsx';
import {pixPayload} from '../server/pix.mjs';
import PixBox,{pixImage} from './PixBox.jsx';
import {printBill} from './Printing.jsx';
import {STAFF_PAY} from './pay-labels.mjs';

const money=n=>(Number(n||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
// Aceita "10,50", "1.234,50" e "10.5".
const cents=v=>{let s=String(v||'0').trim().replace(/\s|R\$/g,'');s=s.includes(',')?s.replace(/\./g,'').replace(',','.'):s;const n=Math.round(Number(s)*100);return Number.isSafeInteger(n)&&n>=0?n:NaN};
const METHODS=[['pix','Pix',QrCode],['card','Cartão',CreditCard],['cash','Dinheiro',Banknote]];

// Fechamento de conta em um fluxo só: confere o consumo, escolhe a forma de pagamento e confirma.
export default function CashierBill({table,data,run,onClose,ui}){
 const{Modal}=ui;
 const[method,setMethod]=useState(()=>{const c=data.calls.find(c=>c.visit_id===table.visit_id&&c.kind==='bill');return ['pix','card','cash'].includes(c?.pay_method)?c.pay_method:'card'}),[discount,setDiscount]=useState(''),[reason,setReason]=useState(''),[showDiscount,setShowDiscount]=useState(false);
 const[given,setGiven]=useState(''),[confirming,setConfirming]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const gate=useRef(false);
 const r=data.restaurant,isAdmin=data.user.role==='admin';
 const billCall=data.calls.find(c=>c.visit_id===table.visit_id&&c.kind==='bill'),chosen=billCall?.pay_method||'';
 const orders=data.orders.filter(o=>o.visit_id===table.visit_id);
 const valid=orders.filter(o=>o.status!=='cancelled'),cancelled=orders.filter(o=>o.status==='cancelled');
 const pending=orders.filter(o=>!['delivered','cancelled'].includes(o.status));
 const people=[...new Set(valid.map(o=>o.customer))].map(name=>{const mine=valid.filter(o=>o.customer===name);return {name,items:mine.flatMap(o=>o.items),total:mine.reduce((s,o)=>s+o.total,0)}});
 const discountCents=showDiscount?cents(discount):0,discountOk=Number.isSafeInteger(discountCents)&&discountCents<=table.total&&(!discountCents||reason.trim());
 const due=table.total-(Number.isSafeInteger(discountCents)?Math.min(discountCents,table.total):0);
 const pix=r?.pix_key&&due>0?pixPayload({key:r.pix_key,name:r.pix_name,city:r.pix_city,amount:due,txid:'MESA'+table.name}):'';
 const givenCents=cents(given),change=method==='cash'&&given&&Number.isSafeInteger(givenCents)?givenCents-due:null;
 const canClose=!pending.length&&discountOk&&!busy;

 async function call(path,body){await requestJSON('/api',path,body)}
 async function lock(value){if(gate.current)return;gate.current=true;setBusy(true);setError('');try{await call('/visits/lock',{visit_id:table.visit_id,locked:value});await run(async()=>{})}catch(e){setError(e.message)}finally{gate.current=false;setBusy(false)}}
 async function close(){
  if(gate.current)return;gate.current=true;setBusy(true);setError('');
  try{
   if(!table.checkout_locked)await call('/visits/lock',{visit_id:table.visit_id,locked:true});
   await call('/visits/close',{visit_id:table.visit_id,expected_total:table.total,discount:discountCents||0,method,reason:discountCents?reason:''});
   await run(async()=>{});onClose();
  }catch(e){setError(e.message);setConfirming(false);await run(async()=>{})}
  finally{gate.current=false;setBusy(false)}
 }
 async function printPreBill(){printBill({restaurantName:r?.name||'',table:table.name,orders,subtotal:table.total,discount:due===table.total?0:table.total-due,pixImage:method==='pix'&&pix?await pixImage(pix):''})}

 return <Modal className="table-sheet bill-sheet" title={'Conta · Mesa '+table.name} onClose={()=>!busy&&onClose()}>
  <div className="bill-hero">
   <small>{due!==table.total?'Total com desconto':'Total a receber'}</small>
   <strong>{money(due)}</strong>
   {due!==table.total&&<span>Consumo {money(table.total)} − desconto {money(table.total-due)}</span>}
   <div className="bill-hero-actions">
    <button className="btn" onClick={printPreBill}><Printer size={17}/> Imprimir pré-conta</button>
    <button className="btn" disabled={busy} onClick={()=>lock(!table.checkout_locked)} title={table.checkout_locked?'Os clientes voltam a poder pedir':'Impede novos pedidos enquanto você confere'}>{table.checkout_locked?<><Unlock size={17}/> Liberar pedidos</>:<><Lock size={17}/> Pausar pedidos</>}</button>
   </div>
   {table.checkout_locked?<p className="bill-note">Pedidos pausados: os clientes não conseguem pedir mais nada nesta mesa.</p>:null}
  </div>

  {STAFF_PAY[chosen]&&<div className="bill-chosen"><strong>O cliente escolheu: {STAFF_PAY[chosen].short}</strong><span>{STAFF_PAY[chosen].todo}</span></div>}
  {pending.length>0&&<div className="bill-warning"><AlertTriangle size={20}/><div><strong>{pending.length===1?'1 pedido ainda não foi entregue':`${pending.length} pedidos ainda não foram entregues`}</strong><p>Entregue ou cancele antes de fechar: {pending.map(o=>`${o.customer} (${o.items.map(i=>i.qty+'× '+i.name).join(', ')})`).join('; ')}.</p></div></div>}

  <section className="ts-section">
   <h3>Consumo por pessoa <span>{people.length}</span></h3>
   {people.length?<div className="bill-people">{people.map(p=><details key={p.name} className="bill-person"><summary><strong>{p.name}</strong><span>{money(p.total)}</span><ChevronDown size={16}/></summary><ul>{p.items.map((i,n)=><li key={n}><span>{i.qty}× {i.name}{i.options?.length?<small>{i.options.join(' · ')}</small>:null}</span><b>{money(i.qty*i.unit)}</b></li>)}</ul></details>)}</div>:<p className="muted">Nenhum consumo nesta mesa.</p>}
   {cancelled.length>0&&<p className="bill-cancelled">{cancelled.length===1?'1 pedido cancelado':`${cancelled.length} pedidos cancelados`} (não cobrados)</p>}
  </section>

  <section className="ts-section">
   <h3>Forma de pagamento</h3>
   <div className="pay-methods" role="radiogroup">{METHODS.map(([id,label,Icon])=><button key={id} type="button" role="radio" aria-checked={method===id} className={method===id?'selected':''} onClick={()=>{setMethod(id);setConfirming(false)}}><Icon size={22}/>{label}</button>)}</div>
   {method==='pix'&&(pix?<PixBox payload={pix} amount={due} note="Mostre este QR ao cliente ou entregue a pré-conta impressa. Confira o comprovante antes de fechar."/>:<p className="muted bill-hint">Cadastre sua chave em Configurações → Pix na conta para mostrar o QR Code com o valor.</p>)}
   {method==='card'&&<p className="muted bill-hint">Passe {money(due)} na maquininha e confirme quando aprovar.</p>}
   {method==='cash'&&<div className="cash-box"><label className="field">Valor recebido<input inputMode="decimal" placeholder="Ex.: 100,00" value={given} onChange={e=>setGiven(e.target.value)}/></label>{change!==null&&<div className={'cash-change '+(change<0?'short':'')}>{change<0?<>Faltam <b>{money(-change)}</b></>:<>Troco <b>{money(change)}</b></>}</div>}</div>}
  </section>

  {isAdmin&&<section className="ts-section">
   {!showDiscount?<button className="text-button bill-discount-link" onClick={()=>setShowDiscount(true)}><Percent size={15}/> Dar desconto</button>:<div className="discount-box"><div className="form-grid"><label className="field">Desconto (R$)<input inputMode="decimal" autoFocus value={discount} onChange={e=>setDiscount(e.target.value)} placeholder="Ex.: 10,00"/></label><label className="field">Motivo<input value={reason} maxLength={300} onChange={e=>setReason(e.target.value)} placeholder="Ex.: aniversariante"/></label></div>{!discountOk&&discount&&<small className="error-text">{discountCents>table.total?'O desconto é maior que a conta.':Number.isNaN(discountCents)?'Valor inválido.':'Informe o motivo do desconto.'}</small>}<button className="text-button" onClick={()=>{setShowDiscount(false);setDiscount('');setReason('')}}>Remover desconto</button></div>}
  </section>}

  {error&&<p className="error-text" role="alert">{error}</p>}

  <div className="ts-footer">
   {confirming?<div className="bill-confirm"><p>Recebeu <b>{money(due)}</b> no <b>{METHODS.find(m=>m[0]===method)[1].toLowerCase()}</b>? A mesa será liberada.</p><div><button className="btn" disabled={busy} onClick={()=>setConfirming(false)}>Voltar</button><button className="btn primary" disabled={busy} onClick={close}>{busy?'Fechando…':<><Check size={18}/> Sim, fechar mesa</>}</button></div></div>
   :<button className="btn dark w-full" disabled={!canClose} onClick={()=>setConfirming(true)}>{pending.length?'Entregue os pedidos para fechar':`Receber ${money(due)} e fechar mesa`}</button>}
  </div>
 </Modal>;
}
