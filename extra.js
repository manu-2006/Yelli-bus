const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage[k]||'[]');localStorage[k]=JSON.stringify(v)}catch{return[]}};
document.head.insertAdjacentHTML('beforeend','<style>.chips{display:flex;gap:8px;overflow-x:auto;padding:10px 14px 0}.chips button{flex:none;background:var(--card);color:var(--ink);min-height:44px;font-weight:500;max-width:260px;overflow:hidden;white-space:nowrap}#star,#lang{min-height:44px}#star{margin:0 18px 8px}#lang{margin-left:auto}#line li{cursor:pointer}#line li.alarm{color:var(--live);font-weight:800}</style>');
$('byBus').insertAdjacentHTML('afterend','<div class="chips" id="chips"></div>');
$('title').insertAdjacentHTML('afterend','<button id="star" hidden>☆ Save</button>');

/* favourites and recent */
const here=()=>mode==='bus'?(busQ?{bus:busQ}:null):(stop?{f:stop.stop_id,t:dest?.stop_id}:null);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const label=x=>x.bus||[x.f,x.t].filter(Boolean).map(i=>byId[i]?.stop_name).join(' to ');
let items=[];
function chips(){
  const fav=store('fav'), h=here();
  items=[...fav,...store('recent').filter(r=>!fav.some(f=>same(f,r)))].slice(0,10);
  $('chips').innerHTML=items.map((x,i)=>`<button data-i="${i}">${i<fav.length?'★ ':''}${esc(label(x))}</button>`).join('');
  $('star').hidden=!h;
  $('star').textContent=fav.some(f=>same(f,h))?'★ Saved':'☆ Save';
}
function recent(){const h=here(); if(h) store('recent',[h,...store('recent').filter(r=>!same(r,h))].slice(0,5)); chips()}
$('star').onclick=()=>{const h=here(), f=store('fav'); store('fav',f.some(x=>same(x,h))?f.filter(x=>!same(x,h)):[h,...f]); chips()};
$('chips').onclick=e=>{
  const x=items[e.target.closest('button')?.dataset.i]; if(!x||!stops.length) return;
  document.querySelector(`[data-tab=${x.bus?'bus':'stops'}]`).click();
  if(x.bus){$('n').value=x.bus; $('n').dispatchEvent(new Event('input')); chips()}
  else{dest=byId[x.t]||null; $('d').value=dest?.stop_name||''; field='q'; pick(x.f)}
};
const pick0=pick; pick=id=>{pick0(id); recent()};

/* route line and get down alert */
let path, alarm, watch, audio, lock;
const clear0=clearBus; clearBus=()=>{path?.remove(); path=null; clear0()};
const show0=showTrip; showTrip=()=>{
  show0();
  const u=updates.find(u=>info(u).key===trip); path?.remove(); if(!u) return;
  const left=times(u).filter(s=>when(s)>Date.now()/1000-30).map(s=>byId[get(s,'stopId')]);
  const p=positions[u.vehicle?.id]?.position;
  const pts=[...(p?[[p.latitude,p.longitude]]:[]),...left.filter(Boolean).map(s=>[s.stop_lat,s.stop_lon])];
  path=L.polyline(pts,{color:'#1453c4',weight:5,opacity:.75}).addTo(map);
  [...$('line').children].forEach((li,i)=>{const s=left[i]; if(!s) return; li.dataset.id=s.stop_id; li.tabIndex=0; li.classList.toggle('alarm',alarm===s.stop_id)});
  if(!alarm) $('note').textContent='Tap a stop below to get a get-down alert.';
  if(mode==='bus') recent();
};
function ring(name){
  navigator.vibrate?.([600,200,600,200,600]);
  if(audio){const o=audio.createOscillator(); o.connect(audio.destination); o.start(); o.stop(audio.currentTime+1.5)}
  $('note').textContent='Get down here: '+name; off();
}
function off(){navigator.geolocation.clearWatch(watch); lock?.release(); alarm=lock=null}
$('line').onclick=async e=>{
  const li=e.target.closest('li'), s=byId[li?.dataset.id]; if(!s) return;
  const again=alarm===s.stop_id; off(); [...$('line').children].forEach(x=>x.classList.remove('alarm'));
  if(again){$('note').textContent='Alert turned off.'; return}
  alarm=s.stop_id; li.classList.add('alarm'); audio??=new AudioContext();
  $('note').textContent='Alert set. Keep this screen open.';
  watch=navigator.geolocation.watchPosition(p=>{if(map.distance([p.coords.latitude,p.coords.longitude],[s.stop_lat,s.stop_lon])<400) ring(s.stop_name)},
    ()=>{off(); $('note').textContent='Location is off. Turn it on for the alert.'},{enableHighAccuracy:true});
  try{lock=await navigator.wakeLock?.request('screen')}catch{}
};

