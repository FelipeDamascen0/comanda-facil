const dayMs=86400000;
const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
export function validateSchedule(value){
 if(!Array.isArray(value)||value.length!==7)throw new Error('Informe os horários dos sete dias da semana.');
 for(const slots of value){if(!Array.isArray(slots)||slots.length>2)throw new Error('Use até dois períodos por dia.');for(const s of slots){if(!s||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(s.end)||s.start===s.end)throw new Error('Informe abertura e fechamento diferentes, no formato HH:MM.');}}
 return value;
}
// All service dates are evaluated at UTC-03 (Brasília), independently of browser timezone.
export function opening(r,stamp=Date.now()){
 if(r.hours_mode!=='auto'&&r.override_until>stamp)return {open:r.hours_mode==='open',mode:r.hours_mode,until:r.override_until,key:'override:'+r.override_until,message:r.hours_mode==='open'?'Loja aberta excepcionalmente':'Loja fechada temporariamente'};
 let schedule;try{schedule=validateSchedule(JSON.parse(r.schedule))}catch{return {open:false,mode:'auto',message:'Horário ainda não configurado'}}
 const local=new Date(stamp-10800000),date=local.toISOString().slice(0,10),base=Date.parse(date+'T00:00:00-03:00'),weekday=local.getUTCDay();
 for(const offset of [-1,0])for(const slot of schedule[(weekday+offset+7)%7]){const a=base+offset*dayMs+minutes(slot.start)*60000,b=base+offset*dayMs+(minutes(slot.end)+(minutes(slot.end)<minutes(slot.start)?1440:0))*60000;if(stamp>=a&&stamp<b)return {open:true,mode:'auto',until:b,key:String(a),message:'Loja aberta'};}
 return {open:false,mode:'auto',message:'Loja fechada. Volte no horário de atendimento.'};
}
export function scheduleLabel(schedule){const names=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];return schedule.map((slots,i)=>names[i]+': '+(slots.length?slots.map(s=>s.start+' às '+s.end+(s.end<s.start?' (+1 dia)':'')).join(' / '):'fechado')).join(' · ')}
