const ids=['Slide 4','Fit','Portrait','Motion']
const boxes=[...document.querySelectorAll('[data-id]')]
const verdicts={K:'Keep',F:'Flag',X:'Kill'}
let state={answers:{},notes:{},overall:'',name:''}
try{state={...state,...JSON.parse(localStorage.getItem(storage)||'{}')}}catch{}
const verdict=k=>(state.notes[k]||'').trim()&&state.answers[k]!=='X'?'F':state.answers[k]||'-'
const start=params.get('r')||''
if(/^[KFX-]{4}$/.test(start))ids.forEach((k,i)=>{if(start[i]!==verdict(k))state.answers[k]=start[i]})
const encode=()=>ids.map(verdict).join('')
const msg=s=>document.getElementById('status').textContent=s
function update(){
 for(const box of boxes){
 const id=box.dataset.id
 box.querySelectorAll('[data-verdict]').forEach(b=>b.setAttribute('aria-pressed',String(verdict(id)===b.dataset.verdict)))
 box.querySelector('textarea').classList.toggle('annotated',!!(state.notes[id]||'').trim())
 }
 document.querySelector('#progress').textContent=encode().replaceAll('-','').length+' / 4'
 try{localStorage.setItem(storage,JSON.stringify(state));history.replaceState(null,'',(remote?linked+'&':'#')+'r='+encode())}
 catch{msg('Browser saving unavailable. Copy your answers.')}
}
function changed(){msg(remote?'Saved on this device. Tap Send answers when ready.':'Saved on this device.');update()}
for(const box of boxes){
 const id=box.dataset.id
 box.innerHTML='<div class="choices">'+Object.entries(verdicts).map(([k,v])=>'<button data-verdict="'+k+'">'+v+'</button>').join('')+'</div><textarea rows="1" placeholder="Notes" aria-label="Notes for '+id+'"></textarea>'
 box.querySelectorAll('button').forEach(b=>b.onclick=()=>{let k=b.dataset.verdict;state.answers[id]=state.answers[id]===k?'-':k;changed()})
 const t=box.querySelector('textarea');t.value=state.notes[id]||'';t.oninput=()=>{state.notes[id]=t.value;changed()}
}
for(const f of ['overall','name']){const i=document.getElementById(f);i.value=state[f];i.oninput=()=>{state[f]=i.value;changed()}}
const send=document.getElementById('send'),copy=document.getElementById('copy'),fallback=document.getElementById('fallback')
if(!remote){send.textContent='Save answers';msg('Local review. Open your voting link to send answers across devices.')}
copy.onclick=async()=>{
 const text=[CONFIG.title,state.name,...ids.map(id=>id+' · '+(verdicts[verdict(id)]||'—')+(state.notes[id]?' · '+state.notes[id]:'')),state.overall,location.origin+location.pathname+'#r='+encode()].join('\n')
 try{await navigator.clipboard.writeText(text);msg('Answers copied.');fallback.hidden=true}
 catch{fallback.hidden=false;fallback.value=text;fallback.select();msg('Select and copy the answers below.')}
}
send.onclick=async()=>{
 send.disabled=true;msg(remote?'Sending…':'Saving…')
 try{
 const name=state.name.trim()||'Anonymous'
 const row={name,ts:new Date().toISOString(),answers:encode(),ids,notes:{...state.notes},overall:state.overall}
 const d=await readVotes();d.submissions=d.submissions.filter(s=>s.name.trim().toLowerCase()!==name.toLowerCase());d.submissions.push(row)
 if(remote){
 const r=await fetch(CONFIG.store,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d),referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error()
 }else localStorage.setItem(storage+':submissions',JSON.stringify(d))
 const after=await readVotes()
 if(!after.submissions.some(s=>s.name===name&&s.ts===row.ts&&s.answers===row.answers&&s.overall===row.overall))throw Error()
 msg((row.answers===encode()&&row.overall===state.overall&&row.name===(state.name.trim()||'Anonymous')&&JSON.stringify(row.notes)===JSON.stringify(state.notes))?(remote?'Answers sent and verified.':'Answers saved locally.'):'Earlier answers saved. Send the latest changes when ready.')
 }catch{msg('Could not verify the save. Your draft is here. Check Results or copy your answers.')}
 finally{send.disabled=false}
}
update()
