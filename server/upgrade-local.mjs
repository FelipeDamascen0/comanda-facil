import fs from 'node:fs';
import {DatabaseSync,backup} from 'node:sqlite';
const file=process.env.DB_PATH||'.data/comanda-facil.sqlite';
if(!fs.existsSync(file))throw new Error('Banco não encontrado. Use bootstrap em uma instalação nova.');
const db=new DatabaseSync(file);
if(!db.prepare('PRAGMA table_info(restaurants)').all().some(c=>c.name==='schedule')){
 await backup(db,file+'.before-hours-'+Date.now()+'.bak');
 db.exec('BEGIN IMMEDIATE');try{db.exec(fs.readFileSync(new URL('./migrations/0004.sql',import.meta.url),'utf8'));db.exec('COMMIT');console.log('Horários e uploads instalados; backup preservado.')}catch(e){db.exec('ROLLBACK');throw e}
}else console.log('Migração de horários e uploads já aplicada.');
if(!db.prepare('PRAGMA table_info(visits)').all().some(c=>c.name==='checkout_locked')){await backup(db,file+'.before-safety-'+Date.now()+'.bak');db.exec('BEGIN IMMEDIATE');try{db.exec(fs.readFileSync(new URL('./migrations/0005.sql',import.meta.url),'utf8'));db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
if(!db.prepare('PRAGMA table_info(restaurants)').all().some(c=>c.name==='pix_key')){await backup(db,file+'.before-pix-pin-'+Date.now()+'.bak');db.exec('BEGIN IMMEDIATE');try{db.exec(fs.readFileSync(new URL('./migrations/0006.sql',import.meta.url),'utf8'));db.exec('COMMIT');console.log('Pix, PIN da equipe, aparelhos e sinal de mudanças instalados; backup preservado.')}catch(e){db.exec('ROLLBACK');throw e}}
if(!db.prepare('PRAGMA table_info(calls)').all().some(c=>c.name==='pay_method')){await backup(db,file+'.before-pay-method-'+Date.now()+'.bak');db.exec(fs.readFileSync(new URL('./migrations/0007.sql',import.meta.url),'utf8'));console.log('Forma de pagamento no pedido de conta instalada.')}
if(!db.prepare("SELECT name FROM sqlite_master WHERE name='visit_payments'").get()){await backup(db,file+'.before-payments-'+Date.now()+'.bak');db.exec('BEGIN IMMEDIATE');try{db.exec(fs.readFileSync(new URL('./migrations/0008.sql',import.meta.url),'utf8'));db.exec('COMMIT');console.log('Pagamentos parciais instalados.')}catch(e){db.exec('ROLLBACK');throw e}}
console.log(JSON.stringify(db.prepare('SELECT r.name restaurant,t.name table_name,t.qr FROM tables t JOIN restaurants r ON r.id=t.restaurant_id').all()));
db.close();
