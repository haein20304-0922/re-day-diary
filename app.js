const $=id=>document.getElementById(id)
const planPicker=$('plans')
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const seoul=(time=Date.now())=>new Date(time+32400000).toISOString().slice(0,16)
const today=()=>seoul().slice(0,10)
const clock=s=>seoul(Date.parse(s)).replace('T',' ')
const rank=['','높음','보통','낮음']
const btn=(action,label,id='',cls='')=>'<button type="button" class="'+cls+'" data-action="'+action+'" data-id="'+esc(id)+'">'+label+'</button>'
const options=(values,val)=>values.map(([k,v])=>'<option value="'+esc(k)+'" '+(k==val?'selected':'')+'>'+esc(v)+'</option>').join('')
const uid=()=>crypto.randomUUID()
let db,plan,plans=[],tasks=[],review,stats=false,busy=false,metric='',from='',to='',keyword='',statusFilter='',sort='due',pending
const logs=t=>db.logs.filter(l=>l.taskId===t.id)
const goal=p=>db.goal_checks.find(c=>c.planId===p.planId)
function goalBox(p){
 const saved=goal(p)?.saved
 return '<label class="goalBox'+(saved?' achieved':'')+'"><input type="checkbox" data-goal="'+p.planId+'" '+(saved?'checked':'')+'><span><b>'+esc(p.success)+'</b><span>'+(saved?'목표 달성 · '+clock(saved)+' (서울)':'목표를 달성하면 체크하세요')+'</span></span></label>'
}
const done=t=>db.completions.some(c=>c.taskId===t.id)
const blocked=t=>logs(t).some(l=>l.reason.trim())
const late=t=>!done(t)&&t.due<today()
const sum=a=>a.reduce((n,x)=>n+x.minutes,0)
const versions=id=>db.versions.filter(v=>v.planId===id)
const tests={'완료':done,'진행 중':t=>!done(t),'지연':late,'막힘':blocked,'실제':t=>logs(t).length>0}
function reset(){metric=keyword=statusFilter=from=to='';sort='due'}
let page='front',picked=today()
const route=()=>page==='front'?location.pathname:'#'+(page==='archive'?'archive/'+picked+(plan?'/'+plan.planId:''):page+(plan?'/'+plan.planId:''))
function navigate(dest,id=plan?.planId,push=true){
 if(!db)return
 if(dest==='front')dest='home'
 page=dest==='stats'?'archive':dest;stats=page==='archive';reset()
 select(id,push)
 if(dest==='stats')focusReport();else window.scrollTo(0,0)
}
function restore(reload=false){
 const [part,id,archivePlan]=location.hash.slice(1).split('/')
 if(part==='archive'&&/^\d{4}-\d\d-\d\d$/.test(id)&&Number.isFinite(Date.parse(id)))picked=id
 const legacy=plans.some(p=>p.planId===part)
 const selected=legacy?part:part==='archive'?archivePlan:id
 const destination=legacy?'home':['home','stats','archive','observe'].includes(part)?part:'home'
 navigate(destination,selected||window.history.state?.planId,false)
}
const pad=n=>String(n).padStart(2,'0')
function shiftMonth(step){
 const d=new Date(picked)
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+step)
 return d.toISOString().slice(0,10)
}
function focusReport(){
 const area=$('summaryArea')
 if(area){area.focus({preventScroll:true});area.scrollIntoView({block:'start'})}
}
function calendar(){
 const month=picked.slice(0,7),first=new Date(month+'-01')
 const length=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
 const entries=plans.map(p=>{
 const items=db.tasks.filter(t=>!t.deleted&&t.planId===p.planId)
 const r=db.reviews.find(v=>v.planId===p.planId)
 const events=items.flatMap(t=>logs(t).map(l=>l.start.slice(0,10)))
 return {p,items,r,events,dates:new Set([...items.map(t=>t.due),...events,goal(p)&&clock(goal(p).saved).slice(0,10),r&&clock(r.saved).slice(0,10),p.start])}
 }).reverse()
 const relevant=e=>e.dates.has(picked)||(e.p.start<=picked&&picked<=e.p.end)
 const cards=(set,details)=>set.map(({p,items,r,events})=>{
 const count=items.filter(done).length
 const due=items.filter(t=>t.due===picked)
 return '<div class="record"><h3>'+esc(p.title)+'</h3><div class="muted">'+p.start+' ~ '+p.end+(items.length?' · 할 일 '+count+'/'+items.length+'개 완료':'')+'</div><p class="goalState">'+(goal(p)?'✓ 목표 달성 · '+clock(goal(p).saved)+' (서울)':'목표 진행 중')+'</p>'+
 (details?'<p>이날 마감 '+due.length+'개 · 실행 '+events.filter(x=>x===picked).length+'건</p>'+due.map(t=>'<div class="short">'+(done(t)?'✓ ':'· ')+esc(t.title)+'</div>').join(''):'')+
 (r?.note?'<p class="excerpt">회고　'+esc(r.note)+'</p>':'')+
 btn('openPlan','다이어리 열기',p.planId,'primary')+btn('openStats','회고 통계',p.planId)+'</div>'
 }).join('')
 let dates='<span></span>'.repeat(first.getUTCDay())
 for(let i=1;i<=length;i++){
 const d=month+'-'+pad(i)
 dates+=btn('pick',i,d,(d===picked?'chosen ':'')+(d===today()?'now ':'')+(entries.some(e=>e.dates.has(d))?'dot':''))
 }
 $('shelf').innerHTML='<div class="row"><h1 class="catTitle">내 기록'+diaryCat('book')+'</h1>'+btn('new','＋ 새 계획','','primary')+'</div><div class="shelves"><article><div class="row">'+btn('pick','이전 달',shiftMonth(-1))+'<h2>'+first.getUTCFullYear()+'년 '+(first.getUTCMonth()+1)+'월</h2>'+btn('pick','다음 달',shiftMonth(1))+'</div><div class="month">'+[...'일월화수목금토'].map(v=>'<span>'+v+'</span>').join('')+dates+'</div><div class="row"><span class="muted">• 계획 시작 · 달성 · 마감 · 실행 · 회고</span>'+btn('pick','오늘',today(),'on')+'</div></article><article><small>daily log</small><h2>'+Number(picked.slice(5,7))+'월 '+Number(picked.slice(8))+'일의 기록</h2>'+(cards(entries.filter(relevant),true)||'<p>이날에 해당하는 계획이 없어요.</p>'+btn('new','이 날짜로 계획 세우기','','primary'))+'</article></div><div id="summaryArea" tabindex="-1"></div><article class="all"><h2>모든 계획</h2>'+(cards(entries,false)||'<p>아직 등록한 계획이 없어요.</p>')+'</article>'
 renderSummary()
}
function renderSummary(){
 const area=$('summaryArea')
 if(!plan){
 area.innerHTML='<article><h2><small>see</small>회고 통계</h2><p class="muted">계획에 할 일을 추가하면 달성률과 예상·실제 시간을 비교할 수 있어요.</p></article>'
 return
 }
 area.innerHTML='<div class="row summaryTitle"><h2>회고 통계</h2><select id="reportPlan" aria-label="통계에 표시할 계획">'+options(plans.map(p=>[p.planId,p.title]),plan.planId)+'</select></div><div class="summaryGrid">'+report(!!metric)+reviewCard()+'</div>'
 $('reportPlan').onchange=e=>{reset();select(e.target.value);focusReport()}
 for(const k of ['from','to'])$(k).onchange=e=>{
 const v=e.target.value
 if(k==='from'&&to&&v>to||k==='to'&&v&&v<from){alert('시작일과 종료일을 확인해 주세요.');renderSummary();return}
 if(k==='from')from=v;else to=v
 renderSummary()
 }
}
function select(id,push=false){
 plan=plans.find(p=>p.planId===id)||plans.at(-1)
 tasks=db.tasks.filter(t=>!t.deleted&&t.planId===plan?.planId)
 window.history[push?'pushState':'replaceState']({planId:plan?.planId},'',route())
 review=db.reviews.find(r=>r.planId===plan?.planId)
 render()
}
async function load(id,initial=false){
 const response=await fetch('/api',{cache:'no-store'})
 if(response.status===401)return loginScreen()
 if(!response.ok)throw Error()
 db=await response.json()
 plans=db.plans.filter(p=>!p.deleted).map(p=>versions(p.id).at(-1))
 if(initial)restore(performance.getEntriesByType('navigation')[0]?.type==='reload');else select(id)
}
function failure(){
 $('message').innerHTML='기록을 읽지 못했어요. 연결을 확인해 주세요. '+btn('reload','다시 시도')
 $('content').textContent='';$('shelf').replaceChildren()
}
async function write(b){
 if(busy)return
 busy=true
 $('edit').inert=true;$('content').inert=true;$('shelf').inert=true
 try{
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})
 if(r.status===401)return loginScreen()
 if(!r.ok)return alert((await r.json()).error)
 $('modal').close()
 $('message').textContent=''
 if(b.op==='plan'||b.op==='task'||b.op==='import'){reset();stats=false;page='home'}
 try{await load(b.op==='plan'?b.id:plan?.planId)}catch{failure()}
 }catch{alert('저장하지 못했어요. 날짜와 입력값, 인터넷 연결을 확인해 주세요.')}
 finally{busy=false;$('edit').inert=false;$('content').inert=false;$('shelf').inert=false}
}
function summary(p,interactive=false){
 return '<p class="muted">'+p.start+' ~ '+p.end+' · 우선순위 '+rank[p.priority]+' · 예상 '+p.minutes+'분</p>'+(interactive?goalBox(p):'<p class="result">성공 기준　'+esc(p.success)+'</p>')+(p.improvement?'<div class="carry">반영한 개선점　'+esc(p.improvement)+'</div>':'')
}
function row(t){
 const ls=logs(t)
 return '<div class="task"><div class="row"><h3 class="'+(done(t)?'checked':'')+'">'+esc(t.title)+'</h3><span class="pill">'+(done(t)?'완료':late(t)?'지연':'진행 중')+(blocked(t)?' · 막힘':'')+'</span></div><p>마감 '+t.due+' · '+rank[t.priority]+(t.tag?' · #'+esc(t.tag):'')+'<br>예상 '+t.minutes+'분 · 실행 '+sum(ls)+'분 · 차이 '+(sum(ls)-t.minutes)+'분</p><div class="compact">'+'<label class="taskCheck"><input type="checkbox" data-task="'+t.id+'" '+(done(t)?'checked':'')+'>'+(done(t)?'완료 취소':'완료')+'</label>'+btn('addLog','＋ 실행 기록',t.id)+btn('task','수정',t.id)+btn('delTask','삭제',t.id)+'</div>'+
 (done(t)?'<p class="muted">완료 기록 1건 · '+clock(db.completions.find(c=>c.taskId===t.id).saved)+' (서울)</p>':'')+
 (ls.length?'<details '+(stats?'open':'')+'><summary>실행 기록 '+ls.length+'건</summary>'+ls.map(l=>'<p>'+l.start.replace('T',' ')+' ~ '+l.end.replace('T',' ')+' · '+l.minutes+'분<br>막힘 사유　'+esc(l.reason||'없음')+btn('log','수정',l.id)+btn('delLog','삭제',l.id)+'</p>').join('')+'</details>':'')+'</div>'
}
function list(){
 const a=tasks.filter(t=>(t.title+' '+t.tag).toLowerCase().includes(keyword.toLowerCase())&&(!statusFilter||tests[statusFilter](t)))
 a.sort((x,y)=>(sort==='due'?x.due.localeCompare(y.due):sort==='priority'?x.priority-y.priority:y.minutes-x.minutes)||x.id.localeCompare(y.id))
 $('list').innerHTML=a.map(row).join('')||'<div class="empty">'+(tasks.length?'조건에 맞는 할 일이 없어요.':'한 가지 목표라면 계획에서 바로 체크하세요. 세부 단계를 기록하려면 할 일을 추가하세요.')+'</div>'
}
function reviewCard(){
 return '<article><h2><small>SEE</small>하루 돌아보기</h2><p class="result">'+esc(review?.note||'기억하고 싶은 일과 아쉬웠던 점을 적어 보세요.')+'</p>'+(review?.next?'<div class="carry">다음 계획에 반영할 점<br>'+esc(review.next)+'<br>'+btn('carry','새 계획에 반영')+'</div>':'')+'<div class="compact">'+btn('review',review?'회고 수정':'회고 작성','', 'primary')+(review?btn('delReview','삭제'):'')+(stats?'':btn('stats','내 기록에서 통계 보기'))+'</div></article>'
}
function report(expanded=true){
 const a=tasks.filter(t=>(!from||t.due>=from)&&(!to||t.due<=to))
 const actual=sum(a.flatMap(logs)),expected=sum(a)
 const counts={'계획':a.length,'완료':a.filter(done).length,'지연':a.filter(late).length,'막힘':a.filter(blocked).length,'예상':expected,'실제':actual,'차이':actual-expected,'달성률':a.length?Math.round(a.filter(done).length*100/a.length):0}
 const visible=a.filter(t=>!tests[metric]||tests[metric](t))
 return '<article>'+goalBox(plan)+'<div class="row"><h3>할 일 집계</h3>'+btn('range','전체 기간')+'</div><div class="filters"><label>마감일 시작<input id="from" type="date" value="'+from+'"></label><label>마감일 끝<input id="to" type="date" value="'+to+'"></label></div><p class="muted">목표 달성 체크는 할 일 집계와 별개예요. 할 일의 마감일 기준 · 지연은 서울 기준 오늘 이전의 미완료 건이에요. 막힘은 사유가 있는 할 일을 한 번씩 세요.</p><div class="metrics">'+Object.entries(counts).map(([k,v],i)=>btn('metric',k +'<b>'+(i===7&&!a.length?'—':v+(i<4?'개':i===7?'%':'분'))+'</b>',k,k===metric?'active':'')).join('')+'</div><p class="muted">차이 = 실제 − 예상 · 집계 값을 누르면 아래에 근거 기록이 보여요.</p>'+(expanded?'<div class="row"><h3 id="basis" tabindex="-1">'+(metric||'전체')+' 근거 기록</h3>'+btn('collapse','접기')+'</div>'+ (visible.map(row).join('')||'해당 기록이 없어요.'):'')+'</article>'
}
function render(){
 document.documentElement.classList.toggle('start',page==='front')
 $('landing').hidden=page!=='front'
 $('inside').hidden=page!=='home'
 $('study').hidden=page!=='observe'
 $('shelf').hidden=page!=='archive'
 for(const id of ['home','archive','observe'])$(id).className=id===page?'on':''
 if(page!=='archive')$('shelf').replaceChildren()
 if(page!=='home')$('content').replaceChildren()
 if(page==='observe')return showStudy()
 if(page==='front')return
 if(page==='archive')return calendar()
 const day=today()
 $('heading').dateTime=day
 $('heading').textContent=day.replaceAll('-','.')
 $('weekday').textContent='일월화수목금토'[new Date(day).getUTCDay()]+'요일'
 $('park').append(planPicker)
 planPicker.innerHTML=plans.length?options(plans.map(p=>[p.planId,p.title]),plan.planId):'<option>등록된 계획 없음</option>'
 $('content').classList.toggle('singleGoal',!!plan&&!tasks.length)
 if(!plan){
 $('content').innerHTML='<article class="wide empty"><small>plan : do : see</small><h2>오늘은 무엇을 해볼까요?</h2><p>계획과 실제로 쓴 시간을 기록하고 하루를 돌아보세요.</p>'+btn('new','＋ 첫 계획 세우기','','primary')+'</article>';return
 }
 const panel='<article class="planSheet"><div class="planHead"><h2><small>PLAN</small><span id="choosePlan">'+esc(plan.title)+'</span></h2>'+btn('new','＋ 새 계획','','addPlan')+'</div>'+summary(plan,true)+'<div class="compact">'+btn('plan','계획 수정')+btn('history','수정 이력')+btn('delPlan','삭제')+'</div></article>'
 const doneCount=tasks.filter(done).length
 const jumps='<nav class="stepLinks" aria-label="다이어리 단계">'+['PLAN','DO','SEE'].map((label,i)=>btn('step',label,String(i))).join('')+'</nav>'
 $('content').innerHTML=jumps+panel+'<article><div class="row"><h2><small>DO</small>할 일과 실행</h2>'+btn('task','＋ 할 일 추가','','primary')+'</div><p class="muted">'+doneCount+' / '+tasks.length+'개 완료 · 실행 기록 '+tasks.flatMap(logs).length+'건</p><div class="bar"><div style="width:'+(100*doneCount/(tasks.length||1))+'%"></div></div><div class="filters"><input id="query" type="search" aria-label="할 일과 태그 검색" placeholder="할 일 · 태그 검색" value="'+esc(keyword)+'"><select aria-label="상태" id="filter">'+options([['','전체 상태'],...['진행 중','완료','지연','막힘'].map(k=>[k,k])],statusFilter)+'</select><select aria-label="정렬" id="sort">'+options([['due','마감 빠른 순'],['priority','우선순위 높은 순'],['minutes','예상 시간 긴 순']],sort)+'</select></div><div id="list"></div></article>'+reviewCard()
 $('choosePlan').append(planPicker)
 list();$('query').oninput=e=>{keyword=e.target.value;list()}
 $('filter').onchange=e=>{statusFilter=e.target.value;list()}
 $('sort').onchange=e=>{sort=e.target.value;list()}
}
function modal(title,body,base){
 pending=base
 $('edit').innerHTML='<h2>'+esc(title)+'</h2>'+body+'<div class="actions">'+btn('close','닫기')+(base?'<button class="primary">저장</button>':'')+'</div>'
 if(!$('modal').open)$('modal').showModal();else $('edit').querySelector('button')?.focus()
}
function edit(type,obj={}){
 const f=(k,name,v='',kind='text',max=200,optional=false)=>'<label>'+name+'<input name="'+k+'" type="'+kind+'" value="'+esc(obj[k]??v)+'" maxlength="'+max+'" '+(kind==='number'?'min="0" max="525600"':'')+(optional?'':' required')+'></label>'
 const area=(k,name,max,req=false)=>'<label>'+name+'<textarea name="'+k+'" maxlength="'+max+'" '+(req?'required':'')+'>'+esc(obj[k])+'</textarea></label>'
 const pair=(a,b)=>'<div class="pair">'+a+b+'</div>'
 const priority='<label>우선순위<select name="priority">'+options([[1,'높음'],[2,'보통'],[3,'낮음']],obj.priority||2)+'</select></label>'
 const mins=f('minutes','예상 시간 (분)',30,'number')
 const base={op:type,id:obj.id||uid(),create:!obj.id}
 const title=f('title',type==='plan'?'계획 이름':'할 일')
 if(type==='plan')modal(obj.id?'계획 수정':'새 계획',title+pair(f('start','시작일',today(),'date'),f('end','종료일',today(),'date'))+pair(priority,mins)+area('success','성공 기준',600,true)+area('improvement','이전 회고에서 반영할 점 (선택)',400),base)
 if(type==='task')modal(obj.id?'할 일 수정':'할 일 추가',title+pair(f('due','마감일',plan.end,'date'),priority)+pair(mins,f('tag','태그','', 'text',80,true)),{...base,planId:plan.planId})
 if(type==='log'){
 const t=tasks.find(t=>t.id===obj.taskId)
 modal('실행 기록 · '+t.title,'<p class="muted">서울 시간 기준 · 실제 시간은 휴식 시간을 빼고 수정할 수 있어요.</p>'+f('start','시작 시각',seoul(),'datetime-local')+f('end','종료 시각',seoul(),'datetime-local')+f('minutes','실제 소요 시간 (분)',0,'number')+area('reason','막힘 사유 (없으면 비워 두세요)',500),{...base,taskId:t.id})
 const fields=$('edit').elements
 fields.start.onchange=fields.end.onchange=()=>{fields.minutes.value=Math.max(0,(fields.end.valueAsNumber-fields.start.valueAsNumber)/60000)||0}
 }
 if(type==='review')modal('계획 돌아보기',area('note','잘된 점과 아쉬운 점',2000)+area('next','다음 계획에 반영할 개선점 한 줄',400),{op:type,planId:plan.planId})
}
$('edit').onsubmit=e=>{
 e.preventDefault()
 if(!pending)return
 const obj={...pending}
 for(const [k,v] of new FormData($('edit')))obj[k]=['priority','minutes'].includes(k)?Number(v):v.trim()
 if(obj.start>obj.end)return alert('종료 시점은 시작 이후로 정해 주세요.')
 if(obj.title===''||obj.success==='')return alert('필수 항목을 입력해 주세요.')
 write(obj)
}
function action(a,id){
 if(busy)return
 $('message').textContent=''
 if(a==='close')return $('modal').close()
 if(personalAction(a))return
 if(a==='reload')return location.reload()
 if(['front','home','archive','stats'].includes(a))return navigate(a)
 if(a==='openPlan')return navigate('home',id)
 if(a==='openStats'){reset();select(id);focusReport();return}
 if(a==='pick'){picked=id;window.history.replaceState({planId:plan?.planId},'',route());return calendar()}
 if(a==='new')return edit('plan',page==='archive'?{start:picked,end:picked}:{})
 if(!plan)return
 if(a==='history')return modal('계획 수정 이력','<p class="muted">계획 ID · '+plan.planId+'</p>'+versions(plan.planId).map((p,i)=>'<div class="history"><p class="muted">'+(i?'수정 '+i:'최초 계획')+' · '+clock(p.saved)+'</p><b>'+esc(p.title)+'</b>'+summary(p)+'</div>').join(''))
 if(a==='plan')return edit('plan',{...plan,id:plan.planId})
 if(a==='task')return edit('task',tasks.find(t=>t.id===id))
 if(a==='review')return edit('review',review)
 if(a==='carry')return edit('plan',{improvement:review.next})
 if(a==='addLog')return edit('log',{taskId:id})
 if(a==='log')return edit('log',db.logs.find(l=>l.id===id))

 if(a.startsWith('del')){
 const table={delPlan:'plans',delTask:'tasks',delLog:'logs',delReview:'reviews'}[a]
 if(confirm('삭제할까요? 계획과 할 일은 연결된 기록과 함께 목록에서 숨겨지며 전체 내보내기에 남습니다.'))write({op:'remove',table,id:id||plan.planId})
 return
 }

 if(a==='range'){from=to=metric='';renderSummary()}
 if(a==='collapse'){metric='';renderSummary();focusReport()}
 if(a==='metric'){metric=id;renderSummary();$('basis').focus()}
}
document.addEventListener('change',async e=>{
 const input=e.target
 const {goal:planId,task:taskId}=input.dataset
 if(!planId&&!taskId)return
 const value=input.checked
 if(busy){input.checked=!value;return}
 await write(planId?{op:'goal',planId,value}:{op:'done',taskId,value})
 if(input.isConnected)input.checked=!value
})
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(b?.dataset.action==='step'){
  const card=$('content').querySelectorAll('article')[Number(b.dataset.id)]
  card.tabIndex=-1
  card.focus({preventScroll:true})
  card.scrollIntoView({block:'start'})
  return
 }
 if(b&&e.detail<2&&(!b.form||b.type!=='submit')&&db)action(b.dataset.action||b.id,b.dataset.id)
})
planPicker.onchange=e=>{reset();select(e.target.value)}
window.addEventListener('popstate',()=>{if(db){$('modal').close();restore()}})

