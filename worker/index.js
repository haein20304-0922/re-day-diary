const html = "__PAGE__"
const source = "__ZIP__"
function validDay(day){
 return typeof day==='string' && /^20\d\d-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)) && new Date(day).toISOString().startsWith(day)
}
export default {
 async fetch(req,{DB}){
 const u=new URL(req.url)
 if(u.pathname==='/source.zip')return new Response(Uint8Array.from(atob(source),c=>c.charCodeAt(0)),{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename=re-day.zip'}})
 if(u.pathname==='/')return new Response(html,{headers:{'Content-Type':'text/html;charset=utf-8','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com; font-src 'self' https://cdn.jsdelivr.net https://fonts.gstatic.com; object-src 'none'; base-uri 'none'; form-action 'self'"}})
 const reply=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store'}})
 const sql=(q,...a)=>DB.prepare(q).bind(...a)
 try{
 if(req.method==='GET'&&['/api','/export.json'].includes(u.pathname)){
 const tables=['plans','versions','tasks','logs','completions','reviews','days','goal_checks']
 const rows=await DB.batch(tables.map(t=>DB.prepare('SELECT * FROM '+t+' ORDER BY rowid')))
 const data=Object.fromEntries(tables.map((t,i)=>[t,rows[i].results]))
 const res=reply(data)
 if(u.pathname==='/export.json')res.headers.set('Content-Disposition','attachment; filename="re-day-data.json"')
 return res
 }
 if(req.method!=='POST'||u.pathname!=='/api'||req.headers.get('origin')!==u.origin||req.headers.get('content-type')!=='application/json')return reply({},403)
 const body=await req.text()
 if(body.length>16000)return reply({},413)
 const check=v=>{if(!v)throw new TypeError('invalid')}
 const b=JSON.parse(body)
 check(b&&typeof b==='object')
 const {op,id,planId,taskId,title,start,end,priority,success,minutes,improvement,due,tag,reason,next,note}=b
 const uuid=x=>typeof x==='string'&&/^[a-f0-9-]{36}$/.test(x)
 const str=(x,n=200)=>typeof x==='string'&&x.length<=n
 const validTime=x=>str(x,16)&&x.length===16&&validDay(x.slice(0,10))&&/T([01]\d|2[0-3]):[0-5]\d$/.test(x)
 const now=new Date().toISOString()
 const planExists=async pid=>uuid(pid)&&await sql('SELECT id FROM plans WHERE id=? AND deleted=0',pid).first()
 const taskExists=async tid=>uuid(tid)&&await sql('SELECT t.id FROM tasks t JOIN plans p ON t.planId=p.id WHERE t.id=? AND t.deleted=0 AND p.deleted=0',tid).first()
 const timed=Number.isInteger(minutes)&&minutes>=0&&minutes<=525600
 const common=uuid(id)&&str(title)&&title.trim()&&[1,2,3].includes(priority)&&timed
 let ops=[]
 switch(op){
 case 'plan':
 check(common&&validDay(start)&&validDay(end)&&end>=start&&str(success,600)&&success.trim()&&str(improvement,400))
 if(b.create)ops.push(sql('INSERT INTO plans(id,created) VALUES(?,?)',id,now))
 else check(await planExists(id))
 ops.push(sql('INSERT INTO versions VALUES(?,?,?,?,?,?,?,?,?,?)',crypto.randomUUID(),id,title,start,end,priority,success,minutes,improvement,now))
 break
 case 'task':
 check(common&&validDay(due)&&str(tag,80)&&await planExists(planId))
 if(b.create)ops.push(sql('INSERT INTO tasks(id,planId,title,due,priority,tag,minutes) VALUES(?,?,?,?,?,?,?)',id,planId,title,due,priority,tag,minutes))
 else ops.push(sql('UPDATE tasks SET title=?,due=?,priority=?,tag=?,minutes=? WHERE id=? AND planId=? AND deleted=0',title,due,priority,tag,minutes,id,planId))
 break
 case 'log':
 check(uuid(id)&&validTime(start)&&validTime(end)&&end>=start&&timed&&str(reason,500)&&await taskExists(taskId))
 ops.push(sql('INSERT INTO logs VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET start=excluded.start,end=excluded.end,minutes=excluded.minutes,reason=excluded.reason WHERE logs.taskId=excluded.taskId',id,taskId,start,end,minutes,reason))
 break
 case 'goal':
 check(typeof b.value==='boolean'&&await planExists(planId))
 ops.push(b.value?sql('INSERT OR IGNORE INTO goal_checks VALUES(?,?)',planId,now):sql('DELETE FROM goal_checks WHERE planId=?',planId))
 break
 case 'done':
 check(typeof b.value==='boolean'&&await taskExists(taskId))
 ops.push(b.value?sql('INSERT OR IGNORE INTO completions VALUES(?,?)',taskId,now):sql('DELETE FROM completions WHERE taskId=?',taskId))
 break
 case 'review':
 check(str(note,2000)&&str(next,400)&&await planExists(planId))
 ops.push(sql('INSERT OR REPLACE INTO reviews VALUES(?,?,?,?)',planId,note,next,now))
 break
 case 'remove':
 check(uuid(id)&&['plans','tasks','logs','reviews'].includes(b.table))
 ops.push(sql(({plans:'UPDATE plans SET deleted=1 WHERE id=?',tasks:'UPDATE tasks SET deleted=1 WHERE id=?',logs:'DELETE FROM logs WHERE id=?',reviews:'DELETE FROM reviews WHERE planId=?'})[b.table],id))
 break
 default:return reply({},400)
 }
 await DB.batch(ops)
 return reply({ok:true})
 }catch(e){return reply({},e instanceof SyntaxError||e instanceof TypeError?400:500)}
 }
}