/* one change */
const name=s=>byId[get(s,'stopId')]?.stop_name;
function changes(){
  const now=Date.now()/1000, A=[], B=[], out=[];
  updates.forEach(u=>{
    const l=times(u).filter(s=>when(s)>now-30), i=l.findIndex(s=>at(s,stop)), j=l.findIndex(s=>at(s,dest));
    if(i>=0) A.push({...info(u),l:l.slice(i)});
    if(j>0) B.push({...info(u),l:l.slice(0,j+1)});
  });
  for(const a of A) for(const b of B){
    if(a.key===b.key) continue;
    const m=new Map(a.l.slice(1).map(s=>[name(s),when(s)]));
    const x=b.l.slice(0,-1).find(s=>m.has(name(s))&&when(s)>=m.get(name(s))+180);
    if(x) out.push({a,b,x:name(x),end:when(b.l.at(-1))});
  }
  return out.sort((p,q)=>p.end-q.end).slice(0,5);
}
const render0=render; render=()=>{
  render0();
  if(trip||mode!=='stops'||!dest||$('list').querySelector('[data-trip]')) return;
  const c=changes(); if(!c.length) return;
  $('note').textContent='No direct bus. Change once:';
  $('list').innerHTML=c.map(o=>`<button class="row" data-trip="${esc(o.a.key)}"><span class="plate">${esc(o.a.route)}</span><span class="plate">${esc(o.b.route)}</span><span class="to"><small>Change at</small>${esc(o.x)}</span><span class="eta">${mins(o.end)}<small>min</small></span></button>`).join('');
};

