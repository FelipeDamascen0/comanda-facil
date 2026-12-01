import React,{useEffect,useRef,useState} from 'react';
import {Printer,KeyRound,Smartphone,Trash2,ArrowRight,Delete,QrCode,Mail} from 'lucide-react';
import {pixPayload} from '../server/pix.mjs';
import PixBox from './PixBox.jsx';
import {paperWidth,setPaperWidth} from './Printing.jsx';

export const autoPrintEnabled=()=>{try{return localStorage.getItem('cf:autoprint')==='1'}catch{return false}};

// Liga/desliga a impressão automática de novos pedidos neste aparelho.
export function PrintSettings(){
 const[auto,setAuto]=useState(autoPrintEnabled()),[paper,setPaper]=useState(paperWidth()),[open,setOpen]=useState(false);
 return <div className="print-settings">
  <button className={'btn '+(auto?'dark':'')} onClick={()=>setOpen(!open)} aria-expanded={open}><Printer size={18}/>{auto?'Impressão automática':'Impressão'}</button>
  {open&&<div className="print-popover" role="dialog" aria-label="Impressão neste aparelho">
   <strong>Impressão neste aparelho</strong>
   <label className="check"><input type="checkbox" checked={auto} onChange={e=>{const v=e.target.checked;setAuto(v);try{localStorage.setItem('cf:autoprint',v?'1':'0')}catch{}}}/> Imprimir comanda ao chegar novo pedido</label>
   <label className="field">Largura do papel<select value={paper} onChange={e=>{setPaper(e.target.value);setPaperWidth(e.target.value)}}><option value="80">Térmica 80 mm</option><option value="58">Térmica 58 mm</option></select></label>
   <p className="muted">Deixe este painel aberto. Para imprimir sem a janela de confirmação, abra o Chrome do posto com a opção <code>--kiosk-printing</code>. Cada comanda também tem o botão <Printer size={13}/>.</p>
  </div>}
 </div>;
}

