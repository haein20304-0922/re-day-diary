const html="__PAGE__"
const encoder=new TextEncoder()
const hex=b=>Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)))
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(s)))
const ttl=8*3600
const cookie=(token='',secs=0)=>'__Host-reday='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+secs
const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}
const reply=(data,status=200,extra={})=>Response.json(data,{status,headers:{...headers,...extra}})
function fail(status,message){throw Object.assign(new Error(message),{status})}
const check=(x,m='입력값을 확인해 주세요.')=>{if(!x)fail(400,m)}
const unavailable=()=>fail(404,'기록을 찾을 수 없어요.')
const denied=()=>reply({error:'로그인이 필요해요.'},401,{'Set-Cookie':cookie()})
async function hash(password,salt=random(16)){
 const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits'])
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encoder.encode(salt),iterations:100000},key,256)
 return 'pbkdf2-sha256$100000$'+salt+'$'+hex(bits)
}
function equal(a,b){
 if(a.length!==b.length)return false
 let diff=0
 for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i)
 return diff===0
}
const authError='아이디 또는 비밀번호를 확인해 주세요.'
const str=(x,n=200)=>typeof x==='string'&&x.length<=n
const text=(x,n)=>str(x,n)&&x.trim().length>0
const uuid=x=>str(x,36)&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x)
const date=x=>str(x,10)&&/^20\d\d-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().startsWith(x)
const instant=x=>str(x,16)&&date(x.slice(0,10))&&/^T([01]\d|2[0-3]):[0-5]\d$/.test(x.slice(10))
const minutes=x=>Number.isInteger(x)&&x>=0&&x<=525600
const entitled=(items,id)=>items.find(x=>x.id===id&&!x.deleted)||unavailable()
const empty=()=>({plans:[],versions:[],tasks:[],logs:[],goal_checks:[],reviews:[],completions:[],days:[],study:null,draft:null})
const dayAt=t=>new Date(t+32400000).toISOString().slice(0,10)
const ruleFields=['question','metric','unit','rule']
function rules(b){
 for(const k of ruleFields)check(text(b[k],k==='unit'?12:120))
 return Object.fromEntries(ruleFields.map(k=>[k,b[k].trim()]))
}
function observation(d,b,now){
 const s=d.study,day=dayAt(Date.parse(now)),n=s?.rows.length||0
 const round=d.studyHistory?.length||0
 if(b.op!=='draft')check((b.round??0)===round,'관찰이 바뀌었어요. 새로고침해 주세요.')
 if(b.op==='restart'){
  const last=s?.rows.at(-1)
  check(n>0&&b.day===day&&b.last===(last.updated||last.at)&&b.changeAt===(s.change?.at||null),'기록이 바뀌었어요. 새로고침해 주세요.')
  const reuse=last.day===day
  check(!reuse||n>1,'오늘 이미 새 관찰을 시작했어요.')
  const rows=reuse?[{day,value:last.value,note:last.note,at:now,sourceAt:last.updated||last.at}]:[]
  ;(d.studyHistory??=[]).push({...s,archivedAt:now})
  d.study={...rules(s),startedAt:now,rows,change:null}
  return
 }
 if(b.op==='draft'){
  check(Array.isArray(b.values)&&b.values.length===5&&b.values.every(amount)&&text(b.newRule,120)&&text(b.why,300))
  d.draft={...rules(b),values:b.values,newRule:b.newRule,why:b.why};return
 }
 if(b.op==='change'){
  check(n===2&&!s.change&&text(b.newRule,120)&&b.newRule.trim()!==s.rule&&text(b.why,300),'2일차 후 새 규칙과 이유를 입력해 주세요.')
  s.change={newRule:b.newRule.trim(),why:b.why,at:now,days:s.rows.map(r=>r.day)}
  return
 }
 check(!b.day||b.day===day,'서울 날짜가 바뀌었어요. 새로고침해 주세요.')
 check(amount(b.value)&&str(b.note,500),'관찰값과 메모를 확인해 주세요.')
 if(!s)d.study={...rules(b),rows:[],change:null}
 const rows=d.study.rows,existing=rows.find(x=>x.day===day)
 if(existing){
  check(b.replace===day,'오늘 기록이 있어요. 새로고침 후 수정해 주세요.')
  existing.value=b.value;existing.note=b.note;existing.updated=now;return
 }
 check(!b.replace&&n<5&&(!n||day>rows.at(-1).day),'서울 날짜와 기록 순서를 확인해 주세요.')
 check(n!==2||s.change,'먼저 계획 규칙을 한 번 변경하세요.')
 rows.push({day,value:b.value,note:b.note,at:now})
}
const amount=x=>Number.isInteger(x)&&x>=0&&x<=1000000
function mutate(d,b,now){
 const {op,id,planId,taskId,title,start,end,priority,success,minutes:m,improvement,due,tag,reason,next,note}=b
 const plan=k=>entitled(d.plans,k)
 const task=k=>{const t=entitled(d.tasks,k);plan(t.planId);return t}
 const common=uuid(id)&&text(title)&&[1,2,3].includes(priority)&&minutes(m)
 switch(op){
 case 'draft':case 'record':case 'change':case 'restart':return observation(d,b,now)
 case 'plan':
  check(common&&date(start)&&date(end)&&start<=end&&text(success,600)&&str(improvement,400))
  if(b.create===true){check(!d.plans.some(p=>p.id===id));d.plans.push({id,created:now,deleted:0})}else plan(id)
  d.versions.push({id:crypto.randomUUID(),planId:id,title,start,end,priority,success,minutes:m,improvement,saved:now});break
 case 'task':{
  plan(planId);check(common&&date(due)&&str(tag,80))
  const row={id,planId,title,due,priority,tag,minutes:m,deleted:0}
  if(b.create===true){check(!d.tasks.some(t=>t.id===id));d.tasks.push(row)}
  else{const t=task(id);check(t.planId===planId);Object.assign(t,row)}
  break}
 case 'log':{
  task(taskId);check(uuid(id)&&instant(start)&&instant(end)&&start<=end&&minutes(m)&&str(reason,500))
  const old=d.logs.find(l=>l.id===id),row={id,taskId,start,end,minutes:m,reason}
  if(old){check(old.taskId===taskId);Object.assign(old,row)}
  else{if(!b.create)unavailable();d.logs.push(row)}
  break}
 case 'goal':case 'done':{
  const [key,field,k]=op==='goal'?['goal_checks','planId',plan(planId).id]:['completions','taskId',task(taskId).id]
  check(typeof b.value==='boolean')
  if(!b.value)d[key]=d[key].filter(c=>c[field]!==k)
  else if(!d[key].some(c=>c[field]===k))d[key].push({[field]:k,saved:now})
  break}
 case 'review':
  plan(planId);check(str(note,2000)&&str(next,400))
  d.reviews=d.reviews.filter(r=>r.planId!==planId);d.reviews.push({planId,note,next,saved:now});break
 case 'remove':
  if(b.table==='plans')plan(id).deleted=1
  else if(b.table==='tasks')task(id).deleted=1
  else if(b.table==='logs'){entitled(d.logs,id);d.logs=d.logs.filter(l=>l.id!==id)}
  else if(b.table==='reviews'){plan(id);d.reviews=d.reviews.filter(r=>r.planId!==id)}
  else unavailable()
  break
 default:fail(400,'알 수 없는 요청입니다.')
 }
}

