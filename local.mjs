import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import worker from './dist/server/index.js'
export function setup(){
 const db=new DatabaseSync(':memory:')
 for(const {tag} of JSON.parse(readFileSync('drizzle/meta/_journal.json')).entries)db.exec(readFileSync('drizzle/'+tag+'.sql','utf8'))
 const DB={prepare:q=>({bind:(...a)=>({first:()=>db.prepare(q).get(...a),run:()=>({meta:db.prepare(q).run(...a)})})}),batch:ops=>{
  db.exec('BEGIN')
  try{const results=ops.map(o=>o.run());db.exec('COMMIT');return results}
  catch(e){db.exec('ROLLBACK');throw e}
 }}
 return {DB,db}
}
if(process.argv.includes('--preview')){
 const {DB}=setup(),origin='http://127.0.0.1:45007'
 const server=createServer(async(req,res)=>{
  const chunks=[]
  for await(const chunk of req)chunks.push(chunk)
  const r=await worker.fetch(new Request(origin+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined}),{DB})
  res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()))
 })
 server.listen(45007,'127.0.0.1',()=>console.log(origin))
 setTimeout(()=>server.close(),900000).unref()
}
