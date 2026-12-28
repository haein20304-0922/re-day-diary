let joining=false,practice=false,recovering=false
const auth=$('auth')
const send=async(path,b)=>fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)})
function loginScreen(){
 db=plan=review=pending=null;plans=[];tasks=[];reset();page='front';practice=false
 $('modal').close()
 planPicker.replaceChildren()
 for(const id of ['edit','study','shelf','content','message'])$(id).replaceChildren()
 $('study').hidden=$('shelf').hidden=$('inside').hidden=true
 $('landing').hidden=false;document.documentElement.classList.add('start')
 auth.reset()
}
function loginMode(signup,resetting=false){
 joining=signup
 recovering=resetting
 $('forgot').hidden=joining||recovering
 $('codeRow').hidden=auth.elements.code.disabled=!recovering
 auth.elements.code.value=''
 $('passwordTitle').textContent=recovering?'새 비밀번호':'비밀번호'
 auth.elements.login.minLength=joining?8:1
 auth.elements.login.maxLength=joining?12:24
 auth.elements.password.minLength=joining||recovering?8:1
 $('enter').textContent=recovering?'비밀번호 재설정':joining?'가입하고 로그인':'로그인'
 $('switchAuth').textContent=joining||recovering?'로그인으로 돌아가기':'회원가입'
 auth.elements.password.autocomplete=joining||recovering?'new-password':'current-password'
 auth.elements.password.value=''
 $('feedback').textContent=recovering?'미리 발급한 복구 코드가 필요해요. 재설정하면 모든 기기에서 로그아웃돼요.':joining?'가입 후 설정에서 복구 코드를 발급받아 보관하세요.':''
}
$('forgot').onclick=()=>loginMode(false,true)
$('switchAuth').onclick=()=>loginMode(!joining&&!recovering)
auth.onsubmit=async e=>{
 e.preventDefault()
 if(busy)return
 busy=true;auth.inert=true
 const data=Object.fromEntries(new FormData(auth))
 try{
  if(recovering){
   const r=await send('/reset',data)
   if(!r.ok)throw Error((await r.json()).error)
   loginMode(false)
   $('feedback').textContent='새 비밀번호로 로그인하고 설정에서 복구 코드를 다시 발급받으세요.'
   return
  }
  if(joining){
   const created=await send('/join',data)
   if(!created.ok)throw Error((await created.json()).error)
   loginMode(false)
  }
  const r=await send('/login',data)
  if(!r.ok)throw Error((await r.json()).error)
  auth.reset();$('feedback').textContent=''
  await load(null,true)
  if(!db)throw Error('쿠키를 허용하고 다시 로그인해 주세요.')
 }catch(err){$('feedback').textContent=err.message}
 finally{busy=false;auth.inert=false}
}
function personalAction(a){
 if(a==='observe'){navigate('observe');return true}
 if(a==='settings'){
  modal('설정','<p>'+esc(db.login)+' 님</p><div class="settingsList"><a href="/export.json" download>내 데이터 내보내기<span>JSON</span></a>'+
  (db.imported?'<p>6번 이전 완료 · 계획 '+db.imported.plans+'개 · 실행 '+db.imported.logs+'건</p>':btn('importFile','6번 기록 가져오기 · JSON'))+
  btn('password','비밀번호 변경')+btn('recovery','복구 코드 발급')+btn('logout','로그아웃')+btn('delete','계정 삭제')+'</div><p class="muted">계정을 삭제하면 이 계정의 기록과 관찰, 연습값이 모두 삭제됩니다. 6번 사이트에 공개된 원본은 그대로 남습니다.</p>')
  return true
 }
 if(a==='importFile'){$('transfer').click();return true}
 if(a==='logout'){accountAction(a,{});return true}
 if(a==='recovery'){
  modal('복구 코드 발급','<p>비밀번호를 잊었을 때 한 번 쓸 수 있어요. 새로 발급하면 이전 코드는 무효가 돼요.</p><label>현재 비밀번호<input type="password" autocomplete="current-password" required name="password"></label>'+btn('accountConfirm','코드 발급','','primary'))
  $('edit').dataset.operation=a;return true
 }
 if(a==='password'||a==='delete'){
  modal(a==='delete'?'계정과 모든 기록 삭제':'비밀번호 변경',
  (a==='delete'?'<p>삭제 후 되돌릴 수 없어요. 필요한 자료는 먼저 내보내세요.</p>':'<p>변경하면 모든 기기에서 로그아웃되고 기존 복구 코드도 만료돼요.</p>')+
  '<label>현재 비밀번호<input type="password" autocomplete="current-password" required name="password"></label>'+
  (a==='password'?'<label>새 비밀번호<input type="password" autocomplete="new-password" minlength="8" placeholder="8자 이상" maxlength="128" required name="newPassword"></label>':'')+
  btn('accountConfirm',a==='delete'?'영구 삭제':'변경하고 로그아웃','','primary'))
  $('edit').dataset.operation=a;return true
 }
 if(a==='accountConfirm'){
  if($('edit').reportValidity())accountAction($('edit').dataset.operation,Object.fromEntries(new FormData($('edit'))))
  return true
 }
 return false
}
async function accountAction(op,data){
 if(busy)return
 busy=true
 try{
  const r=await send('/'+op,data)
  if(!r.ok&&r.status!==401)return alert((await r.json()).error)
  if(r.ok&&op==='recovery'){
   const {code}=await r.json()
   modal('일회용 복구 코드','<p>이 창을 닫으면 다시 볼 수 없어요. 비밀번호 관리자에 따로 보관하고 다른 사람과 공유하지 마세요.</p><code style="display:block;overflow-wrap:anywhere;user-select:all;font-size:16px">'+esc(code)+'</code><p class="muted">로그인 화면의 ‘비밀번호를 잊으셨나요?’에서 사용하세요. 비밀번호가 바뀌면 이 코드는 만료돼요.</p>')
   return
  }
  loginScreen();location.replace('/')
 }catch{alert('연결을 확인하고 다시 시도하세요.')}
 finally{busy=false}
}
$('modal').addEventListener('close',()=>{if(!$('modal').open)$('edit').replaceChildren()})
$('transfer').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{
  if(file.size>350000)throw Error()
  const data=JSON.parse(await file.text())
  if(confirm('내 계정에 계획 '+data.plans.length+'개와 할 일 '+data.tasks.length+'개를 복사할까요? 계정당 한 번만 가능해요.'))await write({op:'import',data})
 }catch{alert('6번 사이트에서 내보낸 JSON 파일을 확인해 주세요.')}
}
const example={question:'책상 위에 물병을 두면 하루에 마시는 물의 양이 늘어날까?',metric:'하루에 마신 물의 총량',unit:'mL',rule:'평소처럼 물을 마신다.',newRule:'책상 위에 물병을 두고 마신다.',why:'물병이 눈에 보이면 물 마시는 일을 덜 잊을 것 같다.',values:[1000,1500,1700,2000,2000]}
const policy='서울 기준 하루 총량을 정수로 기록해요. 누락일은 제외하고 같은 날 수정하면 이전 값을 대체해요. 0~1,000,000 밖의 값은 거절하고 범위 안의 특이값은 그대로 포함해요. 평균은 소수 둘째 자리까지 반올림하며 한 주는 월요일에 시작해요.'
const field=(key,label,val='',max=120)=>['question','why','newRule','rule'].includes(key)?'<label>'+label+'<textarea rows="2" required maxlength="'+max+'" name="'+key+'">'+esc(val)+'</textarea></label>':'<label>'+label+'<input required maxlength="'+max+'" name="'+key+'" value="'+esc(val)+'"></label>'
const numberField=(key,label,val)=>'<label>'+label+'<input type="number" required min="0" max="1000000" step="1" name="'+key+'" value="'+(val??'')+'"></label>'
function rulesForm(d){
 return field('question','관찰 질문',d.question)+'<div class="pair">'+field('metric','하루에 관찰할 지표',d.metric)+field('unit','단위',d.unit,12)+'</div>'+field('rule','처음 계획 규칙',d.rule)
}
const changeForm=d=>field('newRule','바꿀 규칙 한 가지',d.newRule)+field('why','변경 이유',d.why,300)
function diaryCat(kind){
 const colors={_:'#969e98','#':'#434748',G:'#bfc5c2',W:'#fffefa',S:kind==='book'?'#73927e':'#41664e',x:'#777f7c',X:'#535957'}
 const width=kind==='book'?38:44
 const pixels=new Map()
 function draw(x,y,rows){rows.forEach((row,j)=>[...row].forEach((c,i)=>{if(colors[c])pixels.set((j+y)*width+x+i,c)}))}
 const face=["..##.........##..","..#G#.......#G#..","..#GG#######GG#..",".#GGGGGGGGGGGGG#.",".#GGGGGGGWGGGGG##","#GGGGGGWWWWWGGGG#","#GG##GWWWWWWG##G#","#GWWWWWW#WWWWWXW#","#GWWWWW#G#WWWWWW#","G#WWWWWWWWWWWWX#G"]
 const book=kind==='book'
 draw(3,19,['_'.repeat(33)])
 draw(1,11,['.####','#GGGG#','#GG#GG#','.##.#G#','....#GG######','.....#GGGGGGG#','......#######'])
 draw(9,10,['..#############','. #GGGGGGGGGGGGG#','#GGGGGWWWWWGGGGG#','#G#GGWWWWWWWGG#G#','#G#GGWWWWWWWGG#G#','#GGGGWWWWWWWGGGG#','#GGGGWWWWWWWGGGG#','. #GGGWWWWWWWGGG#','..#xxxx#####xxxx#'])
 draw(9,book?3:1,face)
 if(!book)draw(12,7,['.#........#.','.#........#.'])
 if(book){
 draw(7,12,['.########...########.','.#WWWWWWW###WWWWWWW#.','#S#WWWWWWW#WWWWWWW#S#','#SS####WWW#WWW####SS#','#SSSSSS###S###SSSSSS#','#SSSSSSSSS#SSSSSSSSS#','.###################.'])
 draw(7,15,['.xxx','xWWWx','.xxx'])
 draw(23,15,['.xxx','xWWWx','.xxx'])
 }else{
 draw(28,10,[
  '..#...#..',
  '#########',
  '#SSSSSSS#',
  '#WWWWWWS#',
  '#WWWWWSS#',
  '#WSWWSSW#',
  '#WSSSSWW#',
  '#WWSSWWW#',
  '#########'
 ])
 draw(25,19,['_'.repeat(13)])
 }
 return '<svg class="littleCat '+kind+'" aria-hidden="true" viewBox="0 0 '+width+' 20" shape-rendering="crispEdges">'+Array.from(pixels,([k,c])=>'<rect x="'+k%width+'" y="'+Math.floor(k/width)+'" width="1" height="1" fill="'+colors[c]+'"/>').join('')+'</svg>'
}
function track(n){
 return '<ol class="daysTrack" aria-label="관찰 진행 상황">'+Array.from({length:5},(_,i)=>'<li class="'+(i<n?'filled':'')+'"><span>'+(i<n?'✓':'')+'</span>'+(i+1)+'일차</li>').join('')+'</ol>'
}
const quantity=x=>x.toLocaleString('ko-KR',{maximumFractionDigits:2})
function numbers(values,unit){
 const u=esc(unit),total=v=>v.reduce((a,b)=>a+b,0)
 const part=(label,v)=>'<div><small>'+label+'</small><b>'+(v.length?total(v).toLocaleString('ko-KR')+' '+u:'—')+'</b><span>평균 '+(v.length?quantity(total(v)/v.length)+' '+u:'—')+'</span></div>'
 return '<div class="totals">'+part('전체 합계',values)+part('변경 전',values.slice(0,2))+part('변경 후',values.slice(2))+'</div>'
}
function priorStudies(history){
 if(!history.length)return ''
 return '<details class="rules"><summary>이전 관찰 보기 · '+history.length+'건</summary><p class="muted">이전 관찰은 현재 합계와 평균에서 제외돼요.</p>'+
 history.map((s,i)=>'<details class="rules"><summary>'+ (i+1)+'차 관찰 · '+esc(s.rows[0].day)+' ~ '+esc(s.rows.at(-1).day)+'</summary>'+
 '<h3>'+esc(s.question)+'</h3><p>'+esc(s.metric)+' · '+esc(s.unit)+'</p><p>처음 규칙 · '+esc(s.rule)+'</p>'+
 s.rows.map((r,j)=>'<div class="record"><b>'+(j+1)+'일차 · '+esc(r.day)+'</b><span>'+quantity(r.value)+' '+esc(s.unit)+'</span><p>'+esc(r.note)+'</p></div>').join('')+
 (s.change?'<p>규칙 변경 · '+clock(s.change.at)+' (서울)<br>'+esc(s.change.newRule)+'<br>이유 · '+esc(s.change.why)+'</p>':'')+
 '<small>보관 · '+clock(s.archivedAt)+' (서울)</small></details>').reverse().join('')+'</details>'
}
function showStudy(){
 const s=db.study,d=db.draft||example,rows=s?.rows||[],n=rows.length,t=db.serverDay
 const last=rows.at(-1),same=last?.day===t
 const history=db.studyHistory||[],round=history.length
 let body='',statsHtml='',submit='',op=''
 const head='<div class="row"><h1 class="catTitle">5일 관찰'+diaryCat('calendar')+'</h1>'+btn('practice',practice?'내 관찰로 돌아가기':'예시 5일 편집')+'</div>'
 if(practice){
  body='<small>연습용 · 실제 기록에 포함되지 않아요</small><h2>5일 미리보기</h2>'+rulesForm(d)+
   '<div class="five">'+d.values.map((v,i)=>numberField('v'+i,(i+1)+'일차',v)).join('')+'</div>'+changeForm(d)
  statsHtml=numbers(d.values,d.unit);submit='예시 저장';op='draft'
 }else{
  const changed=s?.change
  const values=rows.map(x=>x.value)
  statsHtml='<small>나의 관찰 · '+n+' / 5일</small>'+track(n)+'<h2>'+esc(s?.metric||d.metric)+'</h2>'+numbers(values,s?.unit||d.unit)+
   rows.map((r,i)=>'<div class="record"><b>'+(i+1)+'일차 · '+r.day+'</b><span>'+quantity(r.value)+' '+esc(s.unit)+'</span><p>'+esc(r.note)+'</p></div>'+
    (i===1&&changed?'<div class="carry">규칙 변경 · '+clock(changed.at)+' (서울)<br>'+esc(changed.newRule)+'<br>이유 · '+esc(changed.why)+'<br>근거 · '+changed.days.join(' / ')+'</div>':'')).join('')
  body='<small>'+t+' · 서울</small>'
  if(s)body+='<h2>'+esc(s.question)+'</h2><p>처음 규칙 · '+esc(s.rule)+'</p>'+(changed?'<p>새 규칙 · '+esc(changed.newRule)+'</p>':'')
  if(n===2&&!changed){
   body+='<h3>3일차 전에 규칙 하나 바꾸기</h3><p>1·2일차 기록을 확인하고 한 번만 변경해 주세요. 질문, 지표와 단위는 유지됩니다.</p>'+changeForm({newRule:'',why:''})
   submit='규칙 변경 확정';op='change'
  }else if(n===5&&!same)body+='<h3>5일 기록을 모두 남겼어요.</h3>'
  else{
   if(!s)body+='<h2>1일차 관찰 시작</h2><p>첫 기록을 저장하면 질문과 지표, 단위가 고정돼요.</p>'+rulesForm(d)
   if(same)body+='<p>오늘 기록은 자정 전까지 수정할 수 있어요.'+(n<5?'':' 5일 기록을 모두 남겼어요.')+'</p>'
   body+=numberField('value',(same?n:n+1)+'일차 · 오늘의 합계',same?last.value:null)+
    '<label>한 줄 회고 (선택)<textarea maxlength="500" name="note">'+esc(same?last.note:'')+'</textarea></label>'
   if(!same&&(!s||s.metric===d.metric&&s.unit===d.unit))body+=btn('copyDraft','예시값 불러오기')+'<p class="muted">예시값은 직접 관찰한 수치로 고쳐 주세요.</p>'
   submit=same?'오늘 기록 수정':'오늘 기록 저장';op='record'
  }
 }
 const restart=!practice&&n>0&&(!same||n>1)
 const extra=practice?'':priorStudies(history)+(restart?'<div class="rules">'+btn('restartStudy','이전 기록 보관하고 새 관찰 시작')+'</div>':'')
 $('study').innerHTML=head+'<div class="studyGrid"><article><form id="daily">'+body+(submit?'<button class="primary" type="submit">'+submit+'</button>':'')+'</form></article><article>'+statsHtml+'<details class="rules"><summary>집계 및 계산 규칙</summary><p class="muted">'+policy+'</p></details>'+extra+'</article></div>'
 if(restart)$('study').querySelector('[data-action="restartStudy"]').onclick=()=>{
  const info=same?'오늘 저장된 '+quantity(last.value)+' '+s.unit+'와 회고를 새 1일차로 복사해요.':'새 1일차 입력란이 열려요.'
  if(confirm('지금까지의 기록과 규칙 변경은 이전 관찰에 보관해요. 처음 규칙으로 다시 시작하고 현재 통계는 새 기록만 사용해요. '+info+' 계속할까요?'))
   write({op:'restart',round,day:t,last:last.updated||last.at,changeAt:s.change?.at||null})
 }
 $('study').querySelector('[data-action="practice"]').onclick=()=>{practice=!practice;showStudy()}
 const copy=$('study').querySelector('[data-action="copyDraft"]')
 if(copy)copy.onclick=()=>{$('daily').elements.value.value=d.values[n];$('daily').elements.value.focus()}
 $('daily').onsubmit=e=>{
  e.preventDefault();if(!op)return
  const b={op,round,...Object.fromEntries(new FormData(e.target))}
  if(op==='draft')b.values=Array.from({length:5},(_,i)=>Number(b['v'+i]))
  if(op==='record'){
   b.day=t;b.value=Number(b.value);if(same)b.replace=t
   if(!confirm('오늘 직접 관찰한 값 '+b.value+'을 저장할까요?'))return
  }
  if(op==='change'&&!confirm('규칙을 바꾸면 다시 변경할 수 없어요. 확정할까요?'))return
  write(b)
 }
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden||!db)return
 try{const r=await fetch('/api');if(r.status===401)return loginScreen()
 if(r.ok){const fresh=await r.json();if(fresh.login!==db.login||fresh.serverDay!==db.serverDay)location.reload()}}catch{}
})
load(null,true).catch(failure)
