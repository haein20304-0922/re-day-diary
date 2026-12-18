import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './worker/index.js'
const db=new DatabaseSync(':memory:')
for(const f of ['0000_diary','0001_planner','0002_goal_checks'])db.exec(readFileSync('drizzle/'+f+'.sql','utf8'))
const DB={prepare:q=>({q,bind:(...args)=>({q,args,first:()=>db.prepare(q).get(...args)})}),batch:ops=>ops.map(({q,args=[]})=>({results:db.prepare(q).all(...args)}))}
const post=async obj=>{
 const r=await worker.fetch(new Request('https://test.local/api',{method:'POST',headers:{'content-type':'application/json',origin:'https://test.local'},body:JSON.stringify(obj)}),{DB})
 assert.equal(r.status,200)
}
const read=async (p='/api')=>(await worker.fetch(new Request('https://test.local'+p),{DB})).json()
const uid=()=>crypto.randomUUID()
const planId=uid(),taskId=uid()
const attack='<script>alert(1)</script>'
const p={op:'plan',create:true,id:planId,title:attack,start:'2026-01-01',end:'2026-01-02',priority:1,success:'test',minutes:120,improvement:''}
await post(p)
for(let i=0;i<2;i++)await post({op:'goal',planId,value:true})
const checked=await read()
assert.equal(checked.goal_checks.length,1)
assert.equal(checked.tasks.length+checked.logs.length+checked.completions.length,0)
assert.deepEqual(checked.goal_checks,(await read('/export.json')).goal_checks)
await post({op:'goal',planId,value:false})
assert.equal((await read()).goal_checks.length,0)
console.log('PASS: independent goal check, duplicate, export and undo')
await post({...p,title:'changed',create:false})
const task={op:'task',id:taskId,create:true,title:attack,due:p.end,priority:2,tag:'study',minutes:30,planId}
await post(task)
for(let i=0;i<2;i++)await post({op:'log',taskId,id:uid(),start:p.start+'T09:00',end:p.start+'T09:15',minutes:10,reason:attack})
for(let i=0;i<2;i++)await post({op:'done',taskId,value:true})
await post({op:'review',planId,note:attack,next:'next'})
const data=await read()
assert.equal(data.versions[0].title,attack)
assert.equal(data.versions[1].title,'changed')
assert.equal(data.tasks[0].minutes,30)
assert.equal(data.completions.length,1)
assert.equal(data.logs.length,2)
assert.deepEqual(data,await read('/export.json'))
const js=readFileSync('app.js','utf8').split("$('edit').onsubmit=")[0]
const renderTest=new Function('data','assert',js+`
db=data;tasks=data.tasks;plan=db.versions[1];review=db.reviews[0]
assert(summary(plan,true).includes('data-goal='))
assert(!summary(plan).includes('data-goal='))
const h=report()+reviewCard()+summary(plan)
assert(!h.includes('<script>'))
assert(h.includes('&lt;script&gt;'))
assert(h.includes('막힘<b>1개'))
assert(h.includes('지연<b>0개'))
assert(h.includes('차이<b>-10분'))
assert(h.includes('완료<b>1개'))
`)
renderTest(data,assert)
await post({op:'done',taskId,value:false})
assert.equal((await read()).completions.length,0)
await post({...task,create:false,title:'updated'})
assert.equal((await read()).tasks[0].title,'updated')
await post({op:'remove',table:'tasks',id:taskId})
assert.equal((await read()).tasks[0].deleted,1)
console.log('PASS: history, tasks, logs, double completion, undo, export, report, XSS escaping')
const ids=Array.from({length:5},uid)
for(const [i,id] of ids.entries())await post({...task,id,title:'item'+i,due:i<2?'2001-01-01':'2099-01-02',priority:i%3+1})
for(const id of ids.slice(0,3))await post({op:'log',id:uid(),taskId:id,start:p.start+'T10:00',end:p.start+'T10:15',minutes:15,reason:id===ids[0]?'delay':''})
await post({op:'done',taskId:ids[0],value:true})
await post({...p,id:uid(),improvement:'next',title:'next plan'})
const refreshed=await read()
assert.deepEqual(refreshed,await read('/export.json'))
assert.equal(refreshed.versions.at(-1).improvement,refreshed.reviews[0].next)
new Function('data','assert',js+`
db=data;tasks=db.tasks.filter(t=>!t.deleted);plan=db.versions[1];review=db.reviews[0]
const h=report()
for(const s of ['계획<b>5개','완료<b>1개','지연<b>1개','막힘<b>1개','예상<b>150분','실제<b>45분','차이<b>-105분','달성률<b>20%'])assert(h.includes(s),s)
metric='지연';assert(report().includes('item1')&&!report().includes('item0'))
metric='실제';assert(report().includes('item2')&&!report().includes('item3'))
from='2099-02-01';assert(report().includes('차이<b>0분'))
const result={};const document={getElementById:()=>result}
keyword='item3';list();assert(result.innerHTML.includes('item3')&&!result.innerHTML.includes('item1'))
keyword='';statusFilter='완료';list();assert(result.innerHTML.includes('item0')&&!result.innerHTML.includes('item1'))
statusFilter='';sort='priority';list();assert(result.innerHTML.indexOf('item3')<result.innerHTML.indexOf('item2'))
`)(refreshed,assert)
console.log('PASS: 5 tasks, 3 logs, date range, overdue, evidence, next plan, filtering and sorting')
