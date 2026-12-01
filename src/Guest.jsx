import React,{useEffect,useRef,useState} from 'react';
import {Armchair,ArrowRight,Bell,BookOpen,Check,Clock,Plus,Receipt,ShoppingBag,UtensilsCrossed,X,QrCode,CreditCard,Banknote,Store} from 'lucide-react';
import {requestJSON} from './Reliability.jsx';
import './guest-service.css';
import PixBox from './PixBox.jsx';
const api=(path,body)=>requestJSON('/api',path,body);
const money=n=>(Number(n||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const labels={sent:'Novo pedido',accepted:'Aceito',preparing:'Em preparo',ready:'Pronto',delivered:'Entregue',cancelled:'Cancelado'};
const explanations={sent:'A cozinha recebeu seu pedido e vai confirmar o aceite.',accepted:'Pedido aceito. A próxima etapa é o preparo.',preparing:'Seu pedido está sendo preparado.',ready:'Seu pedido está pronto. Aguarde a entrega da equipe.',delivered:'Pedido entregue.',cancelled:'Pedido cancelado. Não entra no total da conta.'};
function savedCart(qr){try{return JSON.parse(sessionStorage.getItem('cart:'+qr)||'{}')}catch{return {}}}
const waiting=created=>{const minutes=Math.max(0,Math.floor((Date.now()-Date.parse(created))/60000));return minutes?`Há ${minutes} min`:'Enviado agora';};

export function AccountSummary({state}){
 const account=state.account,closed=account.status==='closed',bill=account.calls?.find(c=>c.kind==='bill');
 const ownTotal=state.orders.filter(o=>o.status!=='cancelled').reduce((sum,o)=>sum+o.total,0);
 const title=closed?'Conta encerrada':account.locked?'Conta em conferência':bill&&!bill.done?'Conta solicitada':bill?.done?'Solicitação atendida':'Resumo da conta';
 return <section className="guest-account" aria-label="Resumo da conta">
  <div className={'account-stage '+(closed?'finished':'')} role="status">
   {closed?<Check/>:account.locked?<Receipt/>:<Clock/>}
   <div><h2>{title}</h2><p>{closed?'O caixa confirmou o recebimento. Obrigado pela visita.':account.locked?'O caixa está conferindo os valores. Novos pedidos estão pausados; seu resumo continua disponível.':bill&&!bill.done?'A equipe recebeu seu pedido de conta. Aguarde o atendimento na mesa.':'Confira seu consumo abaixo. O pagamento é feito com a equipe.'}</p></div>
  </div>
  <div className="account-heading"><h3>Seu consumo</h3><span>{state.participant.name} · Mesa {state.participant.table_name}</span></div>
  {state.orders.length?state.orders.map(o=><div key={o.id} className={'account-order '+(o.status==='cancelled'?'is-cancelled':'')}>
   <div className="account-order-head"><span>Pedido #{o.id.slice(0,6).toUpperCase()}</span><span>{labels[o.status]}</span></div>
   {o.items.map((item,index)=><div className="account-item" key={index}><div><strong>{item.qty}× {item.name}</strong>{item.options?.length>0&&<small>{item.options.join(', ')}</small>}{item.note&&<small>{item.note}</small>}</div><strong>{o.status==='cancelled'?<s>{money(item.qty*item.unit)}</s>:money(item.qty*item.unit)}</strong></div>)}
   {o.status==='cancelled'&&<small>Não cobrado</small>}
  </div>):<p className="muted">Você ainda não enviou pedidos.</p>}
  <div className="account-own-total"><span>Seu consumo, sem cancelamentos</span><strong>{money(ownTotal)}</strong></div>
  <div className="account-table-total"><h3>Conta da mesa {state.participant.table_name}</h3><div><span>Consumo de toda a mesa</span><strong>{money(account.subtotal)}</strong></div>
   {account.discount>0&&<div><span>Desconto da mesa</span><strong>− {money(account.discount)}</strong></div>}
   <div className="account-grand-total"><span>{closed?'Total recebido pelo caixa':'Total da mesa'}</span><strong>{money(account.total)}</strong></div>
   {!closed&&account.paid>0&&<><div className="paid-line"><span>Já pago</span><strong>{money(account.paid)}</strong></div><div className="left-line"><span>{account.remaining>0?'Falta pagar':'Conta quitada'}</span><strong>{money(account.remaining)}</strong></div></>}
   <p>{closed?'Resumo de consumo. Não substitui documento fiscal.':'O total inclui os demais participantes. A divisão do pagamento deve ser combinada com a equipe.'}</p>
  </div>
  {!closed&&bill&&!bill.done&&PAY[bill.pay_method]&&bill.pay_method!=='pix'&&<div className="pay-note"><b>{PAY[bill.pay_method].label}</b> · {PAY[bill.pay_method].wait}</div>}
 </section>;
}

export const PAY={
 pix:{icon:QrCode,label:'Pix',hint:'QR Code na tela',wait:'Pague pelo QR Code abaixo.'},
 card:{icon:CreditCard,label:'Cartão',hint:'Levamos a maquininha',wait:'A equipe está levando a maquininha.'},
 cash:{icon:Banknote,label:'Dinheiro',hint:'Levamos o troco',wait:'A equipe está vindo receber.'},
 counter:{icon:Store,label:'No caixa',hint:'Vou pagar no balcão',wait:'Pode ir ao caixa quando quiser.'},
};

function ServiceActions({state,onState,onBill,Button}){
 const[busy,setBusy]=useState(''),[error,setError]=useState(''),[,setClock]=useState(0);
 const gate=useRef(false);
 const[choosing,setChoosing]=useState(false),[pixPart,setPixPart]=useState('own');
 useEffect(()=>{const timer=setInterval(()=>setClock(n=>n+1),30000);return()=>clearInterval(timer)},[]);
 if(state.account?.status==='closed')return null;
 const waiter=state.account?.calls?.find(c=>c.kind==='waiter'),bill=state.account?.calls?.find(c=>c.kind==='bill');
 const hasPix=!!state.account?.pix;
 async function request(kind,method){
  if(gate.current)return;gate.current=true;setBusy(kind);setError('');
  try{
   const result=await api('/guest/call',{kind,...(method?{method}:{})});
   if(kind==='bill')setChoosing(false);
   onState(previous=>previous?{...previous,account:{...previous.account,calls:[...(previous.account?.calls||[]).filter(c=>c.kind!==kind),result.call]}}:previous);
   if(kind==='bill'&&method!=='pix')onBill();
  }catch(e){setError(e.message)}finally{gate.current=false;setBusy('')}
 }
 return <section className="service-actions" aria-label="Atendimento da mesa">
  <div className={'service-action '+(waiter&&!waiter.done?'pending':'')}>
   <Bell size={22}/><div className="service-copy" role="status"><strong>{waiter&&!waiter.done?'Atendente solicitado':waiter?.done?'Chamado atendido':'Precisa de ajuda?'}</strong><p>{waiter&&!waiter.done?`${waiting(waiter.created)} · Aguarde a equipe na mesa.`:waiter?.done?'A equipe marcou seu chamado como atendido.':'Avise a equipe sem sair da mesa.'}</p></div>
   <Button disabled={!!busy||!!waiter&&!waiter.done} onClick={()=>request('waiter')}>{busy==='waiter'?'Enviando…':waiter&&!waiter.done?'Aguardando atendimento':waiter?.done?'Chamar novamente':'Chamar atendente'}</Button>
  </div>
  <div className={'service-action bill '+(bill&&!bill.done||state.account?.locked?'pending':'')+(choosing?' choosing':'')}>
   <Receipt size={22}/><div className="service-copy" role="status"><strong>{choosing?'Como você vai pagar?':state.account?.locked?'Conta em conferência':bill&&!bill.done?'Conta solicitada':bill?.done?'Solicitação de conta atendida':'Pronto para fechar?'}</strong><p>{choosing?'A equipe já se prepara para te atender.':bill&&!bill.done&&PAY[bill.pay_method]?`${waiting(bill.created)} · ${PAY[bill.pay_method].wait}`:state.account?.locked?'Confira o resumo enquanto o caixa verifica a conta.':bill&&!bill.done?`${waiting(bill.created)} · A equipe já foi avisada.`:'Escolha como pagar e a equipe vem até você.'}</p></div>
   {choosing?<div className="pay-choice">{Object.entries(PAY).filter(([id])=>id!=='pix'||hasPix).map(([id,p])=><button key={id} disabled={!!busy} className={bill?.pay_method===id&&!bill.done?'selected':''} onClick={()=>request('bill',id)}><span><p.icon size={22}/></span><b>{p.label}</b><small>{p.hint}</small></button>)}<button className="text-button" onClick={()=>setChoosing(false)}>Voltar</button></div>
   :<>{bill&&!bill.done||state.account?.locked?<Button disabled={!!busy} onClick={onBill}>Ver resumo da conta</Button>:<Button className="primary" disabled={!!busy} onClick={()=>setChoosing(true)}>{busy==='bill'?'Enviando…':bill?.done?'Pedir a conta novamente':'Pedir a conta'}</Button>}
   {bill&&!bill.done&&bill.pay_method==='pix'&&state.account?.pix&&(()=>{const acc=state.account,own=!!acc.ownPix&&pixPart==='own';return <div className="pay-inline">{acc.ownPix&&<div className="pix-part" role="radiogroup" aria-label="Quanto pagar"><button type="button" className={own?'selected':''} onClick={()=>setPixPart('own')}>Só a minha parte<b>{money(acc.own)}</b></button><button type="button" className={!own?'selected':''} onClick={()=>setPixPart('all')}>{acc.paid>0?'Tudo o que falta':'A mesa toda'}<b>{money(acc.remaining)}</b></button></div>}<PixBox payload={own?acc.ownPix:acc.pix} amount={own?acc.own:acc.remaining} note="Abra o app do seu banco, escolha Pix > Ler QR Code (ou use o Pix copia e cola). O valor já vem preenchido. Depois, mostre o comprovante à equipe."/></div>})()}
   {bill&&!bill.done&&!state.account?.locked&&<button className="text-button" disabled={!!busy} onClick={()=>setChoosing(true)}>Trocar forma de pagamento</button>}</>}
  </div>
  {error&&<p className="error-text" role="alert">{error}</p>}
 </section>;
}

export default function Guest({qr,ui}){
 const{Brand,Button,Modal,Field,ProductPicker,CartLines,Empty}=ui;
 const[menu,setMenu]=useState(null),[state,setState]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const[category,setCategory]=useState('Todos'),[tab,setTab]=useState('menu'),[pick,setPick]=useState(null);
 const[cart,setCart]=useState(()=>savedCart(qr).items||[]),[join,setJoin]=useState(false),[basket,setBasket]=useState(false),[busy,setBusy]=useState(false),[online,setOnline]=useState(true);
 const idem=useRef(savedCart(qr).idem||crypto.randomUUID()),inflight=useRef(false),accountRef=useRef(null);
 const locked=!!state?.account?.locked,closed=state?.account?.status==='closed';
 const canOrder=!!menu?.availability?.open&&!locked&&!closed;
 const total=cart.reduce((sum,item)=>sum+item.qty*item.unit,0);
 function clearCart(){setCart([]);idem.current=crypto.randomUUID();try{sessionStorage.removeItem('cart:'+qr)}catch{}}
 function acceptState(s){
  if(s.participant?.qr!==qr)return;
  const previousVisit=savedCart(qr).visit;
  if(previousVisit&&previousVisit!==s.participant.visit_id)clearCart();
  setState(s);setOnline(true);
 }
 async function recoverReceipt(){
  const receipt=await api('/guest/receipt');
  if(receipt.participant.qr!==qr)throw new Error('Outra mesa.');
  acceptState(receipt);clearCart();setTab('bill');
 }
 async function loadMenu(){try{setMenu(await api('/menu/'+qr))}catch(e){setError(e.message)}}
 useEffect(()=>{try{sessionStorage.setItem('cart:'+qr,JSON.stringify({items:cart,idem:idem.current,visit:state?.participant?.visit_id||savedCart(qr).visit||null}))}catch{}},[cart,qr,state?.participant?.visit_id]);
 useEffect(()=>{
  let active=true;
  loadMenu();
  api('/guest/state').then(s=>{if(active)acceptState(s)}).catch(async e=>{
   if(!active)return;
   if(e.status===401){try{await recoverReceipt()}catch{if(savedCart(qr).visit)clearCart()}}
   else if(e.status===403){clearCart();setError(e.message)}
  });
  const timer=setInterval(loadMenu,15000);window.addEventListener('focus',loadMenu);
  return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',loadMenu)};
 },[qr]);
 useEffect(()=>{
  if(!state?.participant||closed)return;
  let active=true,timer;
  async function tick(){
   try{const s=await api('/guest/state');if(!active)return;acceptState(s);setMenu(m=>m?{...m,availability:s.availability}:m)}
   catch(e){
    if(!active)return;setOnline(false);
    if(e.status===401||e.status===403){
     if(e.status===401){try{await recoverReceipt();return}catch{}}
     setState(null);clearCart();setNotice(e.message);setOnline(true);return;
    }
   }
   if(active)timer=setTimeout(tick,document.visibilityState==='visible'?4000:15000);
  }
  tick();return()=>{active=false;clearTimeout(timer)};
 },[state?.participant?.id,closed]);
 useEffect(()=>{if(locked||closed){setTab('bill');setBasket(false);setPick(null)}},[locked,closed]);
 useEffect(()=>{if(tab==='bill')accountRef.current?.scrollIntoView({behavior:'smooth',block:'start'})},[tab]);
 async function send(joinFields){
  if(inflight.current)return;
  if(!canOrder){setError('Novos pedidos estão pausados. Confira a conta ou fale com a equipe.');return}
  inflight.current=true;setBusy(true);setError('');
  try{
   if(!state){await api('/join',{...joinFields,qr});acceptState(await api('/guest/state'))}
   await api('/guest/order',{items:cart,expected_total:total,idem:idem.current});
   clearCart();setBasket(false);setTab('orders');setNotice('Pedido enviado. Acompanhe o preparo em Meus pedidos.');
   try{acceptState(await api('/guest/state'))}catch{setOnline(false)}
  }catch(e){setError(e.message);loadMenu()}finally{inflight.current=false;setBusy(false)}
 }
 return <div className="guest"><header className="guest-header"><a href={'/m/'+qr} className="guest-brand" aria-label="Cardápio">{menu?.table.logo?<img src={menu.table.logo} alt="" width="40" height="40"/>:<span className="guest-brand-icon"><UtensilsCrossed size={20}/></span>}<span>{menu?.table.restaurant||'Cardápio'}</span></a>{menu&&<span className="table-pill"><Armchair size={16}/> Mesa {menu.table.name}</span>}</header>
  {!menu?<div className="empty">{error||'Carregando o cardápio…'}</div>:<>
   <section className="guest-hero"><span className={'open-chip '+(menu.availability?.open?'on':'')}>{menu.availability?.open?'Aberto agora':'Fechado no momento'}</span><h1>{state?`Olá, ${state.participant.name.split(' ')[0]}!`:'O que vai ser hoje?'}</h1><p>{menu.availability?.open?'Escolha os itens, toque em enviar e a cozinha recebe na hora.':menu.table.hours}</p></section>
   <div className="guest-content">
    {error&&<div className="alert error" role="alert">{error}<button aria-label="Fechar erro" onClick={()=>setError('')}><X size={16}/></button></div>}
    {notice&&<div className="alert" role="status">{notice}<button aria-label="Fechar aviso" onClick={()=>setNotice('')}><X size={16}/></button></div>}
    {!online&&<div className="alert error" role="alert">Conexão interrompida. Os valores e status podem estar desatualizados.</div>}
    {!menu.availability?.open&&!locked&&!closed&&<div className="alert error" role="status">{menu.availability?.message||'Conferindo horário…'}</div>}
    {state&&<ServiceActions state={state} onState={setState} onBill={()=>{setNotice('');setTab('bill')}} Button={Button}/>}
    <div className="guest-nav"><button className={tab==='menu'?'selected':''} onClick={()=>setTab('menu')}><BookOpen size={18}/> Cardápio</button><button className={tab==='orders'?'selected':''} onClick={()=>setTab('orders')}><Receipt size={18}/> Meus pedidos</button>{state&&<button className={tab==='bill'?'selected':''} onClick={()=>setTab('bill')}><Receipt size={18}/> Conta</button>}</div>
    {tab==='bill'&&state?<div ref={accountRef} className="account-anchor"><AccountSummary state={state}/></div>:tab==='menu'?<>
     {closed&&<div className="alert">Sua visita foi encerrada. O resumo continua na aba Conta.<Button disabled={!menu.availability?.open} onClick={()=>{setState(null);setJoin(true)}}>Iniciar nova visita</Button></div>}
     {locked&&!closed&&<div className="alert" role="status">Conta em conferência. Novos pedidos estão pausados.<button onClick={()=>setTab('bill')}>Ver conta</button></div>}
     <div className="categories">{['Todos',...new Set(menu.products.map(p=>p.category))].map(c=><button key={c} className={category===c?'selected':''} onClick={()=>setCategory(c)}>{c}</button>)}</div>
     {(category==='Todos'?[...new Set(menu.products.map(p=>p.category))]:[category]).map(cat=><section key={cat} className="menu-section"><h2 className="menu-title">{cat}</h2><div className="guest-products">{menu.products.filter(p=>p.category===cat).map(p=>{const inCart=cart.filter(i=>i.product_id===p.id).reduce((n,i)=>n+i.qty,0);return <button key={p.id} className={'guest-product '+(!p.available?'unavailable':'')+(inCart?' in-cart':'')} disabled={!p.available||!canOrder} onClick={()=>setPick(p)}><div><h3>{p.name}</h3>{p.description&&<p>{p.description}</p>}<strong>{money(p.price)}</strong>{!p.available&&<span className="badge">Esgotado</span>}</div><div className="guest-photo">{p.image?<img src={p.image} alt={p.name}/>:<UtensilsCrossed size={28}/>}{p.available&&canOrder&&<span className="add-circle">{inCart?<b>{inCart}</b>:<Plus size={20}/>}</span>}</div></button>})}</div></section>)}<p className="menu-info">{menu.table.info}</p>
    </>:<>
     <div className="section-title"><h2>{state?'Pedidos de '+state.participant.name:'Seus pedidos'}</h2></div>
     {state?.orders.length?state.orders.map(o=><article key={o.id} className="guest-order"><div className="section-title"><strong>Pedido #{o.id.slice(0,6).toUpperCase()}</strong><span className={'badge '+o.status}>{labels[o.status]}</span></div>{o.items.map((item,n)=><p key={n}>{item.qty}× {item.name}<strong>{money(item.qty*item.unit)}</strong></p>)}<div className="order-total"><span>Total</span><strong>{o.status==='cancelled'?<s>{money(o.total)}</s>:money(o.total)}</strong></div><p className="status-explanation" role="status">{explanations[o.status]}</p></article>):<Empty>Seus pedidos aparecerão aqui.</Empty>}
    </>}
    <footer>Seus pedidos são visíveis só para você e para a equipe.<br/><span className="powered">Pedidos por Comanda Fácil</span></footer>
   </div>
   {cart.length>0&&canOrder&&<button className="cart-bar" onClick={()=>setBasket(true)}><span><ShoppingBag size={20}/><b>{cart.reduce((sum,i)=>sum+i.qty,0)}</b> Ver meu pedido</span><strong>{money(total)} <ArrowRight size={17}/></strong></button>}
  </>}
  {pick&&<ProductPicker product={pick} onClose={()=>setPick(null)} onAdd={item=>{idem.current=crypto.randomUUID();setCart([...cart,item]);setPick(null)}}/>}
  {join&&<Modal title="Entre na sua mesa" onClose={()=>setJoin(false)}><p className="muted">{menu?.requiresPin?'Informe seu nome e o código fornecido pela equipe.':'Informe seu nome para identificar seus pedidos.'}</p><form onSubmit={async e=>{
   e.preventDefault();if(inflight.current)return;inflight.current=true;setBusy(true);
   const fields=Object.fromEntries(new FormData(e.currentTarget));
   try{await api('/join',{...fields,qr});acceptState(await api('/guest/state'));setJoin(false);setError('')}catch(e){setError(e.message)}finally{inflight.current=false;setBusy(false)}
  }}>{menu?.requiresPin&&<Field label="Código do salão" name="pin" inputMode="numeric" pattern="[0-9]{6}" required maxLength={6}/>}<Field label="Como podemos chamar você?" name="name" required maxLength={60} autoComplete="given-name"/>{error&&<p className="error-text">{error}</p>}<Button className="primary w-full" disabled={busy||!canOrder}>Entrar na mesa</Button></form></Modal>}
  {basket&&<Modal className="basket-sheet" title="Seu pedido" onClose={()=>!busy&&setBasket(false)}><CartLines cart={cart} setCart={value=>{if(!busy){setCart(value);idem.current=crypto.randomUUID();if(!value.length)setBasket(false)}}}/><button className="text-button" onClick={()=>setBasket(false)}><Plus size={15}/> Adicionar mais itens</button><div className="bill-total">Total <strong>{money(total)}</strong></div><form onSubmit={e=>{e.preventDefault();send(Object.fromEntries(new FormData(e.currentTarget)))}}>{!state&&<>{menu?.requiresPin&&<Field label="Código do salão (peça à equipe)" name="pin" inputMode="numeric" pattern="[0-9]{6}" required maxLength={6}/>}<Field label="Seu nome" name="name" required maxLength={60} autoComplete="given-name" placeholder="Para a equipe saber de quem é"/></>}{error&&<p className="error-text" role="alert">{error}</p>}<Button className="primary w-full send-order" disabled={busy||!cart.length||!canOrder}>{busy?'Enviando…':`Enviar pedido · ${money(total)}`}</Button></form></Modal>}
 </div>;
}
