function cleanCopyText(value){
 let out=String(value??'')
 if(accessKey)out=out.split(accessKey).join('[private]')
 if(CONFIG.store)out=out.split(CONFIG.store).join('[private]')
 return out.replace(/(?:https?:\/\/|applenotes:|codex:\/\/|file:\/\/)\S+/gi,'[link removed]').replace(/(?:[?#&]|\b)(?:v|access[_-]?token|api[_-]?key|key|token|secret|authorization)\s*[=:]\s*[^\s&]+/gi,'[private]').replace(/\b(?:qc-)?[a-f0-9]{32,}\b/gi,'[private]').replace(/\bBearer\s+\S+/gi,'[private]')
}
function bindAnswerCopy(read){
 const panel=document.getElementById('copyPanel'),msg=document.getElementById('copyMessage'),box=document.getElementById('manualCopy')
 const select=()=>{box.focus();box.select();box.setSelectionRange(0,box.value.length)}
 document.getElementById('selectCopy').onclick=select
 document.getElementById('dismissCopy').onclick=()=>{panel.hidden=true;box.value=''}
 let timer
 document.querySelectorAll('[data-copy]').forEach(btn=>btn.onclick=async()=>{
  const raw=read()
  clearTimeout(timer)
  panel.hidden=false;box.hidden=true;box.value=''
  document.getElementById('selectCopy').hidden=true
  if(!raw){msg.textContent='No answers to copy yet.';return}
  const content=cleanCopyText(raw)
  try{
   await navigator.clipboard.writeText(content)
   msg.textContent='Answers copied.'
   timer=setTimeout(()=>panel.hidden=true,3200)
  }catch{
   box.value=content;box.hidden=false;document.getElementById('selectCopy').hidden=false
   msg.textContent='Select the text, then press and hold to copy.'
   select()
  }
 })
}
