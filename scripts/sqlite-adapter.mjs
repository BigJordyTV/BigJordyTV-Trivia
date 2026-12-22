import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function createDB(path=':memory:'){
 const db=new DatabaseSync(path);
 db.exec(readFileSync(new URL('../drizzle/0000_trivia.sql',import.meta.url),'utf8'));
 function prepare(sql){function bound(args=[]){return {async first(){return db.prepare(sql).get(...args)||null},async all(){return {results:db.prepare(sql).all(...args)}},async run(){const result=db.prepare(sql).run(...args);return {meta:{changes:Number(result.changes)}}}}}return {...bound(),bind(...args){return bound(args)}}}
 return {prepare,async batch(list){return Promise.all(list.map(x=>x.run()))},close(){db.close()},raw:db};
}
