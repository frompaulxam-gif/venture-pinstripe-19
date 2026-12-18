;(async()=>{
 const by=id=>document.getElementById(id)
 const text=(id,value)=>by(id).textContent=value
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const copy=o=>JSON.parse(JSON.stringify(o))
 const who=s=>(s||'').trim().toLowerCase()||'anonymous'
 const label={K:'Keep',F:'Flag',X:'Kill'}
 const blank=ids=>Object.fromEntries([...ids.map(id=>[id,['-','']]),['overall',''],['name','']])
 const has=(r,o)=>r.keys.some(k=>!same(o[k],r.empty[k]))
 const rounds=[{name:'Earlier edits',ids:['Slide 4','Fit','Portrait','Motion']},{name:'Round 2',ids:['Roadside','Close-up','Bouquet']},{name:'Round 3 · Duffel',ids:['Roadside · Duffel','Bouquet · Duffel']}]
 const current=rounds[['first','second','third'].indexOf(activeRound)]
 const remaining=rounds.filter(r=>r!==current)
 let problem=false,confirmed=false,busy=false,queued=false,timer,retry=0,failed=false
 const digest=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(n=>n.toString(16).padStart(2,'0')).join('')
 const linkTag=remote?await digest('pinstripe19 drafts '+accessKey):''
 // Only the existing voting link can adopt drafts from before automatic saving.
 const prefix=remote&&linkTag!=='226e71fede226a720c6006be5370372fdc73409331c89a64872ed19de2804b4a'?storage+':'+linkTag:storage
 const get=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch{problem=true;return null}}
 const store=(k,x)=>{try{localStorage.setItem(k,JSON.stringify(x))}catch{problem=true}}
 const decode=(r,raw={})=>{
  const f=blank(r.ids)
  r.ids.forEach((k,i)=>{
   const ans=typeof raw.answers==='string'?raw.answers[(raw.ids||r.ids).indexOf(k)]:raw.answers?.[k]
   f[k]=[label[ans]?ans:'-',String(raw.notes?.[k]||'')]
  })
  f.name=raw.name==='Anonymous'?'':String(raw.name||'')
  f.overall=String(raw.overall||'')
  return f
 }
 const verdict=([v,t])=>t.trim()&&v!=='X'?'F':v
 const pack=(r,o)=>({answers:Object.fromEntries(r.ids.map(k=>[k,o[k][0]])),notes:Object.fromEntries(r.ids.map(k=>[k,o[k][1]])),overall:o.overall,name:o.name})
 const canonical=(r,o)=>{let x=copy(o);for(const k of r.ids)x[k][0]=verdict(o[k]);return x}
 const relevant=(r,row)=>same(row.ids||rounds[0].ids,r.ids)
 const latest=(arr)=>arr.slice().sort((a,b)=>new Date(b.ts)-new Date(a.ts))[0]
 function persist(r){
  store(r.key+':sync3',r.j)
  store(r.key,pack(r,r.j.fields))
 }
 function start(r,i){
  r.key=prefix+['',':round2',':duffel'][i]
  r.empty=blank(r.ids);r.keys=Object.keys(r.empty)
  const old=get(r.key)
  const history=get(prefix+':submissions')
  const localRow=latest((history?.submissions||[]).filter(row=>relevant(r,row)))
  let fields=decode(r,old||{})
  if(!has(r,fields)&&localRow)fields=decode(r,localRow)
  const j=get(r.key+':sync3')
  if(j&&j.fields&&j.dirty&&j.base&&j.conflicts){
   r.j=j
   // A tab still running the earlier version may have received edits.
   if(old&&!same(fields,j.fields)){
    const raw=decode(r,old)
    for(const k of r.keys)if(!same(raw[k],j.fields[k])&&!same(raw[k],r.empty[k])){
     j.conflicts[k]=raw[k]
    }
   }
  }else{
   const base=copy(r.empty),dirty={}
   for(const k of r.keys)if(!same(fields[k],base[k]))dirty[k]=true
   r.j={fields,base,dirty,conflicts:{},id:'',owner:fields.name}
   if(has(r,fields))store(r.key+':beforeSync',old||pack(r,fields))
  }
 }
 rounds.forEach(start)
 const dirty=()=>rounds.some(r=>Object.keys(r.j.dirty).length)
 const conflicts=()=>rounds.some(r=>Object.keys(r.j.conflicts).length)
 function status(){
  let s,tone='wait'
  if(!remote){s=problem?'Storage unavailable. Copy your answers.':'This device only. Open the voting link in Notes to sync.'}
  else if(!navigator.onLine||failed)s=problem?'Sync unavailable. Keep this tab open.':dirty()?'Saved on this device · retrying sync':'Sync unavailable · retrying'
  else if(conflicts())s='Newer answers found · check saved drafts below'
  else if(dirty()||busy&&!confirmed)s=problem?'Syncing · keep this tab open':dirty()?'Saved on this device · syncing…':'Checking saved answers…'
  else if(confirmed){s=(has(current,current.j.fields)||current.j.id)?'Saved online':'Auto-save on';tone='ok';if(problem)s+=' · device storage unavailable'}
  else s='Checking saved answers…'
  text('syncStatus',s);by('syncStatus').dataset.tone=tone
  text('status',s)
  const bar=by('draft');bar.replaceChildren()
  for(const other of remaining)if(Object.keys(other.j.conflicts).length){
   const a=document.createElement('a');a.href=['?round=first','?round=second','./'][rounds.indexOf(other)]+linked;a.textContent='Check a draft in '+other.name
   bar.append(a)
  }
  for(const [k,draft] of Object.entries(current.j.conflicts)){
   const note=document.createElement('div')
   const title=document.createElement('strong');title.textContent=(k==='name'?'Name':k==='overall'?'Overall notes':k)+' · different answers'
   note.append(title)
   function explain(o){return Array.isArray(o)?[label[verdict(o)]||'No vote',o[1]].filter(Boolean).join(' · '):o||'Blank'}
   for(const [caption,o] of [['Online',current.j.fields[k]],['Draft',draft]]){
    let p=document.createElement('p');p.textContent=caption+' — '+explain(o);note.append(p)
   }
   for(const use of [false,true]){
    const b=document.createElement('button');b.textContent=use?'Use draft':'Keep online'
    b.onclick=()=>{delete current.j.conflicts[k];if(use)change(k,draft);else{persist(current);paint()}}
    note.append(b)
   }
   bar.append(note)
  }
  bar.hidden=!bar.childNodes.length
 }
 const boxes=[...document.querySelectorAll('.'+activeRound+' [data-id]')]
 function paint(){
  const o=current.j.fields
  for(const box of boxes){
   const k=box.dataset.id
   box.querySelectorAll('[data-verdict]').forEach(b=>b.setAttribute('aria-pressed',String(verdict(o[k])===b.dataset.verdict)))
   const t=box.querySelector('textarea');if(t.value!==o[k][1])t.value=o[k][1];t.classList.toggle('annotated',!!t.value.trim())
  }
  for(const k of ['overall','name'])if(by(k).value!==o[k])by(k).value=o[k]
  text('progress',current.ids.filter(k=>verdict(o[k])!=='-').length+' / '+current.ids.length)
  status()
 }
 function change(k,v){
  const j=current.j
  if(same(j.fields[k],v))return
  if(k==='name'&&!j.id&&!has(current,j.base))j.owner=v
  j.fields[k]=v;j.dirty[k]=true;delete j.conflicts[k]
  persist(current);paint();later(350)
 }
 for(const box of boxes){
  const k=box.dataset.id
  box.innerHTML='<div class="choices">'+Object.entries(label).map(([a,b])=>'<button data-verdict="'+a+'">'+b+'</button>').join('')+'</div><textarea rows="1" placeholder="Notes" aria-label="Notes for '+k+'"></textarea>'
  box.querySelectorAll('button').forEach(b=>b.onclick=()=>{const [ans,note]=current.j.fields[k];let v=b.dataset.verdict;change(k,[ans===v?'-':v,note])})
  const t=box.querySelector('textarea');t.oninput=()=>change(k,[current.j.fields[k][0],t.value])
 }
 for(const k of ['overall','name'])by(k).oninput=()=>change(k,by(k).value)
 bindAnswerCopy(()=>{
  const f=current.j.fields
  const message=[CONFIG.title,current.name,f.name,...current.ids.map(id=>[id,label[verdict(f[id])]||'—',current.j.scores?.[id]!=null?'Score '+current.j.scores[id]:'',f[id][1]].filter(Boolean).join(' · ')),f.overall].join('\n')
  const pending=Object.entries(current.j.conflicts).map(([k,v])=>'Unsent draft · '+k+' · '+(Array.isArray(v)?[label[verdict(v)]||'—',v[1]].join(' · '):v))
  return [message,...pending].join('\n')
 })
 document.querySelectorAll('[data-copy]').forEach(b=>b.disabled=false)
 function find(r,d){
  const replaced=new Set(d.submissions.map(s=>s.previousSubmission).filter(Boolean))
  const matches=d.submissions.filter(row=>relevant(r,row)&&!replaced.has(row.ts))
  const j=r.j
  if(j.id)return latest(matches.filter(row=>row.responseId===j.id))
  const hit=latest(matches.filter(row=>who(row.name)===who(j.owner)))
  if(hit)return hit
  if(!has(r,j.fields)&&!Object.keys(j.dirty).length&&new Set(matches.map(row=>who(row.name))).size===1)return latest(matches)
 }
 function merge(r,record){
  const j=r.j
  if(!record&&(j.id||has(r,j.base)))throw Error('Saved response unavailable')
  const saved=canonical(r,decode(r,record||{}))
  const fields=canonical(r,j.fields)
  if(record?.responseId)j.id=record.responseId
  if(record)j.scores=record.scores||record.ratings||{}
  for(const k of r.keys){
   if(!j.dirty[k]){
    if(!same(fields[k],saved[k]))j.fields[k]=copy(saved[k])
   }else if(same(fields[k],saved[k])){
    delete j.dirty[k]
   }else if(!same(saved[k],j.base[k])){
    j.conflicts[k]=copy(j.fields[k]);j.fields[k]=copy(saved[k]);delete j.dirty[k]
   }
  }
  j.base=saved
  if(record)j.owner=saved.name
  if(record||has(r,j.fields)||Object.keys(j.conflicts).length){
   const cached=get(r.key+':sync3')
   if(!same(cached,j)&&(!cached||!Object.keys(cached.dirty).length||Object.keys(j.dirty).length||same(cached.fields,j.fields)))persist(r)
  }
 }
 async function cycle(){
  const d=await readVotes()
  const before=JSON.stringify(d)
  const tasks=[]
  for(const r of rounds){
   const hit=find(r,d)
   merge(r,hit)
   const j=r.j
   if(!Object.keys(j.dirty).length)continue
   const snapshot=canonical(r,j.fields)
   const id=j.id||crypto.randomUUID()
   const row={...hit,name:snapshot.name.trim()||'Anonymous',round:r.name,ts:new Date().toISOString(),responseId:id,ids:r.ids,answers:r.ids.map(k=>verdict(snapshot[k])).join(''),notes:pack(r,snapshot).notes,overall:snapshot.overall}
   // Keep any earlier manual submission in its original form in history.
   if(hit?.responseId)d.submissions[d.submissions.indexOf(hit)]=row
   else{
    if(hit)row.previousSubmission=hit.ts
    d.submissions.push(row)
   }
   tasks.push({r,id,snapshot,row})
  }
  paint()
  if(!tasks.length)return
  // This store accepts complete documents. Recheck immediately before writing.
  const latestDoc=await readVotes()
  if(JSON.stringify(latestDoc)!==before){queued=true;return}
  const response=await fetch(CONFIG.store,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d),referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(13000),keepalive:JSON.stringify(d).length<15000})
  if(!response.ok)throw Error('Write failed')
  const after=await readVotes()
  for(const {r,id,snapshot,row} of tasks){
   const hit=after.submissions.find(s=>s.responseId===id)
   if(!hit||hit.ts!==row.ts||!same(canonical(r,decode(r,hit)),canonical(r,decode(r,row))))throw Error('Unconfirmed')
   const j=r.j
   j.id=id;j.owner=hit.name;j.base=canonical(r,decode(r,row))
   for(const k of r.keys)if(same(canonical(r,j.fields)[k],snapshot[k]))delete j.dirty[k]
   persist(r)
  }
 }
 async function sync(){
  if(!remote)return
  if(busy){queued=true;return}
  if(!navigator.onLine){failed=true;status();return}
  busy=true;clearTimeout(timer)
  try{
   if(navigator.locks)await navigator.locks.request(prefix+':sync',cycle)
   else await cycle()
   retry=0;confirmed=true;failed=false
  }catch{failed=true;retry++}
  finally{
   busy=false;paint()
   if(failed||queued||dirty())later(failed?Math.min(30000,1200*2**Math.min(5,retry)):80)
   queued=false
  }
 }
 function later(ms=0){if(!remote)return;clearTimeout(timer);timer=setTimeout(sync,ms)}
 window.addEventListener('online',()=>later())
 window.addEventListener('offline',status)
 window.addEventListener('pageshow',()=>later())
 window.addEventListener('storage',e=>{
  for(const r of rounds)if(e.key===r.key+':sync3'&&e.newValue){
   const x=get(e.key)
   if(x&&!same(x,r.j)&&!busy&&!Object.keys(r.j.dirty).length){r.j=x;paint()}
  }
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(dirty())sync()}else later()})
 window.addEventListener('pagehide',()=>{if(dirty())sync()})
 paint();later()
})().catch(()=>{document.getElementById('syncStatus').textContent='Could not open answers. Reload this page.'})