/* Kannada and English */
let kn=false; try{kn=localStorage.lang==='kn'}catch{}
document.querySelector('h1').insertAdjacentHTML('beforeend',`<button id="lang">${kn?'English':'ಕನ್ನಡ'}</button>`);
$('lang').onclick=()=>{try{localStorage.lang=kn?'en':'kn'}catch{} location.reload()};
const K={'Stops':'ನಿಲ್ದಾಣಗಳು','Bus number':'ಬಸ್ ಸಂಖ್ಯೆ','From stop':'ಎಲ್ಲಿಂದ','To stop':'ಎಲ್ಲಿಗೆ','Near me':'ಹತ್ತಿರದ','Choose a stop':'ನಿಲ್ದಾಣ ಆಯ್ಕೆಮಾಡಿ','Choose your From stop':'ಹೊರಡುವ ನಿಲ್ದಾಣ ಆಯ್ಕೆಮಾಡಿ','Pick your stop':'ನಿಮ್ಮ ನಿಲ್ದಾಣ ಆರಿಸಿ','No stop found':'ನಿಲ್ದಾಣ ಸಿಗಲಿಲ್ಲ','Try a shorter name.':'ಚಿಕ್ಕ ಹೆಸರು ಬರೆಯಿರಿ.','Loading stops. The first load can take a while.':'ನಿಲ್ದಾಣಗಳು ಲೋಡ್ ಆಗುತ್ತಿವೆ.','Stops are still loading.':'ನಿಲ್ದಾಣಗಳು ಇನ್ನೂ ಲೋಡ್ ಆಗುತ್ತಿವೆ.','Search by name, or tap Near me.':'ಹೆಸರು ಹುಡುಕಿ ಅಥವಾ ಹತ್ತಿರದ ಒತ್ತಿ.','Location is off. Type your stop name instead.':'ಲೊಕೇಶನ್ ಆಫ್ ಇದೆ. ನಿಲ್ದಾಣದ ಹೆಸರು ಬರೆಯಿರಿ.','Finding buses.':'ಬಸ್ ಹುಡುಕಲಾಗುತ್ತಿದೆ.','Searching.':'ಹುಡುಕಲಾಗುತ್ತಿದೆ.','Tap a bus to follow it.':'ಟ್ರ್ಯಾಕ್ ಮಾಡಲು ಬಸ್ ಒತ್ತಿ.','No direct live bus between these stops right now.':'ಈಗ ನೇರ ಬಸ್ ಇಲ್ಲ.','No live buses reported for this stop right now.':'ಈಗ ಈ ನಿಲ್ದಾಣಕ್ಕೆ ಲೈವ್ ಬಸ್ ಇಲ್ಲ.','No direct bus. Change once:':'ನೇರ ಬಸ್ ಇಲ್ಲ. ಒಂದು ಬಾರಿ ಬದಲಿಸಿ:','Change at':'ಇಲ್ಲಿ ಬದಲಿಸಿ','Back to all buses':'ಎಲ್ಲಾ ಬಸ್‌ಗಳಿಗೆ ಹಿಂತಿರುಗಿ','Find your bus':'ನಿಮ್ಮ ಬಸ್ ಹುಡುಕಿ','No live bus found':'ಲೈವ್ ಬಸ್ ಸಿಗಲಿಲ್ಲ','Tap a bus for trip details.':'ವಿವರಕ್ಕೆ ಬಸ್ ಒತ್ತಿ.','Check the route or registration number.':'ಮಾರ್ಗ ಅಥವಾ ನೋಂದಣಿ ಸಂಖ್ಯೆ ಪರಿಶೀಲಿಸಿ.','Bus':'ಬಸ್','Stops left':'ಉಳಿದ ನಿಲ್ದಾಣಗಳು','Next stop':'ಮುಂದಿನ ನಿಲ್ದಾಣ','Reaches the end in':'ಕೊನೆಯ ನಿಲ್ದಾಣಕ್ಕೆ','Speed':'ವೇಗ','Location updated':'ಸ್ಥಳ ನವೀಕರಣ','min':'ನಿಮಿಷ','☆ Save':'☆ ಉಳಿಸಿ','★ Saved':'★ ಉಳಿಸಲಾಗಿದೆ','Tap a stop below to get a get-down alert.':'ಇಳಿಯುವ ಎಚ್ಚರಿಕೆಗೆ ನಿಲ್ದಾಣ ಒತ್ತಿ.','Alert set. Keep this screen open.':'ಎಚ್ಚರಿಕೆ ಹೊಂದಿಸಲಾಗಿದೆ. ಸ್ಕ್ರೀನ್ ತೆರೆದಿಡಿ.','Alert turned off.':'ಎಚ್ಚರಿಕೆ ಆಫ್.','Live data did not load. Retrying shortly.':'ಲೈವ್ ಮಾಹಿತಿ ಸಿಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಲಾಗುವುದು.'};
function tr(n){
  if(n.nodeType===3){const t=n.data.trim(); if(K[t]) n.data=n.data.replace(t,K[t]); else if(t.startsWith('Get down here: ')) n.data='ಇಲ್ಲಿ ಇಳಿಯಿರಿ: '+t.slice(15)}
  else{if(n.placeholder&&K[n.placeholder]) n.placeholder=K[n.placeholder]; n.childNodes.forEach(tr)}
}
if(kn){document.documentElement.lang='kn'; tr(document.body); new MutationObserver(m=>m.forEach(r=>r.addedNodes.forEach(tr))).observe(document.body,{childList:true,subtree:true})}
chips(); document.addEventListener('click',()=>setTimeout(chips));