const keyType=k=>!k?'cnpj':k.startsWith('+')?'phone':k.includes('@')?'email':k.includes('-')?'random':k.length===11?'cpf':'cnpj';
const PIX_TYPES=[['cpf','CPF'],['cnpj','CNPJ'],['phone','Celular'],['email','E-mail'],['random','Chave aleatória']];
export function PixSettings({data,api,onSaved}){
 const r=data.restaurant,[msg,setMsg]=useState(''),[busy,setBusy]=useState(false);
 const test=r.pix_key?pixPayload({key:r.pix_key,name:r.pix_name,city:r.pix_city,amount:100,txid:'TESTE'}):'';
 async function save(body){setBusy(true);setMsg('');try{await api('/pix',body);setMsg(body.clear?'Pix removido da conta.':'Pix salvo. Faça o teste de R$ 1,00 abaixo no app do seu banco.');await onSaved()}catch(e){setMsg(e.message)}finally{setBusy(false)}}
 return <section className="panel">
  <div className="section-title"><h2>Pix na conta</h2>{r.pix_key&&<span className="badge delivered">Ativo</span>}</div>
  <p className="muted">O cliente vê o QR Code com o valor exato na conta pelo celular e na pré-conta impressa. O dinheiro cai direto na sua conta; o caixa confere o comprovante e encerra a mesa.</p>
  <form onSubmit={e=>{e.preventDefault();save(Object.fromEntries(new FormData(e.currentTarget)))}}>
   <div className="form-grid"><label className="field">Tipo da chave<select name="type" defaultValue={keyType(r.pix_key)}>{PIX_TYPES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><label className="field">Chave Pix<input name="key" required maxLength={80} defaultValue={r.pix_key} placeholder="Ex.: 12.345.678/0001-90"/></label></div>
   <div className="form-grid"><label className="field">Nome do recebedor<input name="name" required maxLength={60} defaultValue={r.pix_name||r.name}/></label><label className="field">Cidade<input name="city" required maxLength={40} defaultValue={r.pix_city} placeholder="Ex.: São Paulo"/></label></div>
   <div className="opening-actions"><button className="btn primary" disabled={busy}>{busy?'Salvando…':'Salvar Pix'}</button>{r.pix_key&&<button type="button" className="btn" disabled={busy} onClick={()=>save({clear:true})}>Remover Pix</button>}</div>
  </form>
  {msg&&<p role="status" className="alert">{msg}</p>}
  {test&&<details className="pix-test"><summary><QrCode size={16}/> Testar com R$ 1,00</summary><PixBox payload={test} amount={100} note="Leia com o app do banco e confira se o nome do recebedor está correto. Não é necessário concluir o pagamento."/></details>}
 </section>;
}

export function DeviceSettings({api}){
 const[list,setList]=useState([]),[msg,setMsg]=useState('');
 const load=()=>api('/devices').then(setList).catch(e=>setMsg(e.message));useEffect(()=>{load()},[]);
 return <section className="panel">
  <h2>Aparelhos com entrada por PIN</h2>
  <p className="muted">Autorize os tablets e celulares fixos do restaurante. Neles, garçons e cozinha entram só com um PIN de 6 números, sem e-mail e senha. Em aparelhos não autorizados, o PIN não funciona.</p>
  <form className="device-form" onSubmit={async e=>{e.preventDefault();const form=e.currentTarget;try{await api('/devices/trust',Object.fromEntries(new FormData(form)));setMsg('Este aparelho foi autorizado. Ao sair, a tela de PIN aparecerá.');form.reset();load()}catch(err){setMsg(err.message)}}}>
   <label className="field">Nome deste aparelho<input name="name" required maxLength={60} placeholder="Ex.: Tablet da cozinha"/></label>
   <button className="btn primary"><Smartphone size={17}/> Autorizar este aparelho</button>
  </form>
  {msg&&<p role="status" className="alert">{msg}</p>}
  {list.map(d=><div className="user-row" key={d.id}><span><strong>{d.name}</strong><small>Autorizado em {new Date(d.created).toLocaleDateString('pt-BR')}</small></span><button className="cancel-link" onClick={async()=>{try{await api('/devices/revoke',{id:d.id});load()}catch(e){setMsg(e.message)}}}><Trash2 size={14}/> Revogar</button></div>)}
 </section>;
}

export function TeamPin({user,api,onDone}){
 const[pin,setPin]=useState(''),[err,setErr]=useState('');
 async function call(body){setErr('');try{const r=await api('/users/pin',body);setPin(r.pin||'');onDone()}catch(e){setErr(e.message)}}
 return <span className="team-pin">
  {pin?<span className="pin-reveal" role="status">PIN de {user.name.split(' ')[0]}: <b>{pin}</b><small>Anote agora; ele não aparece de novo.</small><button className="cancel-link" onClick={()=>setPin('')}>Ok</button></span>:<>
   <button className="btn" onClick={()=>call({id:user.id})}><KeyRound size={15}/>{user.has_pin?'Novo PIN':'Gerar PIN'}</button>
   {!!user.has_pin&&<button className="cancel-link" onClick={()=>call({id:user.id,remove:true})}>Remover PIN</button>}
  </>}
  {err&&<small className="error-text">{err}</small>}
 </span>;
}

export function PinLogin({device,api,onLogin,onEmail}){
 const[pin,setPinState]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const value=useRef(''),sending=useRef(false);
 const setPin=v=>{value.current=v;setPinState(v)};
 async function submit(v){if(sending.current)return;sending.current=true;setBusy(true);setError('');try{await api('/login-pin',{pin:v});onLogin()}catch(e){setError(e.message);setPin('')}finally{sending.current=false;setBusy(false)}}
 function press(d){if(sending.current)return;const v=(value.current+d).slice(0,6);setPin(v);if(v.length===6)submit(v)}
 const erase=()=>{if(!sending.current)setPin(value.current.slice(0,-1))};
 useEffect(()=>{const key=e=>{if(/^\d$/.test(e.key))press(e.key);else if(e.key==='Backspace')erase()};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[]);
 return <div className="pin-login">
  {device.logo?<img src={device.logo} alt="" width="64" height="64"/>:null}
  <span className="eyebrow">{device.device}</span>
  <h2>{device.restaurant}</h2>
  <p className="muted">Digite seu PIN de 6 números.</p>
  <div className="pin-dots" aria-label={`${pin.length} de 6 números digitados`}>{[0,1,2,3,4,5].map(i=><i key={i} className={i<pin.length?'on':''}/>)}</div>
  {error&&<p className="error-text" role="alert">{error}</p>}
  <div className="pin-pad">{['1','2','3','4','5','6','7','8','9'].map(d=><button key={d} onClick={()=>press(d)} disabled={busy}>{d}</button>)}<span/><button onClick={()=>press('0')} disabled={busy}>0</button><button aria-label="Apagar" onClick={erase} disabled={busy}><Delete size={22}/></button></div>
  <button className="text-button" onClick={onEmail}><Mail size={16}/> Entrar com e-mail e senha</button>
 </div>;
}
