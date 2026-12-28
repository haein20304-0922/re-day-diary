import {setup} from './local.mjs'
import api from './worker/index.js'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const {DB,db}=setup()
const password=crypto.randomUUID(),url='https://test.local'
async function call(path,body,token='',status=200,extra={}){
 const r=await api.fetch(new Request(url+path,{method:body?'POST':'GET',headers:{origin:url,'Content-Type':'application/json',cookie:token,...extra},body:body?JSON.stringify(body):undefined}),{DB})
 const raw=await r.text()
 assert(!raw.includes(password))
 assert.equal(r.status,status,path+' '+body?.op+' '+r.status)
 return {data:JSON.parse(raw),cookie:r.headers.get('set-cookie')?.split(';')[0]}
}
const short=password.slice(0,7),eight=password.slice(0,8)
for(const login of ['a'.repeat(7),'a'.repeat(13)])await call('/join',{login,password},'',400)
await call('/join',{login:'a'.repeat(8),password:short},'',400)
for(const login of ['a'.repeat(8),'a'.repeat(12)]){
 await call('/join',{login,password:eight},'',201)
 const {cookie}=await call('/login',{login,password:eight})
 await call('/delete',{password:eight},cookie)
}
console.log('PASS ID 8-12, password 8 without symbols')
{
 const login='recover1',next=crypto.randomUUID()
 await call('/join',{login,password},'',201)
 const {cookie}=await call('/login',{login,password})
 const other=(await call('/login',{login,password})).cookie
 await call('/recovery',{password},'',401)
 await call('/recovery',{password:next},cookie,400)
 const issue=async()=>(await call('/recovery',{password},cookie)).data.code
 const old=await issue(),code=await issue()
 const reset={login,code,password:next}
 await call('/reset',{...reset,code:old},'',400)
 await call('/reset',{...reset,login:'recover2'},'',400)
 await call('/reset',{...reset,password:short},'',400)
 assert(!JSON.stringify((await call('/export.json',null,cookie)).data).includes('recovery'))
 await call('/reset',reset)
 await call('/reset',reset,'',400)
 for(const token of [cookie,other])await call('/api',null,token,401)
 await call('/login',{login,password},'',401)
 const fresh=(await call('/login',{login,password:next})).cookie
 await call('/delete',{password:next},fresh)
 console.log('PASS recovery rotation, wrong account, single use, session revocation and new login')
}
const stats=[]
for(const login of ['test_aaa','test_bbb']){
 await call('/join',{login,password},'',201)
 await call('/join',{login,password},'',409)
 const {cookie}=await call('/login',{login,password})
 const id=crypto.randomUUID()
 await call('/api',{op:'plan',id,title:login,start:'2026-12-21',end:'2026-12-25',minutes:10,success:'test',priority:1,create:true,improvement:''},cookie)
 const taskId=crypto.randomUUID()
 await call('/api',{op:'task',id:taskId,planId:id,create:true,title:'test',priority:2,minutes:10,due:'2026-12-22',tag:'test'},cookie)
 for(let i=0;i<2;i++)await call('/api',{op:'done',taskId,value:true},cookie)
 stats.push({login,cookie,id})
}
const hashes=db.prepare('SELECT verifier FROM accounts').all()
assert.notEqual(hashes[0].verifier,hashes[1].verifier)
console.log('Disposable account A verifier',hashes[0].verifier)
console.log('PASS same password, distinct stored hashes, duplicate join 409')
const bad=await call('/login',{login:'test_aaa',password:crypto.randomUUID()},'',401)
assert.deepEqual(bad.data,(await call('/login',{login:'absent',password},'',401)).data)
for(const [me,other] of [stats,stats.slice().reverse()]){
 const read=async who=>(await call('/api',null,who.cookie)).data
 const before=await read(other)
 const self=await read(me)
 assert.equal(self.completions.length,1)
 assert.equal(self.plans.length,1)
 assert(!JSON.stringify(self).includes(other.id))
 await call('/api/plan/'+me.id,null,me.cookie)
 await call('/api/plan/'+other.id,null,me.cookie,404)
 const edit={op:'plan',id:me.id,title:me.login,start:'2026-12-21',end:'2026-12-25',minutes:10,success:'test',priority:1,improvement:''}
 await call('/api',{...edit,id:other.id},me.cookie,404)
 await call('/api',{op:'remove',table:'plans',id:other.id},me.cookie,404)
 assert.deepEqual(await read(other),before)
 assert.deepEqual((await call('/api?owner='+other.login,null,me.cookie,200,{'X-User-Id':other.login})).data,self)
 await call('/api',{...edit,owner:other.login},me.cookie)
 assert.deepEqual(await read(other),before)
 console.log(me.login,'PASS own GET 200, cross GET/edit/delete 404, query/header/body ignored, other unchanged, duplicate done counted once')
}
const [a,b]=stats
await call('/api',null,'',401)
await call('/export.json',null,'',401)
await call('/api/plan/'+a.id,null,'',401)
await call('/api',{op:'done'},a.cookie,403,{origin:'https://different.invalid'})
await call('/logout',{},a.cookie)
await call('/api',null,a.cookie,401)
await call('/password',{password,newPassword:short},b.cookie,400)
const expiredCode=(await call('/recovery',{password},b.cookie)).data.code
await call('/password',{password,newPassword:eight},b.cookie)
await call('/reset',{login:b.login,code:expiredCode,password},'',400)
await call('/api',null,b.cookie,401)
console.log('PASS anonymous 401, wrong origin 403, logout and password change revoke session 401')
const realNow=Date.now
let day=0
Date.now=()=>Date.parse('2026-12-21T03:00:00Z')+day*86400000
const sign=async()=>(await call('/login',{login:a.login,password})).cookie
let c=await sign()
if(process.argv[2]){
 const data=JSON.parse(readFileSync(process.argv[2]))
 await call('/api',{op:'import',data},c)
 const copy=(await call('/api',null,c)).data
 assert.equal(copy.logs.length,data.logs.length)
 assert.equal(copy.versions.length,data.versions.length+2)
 await call('/api',{op:'import',data},c,400)
 console.log('PASS local T06 import',copy.imported.plans,copy.imported.tasks,copy.imported.logs,'second import blocked')
}
const form={question:'test',metric:'water',unit:'mL',rule:'old',newRule:'new',why:'test',values:[1000,1500,1700,2000,2000]}
await call('/api',{op:'draft',...form},c)
assert.equal((await call('/api',null,c)).data.study,null)
const entry={op:'record',...form,note:'',value:1000}
await call('/api',entry,c)
await call('/api',entry,c,400)
await call('/api',{...entry,replace:'2026-12-21'},c)
await call('/api',{...form,op:'change'},c,400)
for(day=1;day<5;day++){
 await call('/api',null,c,401)
 c=await sign()
 if(day===2){
  await call('/api',entry,c,400)
  await call('/api',{...form,op:'change'},c)
  await call('/api',{...form,op:'change'},c,400)
 }
 await call('/api',{...entry,value:form.values[day]},c)
}
day=4
const out=(await call('/export.json',null,c)).data
assert.equal(new Set(out.study.rows.map(x=>x.day)).size,5)
assert.equal(out.study.rows.reduce((n,x)=>n+x.value,0),8200)
assert.deepEqual(out.study.change.days,['2026-12-21','2026-12-22'])
const restartBody=(study,round,day)=>({op:'restart',round,day,last:study.rows.at(-1).updated||study.rows.at(-1).at,changeAt:study.change?.at||null})
const readStudy=async()=> (await call('/export.json',null,c)).data
const restart=restartBody(out.study,0,'2026-12-25')
await call('/api',restart,c)
await call('/api',restart,c,400)
await call('/api',{...entry,replace:restart.day},c,400)
const fresh=await readStudy()
assert.equal(fresh.study.rows.length,1)
assert.equal(fresh.study.rows[0].value,2000)
assert.equal(fresh.study.change,null)
assert.deepEqual(fresh.studyHistory[0].rows,out.study.rows)
assert.deepEqual(fresh.studyHistory[0].change,out.study.change)
assert.deepEqual(fresh.plans,out.plans)
await call('/api',{...entry,round:1,replace:restart.day,value:100},c)
assert.equal((await readStudy()).studyHistory[0].rows.at(-1).value,2000)
day=5;c=await sign()
await call('/api',{...entry,round:1,value:500,note:'today'},c)
await call('/api',{...form,op:'change',round:1},c)
const two=(await readStudy()).study
await call('/api',restartBody(two,1,'2026-12-26'),c)
const again=await readStudy()
assert.deepEqual(again.studyHistory[1].rows,two.rows)
assert.deepEqual(again.studyHistory[1].change,two.change)
assert.equal(again.study.rows.length,1)
assert.equal(again.study.rows[0].value,500)
assert.equal(again.study.rows[0].note,'today')
assert.equal(again.study.change,null)
await call('/api',restartBody(again.study,2,'2026-12-26'),c,400)
day=6;c=await sign()
await call('/api',restartBody(again.study,2,'2026-12-27'),c)
assert.equal((await readStudy()).study.rows.length,0)
await call('/api',{...entry,round:3},c)
assert.equal((await readStudy()).study.rows.length,1)
console.log('PASS archive, restart, preserve current day only, reject stale edits, export')
await call('/delete',{password},c)
await call('/api',null,c,401)
assert.equal(db.prepare('SELECT count(*) n FROM accounts').get().n,1)
Date.now=realNow
console.log('PASS isolated simulated days, draft excluded, rule change, expiry, export, deletion')
