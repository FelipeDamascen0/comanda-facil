import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync,backup} from 'node:sqlite';
export function verifyDatabase(file){
 const db=new DatabaseSync(file,{readOnly:true});
 try{if(db.prepare('PRAGMA integrity_check').get().integrity_check!=='ok'||db.prepare('PRAGMA foreign_key_check').all().length)throw new Error('Integridade do banco inválida.');if(!db.prepare("SELECT name FROM sqlite_master WHERE name='restaurants'").get())throw new Error('Arquivo não é um banco do Comanda Fácil.');return true}finally{db.close()}
}
export async function createBackup(file,directory){
 if(!fs.existsSync(file))throw new Error('Banco de origem não encontrado.');fs.mkdirSync(directory,{recursive:true});
 const target=path.resolve(directory,'comanda-facil-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+crypto.randomUUID().slice(0,8)+'.sqlite');
 const db=new DatabaseSync(file,{readOnly:true});try{await backup(db,target)}finally{db.close()}verifyDatabase(target);
 fs.writeFileSync(path.join(directory,'last-verified.json'),JSON.stringify({file:path.basename(target),verifiedAt:new Date().toISOString(),bytes:fs.statSync(target).size},null,2));return target;
}
export async function restoreCopy(source,target){
 if(path.resolve(source)===path.resolve(target)||fs.existsSync(target))throw new Error('Destino deve ser um arquivo novo. Nunca sobrescreva a operação em andamento.');verifyDatabase(source);fs.mkdirSync(path.dirname(path.resolve(target)),{recursive:true});const db=new DatabaseSync(source,{readOnly:true});try{await backup(db,target)}finally{db.close()}verifyDatabase(target);return target;
}
