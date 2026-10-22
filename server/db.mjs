import {DatabaseSync} from 'node:sqlite';
export function database(path){
 const sql=new DatabaseSync(path);sql.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
 const wrap=(query,params=[])=>({bind(...args){return wrap(query,args)},async first(){return sql.prepare(query).get(...params)||null},async all(){return {results:sql.prepare(query).all(...params)}},run(){const x=sql.prepare(query).run(...params);return Promise.resolve({meta:{changes:Number(x.changes)}})},runSync(){const x=sql.prepare(query).run(...params);return {meta:{changes:Number(x.changes)}}}});
 return {prepare:wrap,async batch(statements){sql.exec('BEGIN IMMEDIATE');try{const out=statements.map(s=>s.runSync());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}},exec:q=>sql.exec(q),close:()=>sql.close()};
}
