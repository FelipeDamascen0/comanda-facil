import React,{useRef,useState} from 'react';
import {Printer,QrCode,CreditCard,Banknote,ChevronDown,AlertTriangle,Lock,Unlock,Check,Percent,Undo2,Users,ShieldCheck} from 'lucide-react';
import {requestJSON} from './Reliability.jsx';
import {pixPayload} from '../server/pix.mjs';
import PixBox,{pixImage} from './PixBox.jsx';
import {printBill} from './Printing.jsx';
import {STAFF_PAY} from './pay-labels.mjs';

const money=n=>(Number(n||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
// Aceita "10,50", "1.234,50" e "10.5".
const cents=v=>{let s=String(v??'').trim().replace(/\s|R\$/g,'');if(!s)return NaN;s=s.includes(',')?s.replace(/\./g,'').replace(',','.'):s;const n=Math.round(Number(s)*100);return Number.isSafeInteger(n)&&n>=0?n:NaN};
const reais=n=>(n/100).toFixed(2).replace('.',',');
const time=v=>new Date(v).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
const METHODS=[['pix','Pix',QrCode],['card','Cartão',CreditCard],['cash','Dinheiro',Banknote]];
const CONFIRM={pix:a=>`Conferi no app do banco que o Pix de ${a} entrou na conta`,card:a=>`A maquininha aprovou ${a}`};

// Fechamento seguro: cada pagamento é registrado (quem pagou, como e quem recebeu)
// e a mesa só fecha quando o que falta receber chega a zero.
export default function CashierBill({table,data,run,onClose,ui}){
 const{Modal}=ui;
 const r=data.restaurant,role=data.user.role,isAdmin=role==='admin';
 const orders=data.orders.filter(o=>o.visit_id===table.visit_id);
 const valid=orders.filter(o=>o.status!=='cancelled'),cancelled=orders.filter(o=>o.status==='cancelled');
 const pending=orders.filter(o=>!['delivered','cancelled'].includes(o.status));
 const payments=(data.payments||[]).filter(p=>p.visit_id===table.visit_id);
 const billCall=data.calls.find(c=>c.visit_id===table.visit_id&&c.kind==='bill'),chosen=billCall?.pay_method||'';
 const subtotal=table.total,discount=table.discount||0,due=subtotal-discount,paid=payments.reduce((s,p)=>s+p.amount,0),remaining=Math.max(0,due-paid);
 const people=[...new Set(valid.map(o=>o.customer))].map(name=>{const mine=valid.filter(o=>o.customer===name);const total=mine.reduce((s,o)=>s+o.total,0);const paidBy=payments.filter(p=>p.payer===name).reduce((s,p)=>s+p.amount,0);return {name,items:mine.flatMap(o=>o.items),total,paidBy}});

 const[payer,setPayer]=useState(''),[amount,setAmount]=useState(()=>reais(remaining));
 const[method,setMethod]=useState(()=>['pix','card','cash'].includes(chosen)?chosen:'card');
 const[checked,setChecked]=useState(false),[given,setGiven]=useState('');
 const[showDiscount,setShowDiscount]=useState(false),[discountValue,setDiscountValue]=useState(discount?reais(discount):''),[reason,setReason]=useState(table.discount_reason||'');
 const[confirmClose,setConfirmClose]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState(''),[done,setDone]=useState('');
 const gate=useRef(false);

 const amountCents=cents(amount),amountOk=Number.isSafeInteger(amountCents)&&amountCents>0&&amountCents<=remaining;
 const givenCents=cents(given),change=method==='cash'&&Number.isSafeInteger(givenCents)?givenCents-amountCents:null;
 const payOk=amountOk&&(method==='cash'?Number.isSafeInteger(givenCents)&&givenCents>=amountCents:checked);
 const pix=method==='pix'&&r?.pix_key&&amountOk?pixPayload({key:r.pix_key,name:r.pix_name,city:r.pix_city,amount:amountCents,txid:'MESA'+table.name}):'';
 const canClose=!pending.length&&subtotal>0&&remaining===0&&payments.length>0;

 async function perform(key,path,body,after){
  if(gate.current)return;gate.current=true;setBusy(key);setError('');setDone('');
  try{await requestJSON('/api',path,body);await run(async()=>{});after?.()}
  catch(e){setError(e.message);await run(async()=>{})}
  finally{gate.current=false;setBusy('')}
 }
 async function releaseEmpty(){if(gate.current)return;gate.current=true;setBusy('close');setError('');try{await requestJSON('/api','/visits/lock',{visit_id:table.visit_id,locked:true});await requestJSON('/api','/visits/close',{visit_id:table.visit_id,expected_total:0,discount:0,method:'cash'});await run(async()=>{});onClose()}catch(e){setError(e.message);await run(async()=>{})}finally{gate.current=false;setBusy('')}}
 function pick(name,value){setPayer(name);setAmount(reais(Math.min(value,remaining)));setChecked(false);setGiven('')}
 function register(e){e.preventDefault();if(!payOk)return;const label=money(amountCents);
  perform('pay','/visits/payments',{visit_id:table.visit_id,amount:amountCents,method,payer,...(method==='cash'?{cash_given:givenCents}:{})},()=>{const left=remaining-amountCents;setDone(`${label} recebido${payer?' de '+payer:''}.`+(left>0?` Falta ${money(left)}.`:' Conta quitada!'));setPayer('');setAmount(reais(Math.max(0,left)));setChecked(false);setGiven('')})}
 async function printPreBill(){const p=r?.pix_key&&remaining>0?pixPayload({key:r.pix_key,name:r.pix_name,city:r.pix_city,amount:remaining,txid:'MESA'+table.name}):'';printBill({restaurantName:r?.name||'',table:table.name,orders,subtotal,discount,pixImage:p?await pixImage(p):''})}

 return <Modal className="table-sheet bill-sheet" title={'Conta · Mesa '+table.name} onClose={()=>!busy&&onClose()}>
  <div className="bill-summary">
   <div><small>Total da mesa</small><strong>{money(due)}</strong>{discount>0&&<span>com desconto de {money(discount)}</span>}</div>
   <div><small>Recebido</small><strong className="ok">{money(paid)}</strong></div>
   <div className={'left'+(remaining===0&&due>0?' zero':'')}><small>{remaining===0&&due>0?'Conta quitada':'Falta receber'}</small><strong>{money(remaining)}</strong></div>
   <i className="bill-progress"><b style={{width:(due?Math.min(100,paid/due*100):0)+'%'}}/></i>
  </div>
  <div className="bill-hero-actions">
   <button className="btn" onClick={printPreBill}><Printer size={17}/> Imprimir pré-conta</button>
   <button className="btn" disabled={!!busy} onClick={()=>perform('lock','/visits/lock',{visit_id:table.visit_id,locked:!table.checkout_locked})}>{table.checkout_locked?<><Unlock size={17}/> Liberar novos pedidos</>:<><Lock size={17}/> Pausar novos pedidos</>}</button>
  </div>
  {table.checkout_locked?<p className="bill-note">Novos pedidos pausados: o total não muda enquanto você recebe.</p>:null}

  {STAFF_PAY[chosen]&&remaining>0&&<div className="bill-chosen"><strong>O cliente escolheu: {STAFF_PAY[chosen].short}</strong><span>{STAFF_PAY[chosen].todo}</span></div>}
  {pending.length>0&&<div className="bill-warning"><AlertTriangle size={20}/><div><strong>{pending.length===1?'1 pedido ainda não foi entregue':`${pending.length} pedidos ainda não foram entregues`}</strong><p>Você já pode receber, mas só fecha a mesa depois de entregar ou cancelar: {pending.map(o=>`${o.customer} (${o.items.map(i=>i.qty+'× '+i.name).join(', ')})`).join('; ')}.</p></div></div>}

  <section className="ts-section">
   <h3><Users size={16}/> Consumo por pessoa <span>{people.length}</span></h3>
   {people.length?<div className="bill-people">{people.map(p=><details key={p.name} className="bill-person"><summary><strong>{p.name}</strong>{p.paidBy>=p.total?<em className="paid-tag">Pago</em>:remaining>0&&<button type="button" className="btn person-pay" onClick={e=>{e.preventDefault();pick(p.name,p.total-p.paidBy)}}>Receber {money(Math.min(p.total-p.paidBy,remaining))}</button>}<span>{money(p.total)}</span><ChevronDown size={16}/></summary><ul>{p.items.map((i,n)=><li key={n}><span>{i.qty}× {i.name}{i.options?.length?<small>{i.options.join(' · ')}</small>:null}</span><b>{money(i.qty*i.unit)}</b></li>)}</ul></details>)}</div>:<p className="muted">Nenhum consumo nesta mesa.</p>}
   {cancelled.length>0&&<p className="bill-cancelled">{cancelled.length===1?'1 pedido cancelado':`${cancelled.length} pedidos cancelados`} (não cobrados)</p>}
  </section>

  {payments.length>0&&<section className="ts-section">
   <h3><Check size={16}/> Pagamentos recebidos <span>{payments.length}</span></h3>
   <ul className="pay-list">{payments.map(p=>{const M=METHODS.find(m=>m[0]===p.method);const Icon=M[2];return <li key={p.id}><span className="pay-icon"><Icon size={18}/></span><div><b>{money(p.amount)} · {M[1]}</b><small>{p.payer?p.payer+' · ':''}recebido por {p.received_by_name||'equipe'} às {time(p.created)}{p.method==='cash'&&p.cash_given>p.amount?` · troco ${money(p.cash_given-p.amount)}`:''}</small></div>{(isAdmin||p.received_by===data.user.id)&&<button className="kt-tool" title="Desfazer este pagamento" aria-label="Desfazer pagamento" disabled={!!busy} onClick={()=>{if(confirm(`Desfazer o pagamento de ${money(p.amount)}?`))perform('undo','/visits/payments/remove',{id:p.id},()=>setAmount(reais(remaining+p.amount)))}}><Undo2 size={16}/></button>}</li>})}</ul>
  </section>}

  {done&&<p className="alert" role="status">{done}</p>}

  {remaining>0&&<form className="ts-section pay-form" onSubmit={register}>
   <h3>Registrar pagamento</h3>
   <div className="payer-chips"><button type="button" className={!payer&&amountCents===remaining?'selected':''} onClick={()=>pick('',remaining)}>Mesa toda · {money(remaining)}</button>{people.filter(p=>p.paidBy<p.total).map(p=><button type="button" key={p.name} className={payer===p.name?'selected':''} onClick={()=>pick(p.name,p.total-p.paidBy)}>{p.name} · {money(Math.min(p.total-p.paidBy,remaining))}</button>)}</div>
   <label className="field">Valor recebido agora<input inputMode="decimal" value={amount} onChange={e=>{setAmount(e.target.value);setChecked(false)}}/></label>
   {!amountOk&&amount&&<small className="error-text">{amountCents>remaining?`O valor passa do que falta (${money(remaining)}).`:'Valor inválido.'}</small>}
   <div className="pay-methods" role="radiogroup">{METHODS.map(([id,label,Icon])=><button key={id} type="button" role="radio" aria-checked={method===id} className={method===id?'selected':''} onClick={()=>{setMethod(id);setChecked(false)}}><Icon size={22}/>{label}</button>)}</div>
   {method==='pix'&&(pix?<PixBox payload={pix} amount={amountCents} note="O cliente lê este QR no app do banco. O valor já vem preenchido."/>:!r?.pix_key&&<p className="muted bill-hint">Cadastre a chave em Configurações → Pix na conta para mostrar o QR Code.</p>)}
   {method==='card'&&amountOk&&<p className="muted bill-hint">Passe {money(amountCents)} na maquininha.</p>}
   {method==='cash'?<div className="cash-box"><label className="field">Dinheiro entregue pelo cliente<input inputMode="decimal" placeholder={'Ex.: '+reais(amountOk?Math.ceil(amountCents/5000)*5000:5000)} value={given} onChange={e=>setGiven(e.target.value)}/></label>{change!==null&&amountOk&&<div className={'cash-change '+(change<0?'short':'')}>{change<0?<>Faltam <b>{money(-change)}</b></>:<>Troco <b>{money(change)}</b></>}</div>}</div>
   :amountOk&&<label className="safe-check"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/><ShieldCheck size={18}/><span>{CONFIRM[method](money(amountCents))}{method==='pix'&&<small>Comprovante na tela do cliente pode ser falso. Confirme no extrato.</small>}</span></label>}
   <button className="btn primary w-full pay-submit" disabled={!payOk||!!busy}>{busy==='pay'?'Registrando…':amountOk?`Registrar ${money(amountCents)} recebido`:'Informe o valor'}</button>
  </form>}

  {isAdmin&&subtotal>0&&<section className="ts-section">
   {!showDiscount?<button className="text-button bill-discount-link" onClick={()=>setShowDiscount(true)}><Percent size={15}/> {discount?`Desconto aplicado: ${money(discount)} · alterar`:'Dar desconto'}</button>
   :<form className="discount-box" onSubmit={e=>{e.preventDefault();const d=cents(discountValue||'0');perform('discount','/visits/discount',{visit_id:table.visit_id,discount:d,reason},()=>{setShowDiscount(false);setAmount(reais(Math.max(0,due+discount-d-paid)))})}}><div className="form-grid"><label className="field">Desconto (R$)<input inputMode="decimal" autoFocus value={discountValue} onChange={e=>setDiscountValue(e.target.value)} placeholder="Ex.: 10,00"/></label><label className="field">Motivo<input value={reason} maxLength={300} onChange={e=>setReason(e.target.value)} placeholder="Ex.: aniversariante" required={cents(discountValue||'0')>0}/></label></div><div className="opening-actions"><button className="btn primary" disabled={!!busy}>Aplicar desconto</button><button type="button" className="btn" onClick={()=>setShowDiscount(false)}>Cancelar</button></div></form>}
  </section>}

  {error&&<p className="error-text" role="alert">{error}</p>}

  <div className="ts-footer">
   {subtotal===0?<button className="btn dark w-full" disabled={!!busy||pending.length>0} onClick={releaseEmpty}>Liberar mesa (sem consumo)</button>
   :confirmClose?<div className="bill-confirm"><p>Tudo recebido (<b>{money(paid)}</b>). Fechar a conta e liberar a mesa?</p><div><button className="btn" disabled={!!busy} onClick={()=>setConfirmClose(false)}>Voltar</button><button className="btn primary" disabled={!!busy} onClick={()=>perform('close','/visits/close',{visit_id:table.visit_id,expected_total:subtotal},onClose)}>{busy==='close'?'Fechando…':<><Check size={18}/> Fechar mesa</>}</button></div></div>
   :<button className="btn dark w-full" disabled={!canClose||!!busy} onClick={()=>setConfirmClose(true)}>{remaining>0?`Falta receber ${money(remaining)}`:pending.length?'Entregue os pedidos para fechar':'Fechar mesa'}</button>}
  </div>
 </Modal>;
}
