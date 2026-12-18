const configID='venture-pinstripe-19'
const storage='paulqc:'+configID
const params=new URLSearchParams(location.hash.slice(1))
let accessKey=params.get('v')||'';try{accessKey||=sessionStorage.getItem(storage+':link')||''}catch{}
const remote=/^[a-f0-9]{48}$/.test(accessKey)
if(remote)try{sessionStorage.setItem(storage+':link',accessKey)}catch{}
const CONFIG={id:configID,title:'Pinstripe · 19',store:''}
const linked=remote?'#v='+accessKey:''
document.querySelectorAll('[data-link]').forEach(a=>a.href=a.getAttribute('href')+linked)
const ready=(async()=>{if(remote){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('va19/'+accessKey))
 CONFIG.store='https://textdb.dev/api/data/qc-'+[...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('').slice(0,36)
}})()
async function readVotes(){
 await ready
 let d
 if(remote){
 const r=await fetch(CONFIG.store+'?t='+Date.now(),{cache:'no-store',signal:AbortSignal.timeout(13000),referrerPolicy:'no-referrer'})
 if(!r.ok)throw Error('Cannot read votes.')
 d=await r.json()
 }else d=JSON.parse(localStorage.getItem(storage+':submissions')||'{"submissions":[]}')
 if(!Array.isArray(d.submissions))throw Error('Could not load votes.')
 return d
}
