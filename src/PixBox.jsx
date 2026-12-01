import React,{useEffect,useState} from 'react';
import QRCode from 'qrcode';
import {Copy,Check,QrCode} from 'lucide-react';
const money=n=>(Number(n||0)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});

export const pixImage=payload=>QRCode.toDataURL(payload,{width:520,margin:2,errorCorrectionLevel:'M'});

export default function PixBox({payload,amount,note}){
 const[img,setImg]=useState(''),[copied,setCopied]=useState(false);
 useEffect(()=>{let live=true;if(payload)pixImage(payload).then(src=>live&&setImg(src));else setImg('');return()=>{live=false}},[payload]);
 if(!payload)return null;
 async function copy(){try{await navigator.clipboard.writeText(payload);setCopied(true);setTimeout(()=>setCopied(false),2500)}catch{window.prompt('Copie o código Pix:',payload)}}
 return <div className="pix-box">
  <div className="pix-head"><span className="pix-logo"><QrCode size={18}/></span><div><strong>Pagar com Pix</strong><small>{money(amount)}</small></div></div>
  {img?<img src={img} alt="QR Code Pix" width="200" height="200"/>:<div className="pix-placeholder"/>}
  <button type="button" className="btn w-full" onClick={copy}>{copied?<><Check size={16}/> Código copiado</>:<><Copy size={16}/> Pix copia e cola</>}</button>
  <p>{note||'Depois de pagar, mostre o comprovante à equipe. O caixa confirma o recebimento.'}</p>
 </div>;
}
