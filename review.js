const ids=earlier?['Slide 4','Fit','Portrait','Motion']:['Roadside','Close-up','Bouquet']
const round=earlier?'Earlier edits':'Round 2'
const formKey=earlier?storage:storage+':round2'
const isFilled=s=>Object.values(s.answers||{}).some(x=>['K','F','X'].includes(x))||Object.values(s.notes||{}).some(x=>x.trim())||(s.overall||'').trim()
const oldDraft=document.getElementById('draft')
const jump=document.getElementById('jumpSend')
const draftOf=k=>{try{return JSON.parse(localStorage.getItem(k)||'{}')}catch{return {}}}
function checkDraft(){
 const other=earlier?storage+':round2':storage
 const d=draftOf(other)
 const here=isFilled(state)&&JSON.stringify(state)!==JSON.stringify(draftOf(formKey+':verified'))
 jump.dataset.changed=String(!!here)
 oldDraft.replaceChildren()
 if(here){
 const a=document.createElement('a');a.href='#submit';a.textContent=remote?'Send answers':'Save answers'
 a.onclick=e=>{e.preventDefault();document.querySelector('#submit').scrollIntoView()}
 oldDraft.append('Draft on this device. ',a,'. ')
 }
 if(isFilled(d)&&JSON.stringify(d)!==JSON.stringify(draftOf(other+':verified'))){
 const a=document.createElement('a');a.href=(earlier?'./':'?round=first')+linked;a.textContent=earlier?'Open the Round 2 draft':'Open the earlier draft'
 oldDraft.append(a,' on this device.')
 }
 oldDraft.hidden=!oldDraft.childNodes.length
}
const boxes=[...document.querySelectorAll(earlier?'.first [data-id]':'.second [data-id]')]
const verdicts={K:'Keep',F:'Flag',X:'Kill'}
let state={answers:{},notes:{},overall:'',name:''}
try{state={...state,...JSON.parse(localStorage.getItem(formKey)||'{}')}}catch{}
const verdict=k=>(state.notes[k]||'').trim()&&state.answers[k]!=='X'?'F':state.answers[k]||'-'
const start=params.get(earlier?'r':'r2')||''
if(!isFilled(state)&&start.length===ids.length&&/^[KFX-]+$/.test(start))ids.forEach((k,i)=>{if(start[i]!==verdict(k))state.answers[k]=start[i]})
const encode=()=>ids.map(verdict).join('')
const msg=s=>document.getElementById('status').textContent=s
function update(save=false){
 for(const box of boxes){
 const id=box.dataset.id
 box.querySelectorAll('[data-verdict]').forEach(b=>b.setAttribute('aria-pressed',String(verdict(id)===b.dataset.verdict)))
 box.querySelector('textarea').classList.toggle('annotated',!!(state.notes[id]||'').trim())
 }
 document.querySelector('#progress').textContent=encode().replaceAll('-','').length+' / '+ids.length
 checkDraft()
 if(!save)return
 try{localStorage.setItem(formKey,JSON.stringify(state));history.replaceState(null,'',(remote?linked+'&':'#')+(earlier?'r=':'r2=')+encode())}
 catch{msg('Browser saving unavailable. Copy your answers.')}
}
function changed(){msg(remote?'Saved on this device. Tap Send answers when ready.':'Saved on this device.');update(true)}
for(const box of boxes){
 const id=box.dataset.id
 box.innerHTML='<div class="choices">'+Object.entries(verdicts).map(([k,v])=>'<button data-verdict="'+k+'">'+v+'</button>').join('')+'</div><textarea rows="1" placeholder="Notes" aria-label="Notes for '+id+'"></textarea>'
 box.querySelectorAll('button').forEach(b=>b.onclick=()=>{let k=b.dataset.verdict;state.answers[id]=state.answers[id]===k?'-':k;changed()})
 const t=box.querySelector('textarea');t.value=state.notes[id]||'';t.oninput=()=>{state.notes[id]=t.value;changed()}
}
for(const f of ['overall','name']){const i=document.getElementById(f);i.value=state[f];i.oninput=()=>{state[f]=i.value;changed()}}
const send=document.getElementById('send'),copy=document.getElementById('copy'),fallback=document.getElementById('fallback')
if(isFilled(state)&&remote)msg('A draft is saved on this device. Check Results for earlier submissions.')
if(!remote){send.textContent='Save answers';msg('Local review. Open your voting link to send answers across devices.')}
copy.onclick=async()=>{
 const text=[CONFIG.title,round,state.name,...ids.map(id=>id+' · '+(verdicts[verdict(id)]||'—')+(state.notes[id]?' · '+state.notes[id]:'')),state.overall,location.origin+location.pathname+(earlier?'?round=first#r=':'#r2=')+encode()].join('\n')
 try{await navigator.clipboard.writeText(text);msg('Answers copied.');fallback.hidden=true}
 catch{fallback.hidden=false;fallback.value=text;fallback.select();msg('Select and copy the answers below.')}
}
window.addEventListener('pageshow',checkDraft)
send.onclick=async()=>{
 if(!isFilled(state)){msg('Choose an item or add a note before sending.');return}
 const saved=JSON.stringify(state)
 send.disabled=true;msg(remote?'Sending…':'Saving…')
 try{
 const name=state.name.trim()||'Anonymous'
 const row={name,round,ts:new Date().toISOString(),answers:encode(),ids,notes:{...state.notes},overall:state.overall}
 const d=await readVotes()
 const same=a=>a.name===row.name&&a.answers===row.answers&&a.overall===row.overall&&JSON.stringify(a.ids)===JSON.stringify(ids)&&JSON.stringify(a.notes)===JSON.stringify(row.notes)
 const last=d.submissions.filter(a=>a.name===name&&JSON.stringify(a.ids)===JSON.stringify(ids)).at(-1)
 if(last&&same(last)){
 if(remote)try{localStorage.setItem(formKey+':verified',saved)}catch{}checkDraft()
 msg(remote?'These answers are already in Results.':'These answers are saved locally.');return
 }
 const previous=d.submissions.slice()
 d.submissions.push(row)
 if(remote){
 const r=await fetch(CONFIG.store,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d),referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error()
 }else localStorage.setItem(storage+':submissions',JSON.stringify(d))
 const after=await readVotes()
 if(!after.submissions.some(s=>s.ts===row.ts&&same(s))||!previous.every(s=>after.submissions.some(a=>JSON.stringify(s)===JSON.stringify(a))))throw Error()
 if(remote)try{localStorage.setItem(formKey+':verified',saved)}catch{}
 checkDraft()
 msg((row.answers===encode()&&row.overall===state.overall&&row.name===(state.name.trim()||'Anonymous')&&JSON.stringify(row.notes)===JSON.stringify(state.notes))?(remote?'Answers sent and verified.':'Answers saved locally.'):'Earlier answers saved. Send the latest changes when ready.')
 }catch{msg('Could not verify the save. Your draft is here. Check Results or copy your answers.')}
 finally{send.disabled=false}
}
update()