function migrate(d,src){
 check(src&&['plans','versions','tasks','logs','reviews','completions','goal_checks','days'].every(k=>Array.isArray(src[k]))&&!src.days.length,'6번 다이어리에서 받은 JSON을 선택해 주세요.')
 check(!d.imported,'이미 이전한 계정이에요.')
 const stamped=s=>{check(str(s,32)&&new Date(s).toISOString()===s);return s}
 const map=new Map(),newId=k=>{check(uuid(k)&&!map.has(k));const id=crypto.randomUUID();map.set(k,id);return id}
 for(const p of src.plans){
  const id=newId(p.id),versions=src.versions.filter(v=>v.planId===p.id)
  check(versions.length>0)
  versions.forEach((v,i)=>mutate(d,{...v,op:'plan',create:i===0,id},stamped(v.saved)))
  d.plans.at(-1).created=stamped(p.created)
 }
 for(const t of src.tasks)mutate(d,{...t,create:true,op:'task',id:newId(t.id),planId:map.get(t.planId)})
 for(const l of src.logs)mutate(d,{...l,create:true,op:'log',id:newId(l.id),taskId:map.get(l.taskId)})
 for(const r of src.reviews)mutate(d,{...r,op:'review',planId:map.get(r.planId)},stamped(r.saved))
 for(const c of src.completions)mutate(d,{op:'done',taskId:map.get(c.taskId),value:true},stamped(c.saved))
 for(const c of src.goal_checks)mutate(d,{op:'goal',planId:map.get(c.planId),value:true},stamped(c.saved))
 for(const table of ['tasks','plans'])for(const row of src[table])if(row.deleted)entitled(d[table],map.get(row.id)).deleted=1
 d.imported={at:new Date(Date.now()).toISOString(),plans:src.plans.length,tasks:src.tasks.length,logs:src.logs.length}
}
async function handle(req,{DB}){
 const url=new URL(req.url),path=url.pathname,post=req.method==='POST'
 const sql=(q,...args)=>DB.prepare(q).bind(...args)
 if(req.method==='GET'&&['/','/home','/archive','/observe'].includes(path)){
  const nonce=random(16)
  return new Response(html.replace('<script>','<script nonce="'+nonce+'">'),{headers:{...headers,'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'nonce-"+nonce+"'; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; font-src 'self' https://cdn.jsdelivr.net; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'"}})
 }
 let b={}
 if(post){
  if(req.headers.get('origin')!==url.origin||req.headers.get('content-type')?.split(';')[0]!=='application/json')return reply({error:'요청 거부'},403)
  const raw=await req.text()
  check(raw.length<=350000)
  b=JSON.parse(raw);check(b&&typeof b==='object'&&!Array.isArray(b))
 }else if(req.method!=='GET')return reply({},405)
 if(post&&path==='/reset'){
  const error='아이디와 복구 코드를 확인해 주세요.'
  check(str(b.login,24)&&str(b.code,80),error)
  check(str(b.password,128)&&b.password.trim().length>=8,'새 비밀번호는 8~128자로 입력하세요.')
  const code=b.code.replace(/[\s-]/g,'').toLowerCase()
  check(/^[a-f0-9]{32}$/.test(code),error)
  const login=b.login.trim().toLowerCase(), proof=await digest(code)
  const next=await hash(b.password)
  const [result]=await DB.batch([
   sql('UPDATE accounts SET verifier=?, recovery=NULL WHERE login=? AND recovery=?',next,login,proof),
   sql('DELETE FROM sessions WHERE owner IN (SELECT id FROM accounts WHERE login=? AND verifier=?)',login,next)
  ])
  check(result.meta.changes===1,error)
  return reply({ok:true})
 }
 if(post&&['/login','/join'].includes(path)){
  check(str(b.login,50)&&str(b.password,128),authError)
  const login=b.login.trim().toLowerCase()
  if(path==='/join'){
   check(/^[a-z0-9_]{8,12}$/.test(login)&&b.password.length>=8&&b.password.trim().length>=8,'아이디는 영문·숫자·밑줄 8~12자, 비밀번호는 8~128자로 입력하세요.')
   const result=await sql('INSERT OR IGNORE INTO accounts(id,login,verifier,diary) VALUES(?,?,?,?)',crypto.randomUUID(),login,await hash(b.password),JSON.stringify(empty())).run()
   return result.meta.changes?reply({ok:true},201):reply({error:'사용할 수 없는 아이디예요.'},409)
  }
  const account=await sql('SELECT id,verifier FROM accounts WHERE login=?',login).first()
  const candidate=await hash(b.password,account?.verifier.split('$')[2])
  if(!account||!equal(candidate,account.verifier))return reply({error:authError},401)
  const token=random(32)
  const [,res]=await DB.batch([sql('DELETE FROM sessions WHERE expires<=?',Date.now()),sql('INSERT INTO sessions(digest,owner,expires) SELECT ?,id,? FROM accounts WHERE id=? AND verifier=?',await digest(token),Date.now()+ttl*1000,account.id,account.verifier)])
  if(!res.meta.changes)return denied()
  return reply({ok:true},200,{'Set-Cookie':cookie(token,ttl)})
 }
 const token=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-reday=([a-f0-9]{64})(?:;|$)/)?.[1]
 if(!token)return denied()
 const key=await digest(token)
 const a=await sql('SELECT a.* FROM accounts a JOIN sessions s ON s.owner=a.id WHERE s.digest=? AND s.expires>?',key,Date.now()).first()
 if(!a)return denied()
 if(post&&path==='/logout'){
  await sql('DELETE FROM sessions WHERE digest=?',key).run()
  return reply({ok:true},200,{'Set-Cookie':cookie()})
 }
 if(post&&['/password','/delete','/recovery'].includes(path)){
  check(str(b.password,128)&&equal(await hash(b.password,a.verifier.split('$')[2]),a.verifier),'현재 비밀번호를 확인해 주세요.')
  if(path==='/recovery'){
   const code=random(16)
   const result=await sql('UPDATE accounts SET recovery=? WHERE id=? AND verifier=? AND EXISTS (SELECT 1 FROM sessions WHERE owner=? AND digest=? AND expires>?)',await digest(code),a.id,a.verifier,a.id,key,Date.now()).run()
   if(!result.meta.changes)return denied()
   return reply({code:code.match(/.{4}/g).join('-')})
  }
  if(path==='/delete'){
   await sql('DELETE FROM accounts WHERE id=? AND verifier=?',a.id,a.verifier).run()
  }else{
   check(str(b.newPassword,128)&&b.newPassword.trim().length>=8&&b.newPassword!==b.password,'새 비밀번호를 8~128자로 입력하세요.')
   await DB.batch([sql('UPDATE accounts SET verifier=?, recovery=NULL WHERE id=? AND verifier=?',await hash(b.newPassword),a.id,a.verifier),sql('DELETE FROM sessions WHERE owner=?',a.id)])
  }
  return reply({ok:true},200,{'Set-Cookie':cookie()})
 }
 const d=JSON.parse(a.diary)
 if(!post){
  if(path==='/api')return reply({...d,login:a.login,serverDay:dayAt(Date.now())})
  if(path==='/export.json')return reply({...d,login:a.login},200,{'Content-Disposition':'attachment; filename="re-day-personal.json"'})
  if(path.startsWith('/api/plan/')){
   const id=path.slice(10);entitled(d.plans,id)
   return reply(d.versions.filter(v=>v.planId===id).at(-1))
  }
  unavailable()
 }
 if(path!=='/api')unavailable()
 if(b.op==='import')migrate(d,b.data)
 else mutate(d,b,new Date(Date.now()).toISOString())
 const data=JSON.stringify(d)
 check(data.length<430000,'저장 용량이 부족합니다. 내보내기를 먼저 해 주세요.')
 const res=await sql('UPDATE accounts SET diary=?, revision=revision+1 WHERE id=? AND revision=? AND EXISTS(SELECT 1 FROM sessions WHERE owner=? AND digest=? AND expires>?)',data,a.id,a.revision,a.id,key,Date.now()).run()
 if(!res.meta.changes)fail(409,'다른 창에서 기록이 바뀌었어요. 새로고침 후 확인해 주세요.')
 return reply({ok:true})
}
export default {async fetch(req,env){
 try{return await handle(req,env)}
 catch(e){return reply({error:e.status?e.message:'요청을 처리할 수 없어요.'},e.status||((e instanceof SyntaxError||e instanceof RangeError||e instanceof TypeError)?400:500))}
}}
