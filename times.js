let win=60, plan=[], planKey='', cal={};
fetch('cal.json').then(r=>r.json()).then(c=>cal=c).catch(()=>{});
const many=L.layerGroup().addTo(map), cache={};
const bucket=id=>[...id].reduce((a,c)=>(a*31+c.charCodeAt(0))%100,0);
const file=k=>cache[k]??=fetch('t/'+k+'.json').then(r=>{if(!r.ok)throw 0;return r.json()}).catch(e=>{delete cache[k];throw e});
async function visits(p){
  const ids=stops.filter(s=>s.stop_name===p.stop_name).map(s=>s.stop_id);
  return (await Promise.all(ids.map(async id=>(await file(bucket(id)))[id]||[]))).flat();
}
async function loadPlan(key){
  try{
    const [a,b]=await Promise.all([visits(stop),visits(dest)]), end={};
    b.forEach(([t,n,s])=>(end[t]??=[]).push([n,s]));
    const out=a.flatMap(([t,n,s])=>{const e=end[t]?.find(x=>x[0]>n);return e?[{t,s,ride:Math.round((e[1]-s)/60)}]:[]});
    if(key===planKey){plan=out; render()}
  }catch{ if(key===planKey){planKey=''; $('note').textContent='Timetable did not load.'} }
}
document.head.insertAdjacentHTML('beforeend','<style>#win button{flex:1;background:var(--card);color:var(--ink)}#win button.on{background:var(--sun);color:#0e2238}.tag{background:#0e2238;color:#ffc42e;border:2px solid #ffc42e;border-radius:8px;font-weight:800;text-align:center}</style>');
$('title').insertAdjacentHTML('beforebegin','<div class="chips" id="win" hidden>'+[15,30,60].map(m=>`<button data-m="${m}">${m} min</button>`).join('')+'</div>');
$('win').onclick=e=>{const m=+e.target.dataset.m; if(m){win=m; render()}};

const renderOld=render; render=()=>{
  many.clearLayers();
  const on=mode==='stops'&&stop&&dest&&!picking;
  $('win').hidden=!on||!!trip;
  if(!on||trip) return renderOld();
  [...$('win').children].forEach(x=>x.classList.toggle('on',+x.dataset.m===win));
  const key=stop.stop_id+'>'+dest.stop_id;
  if(key!==planKey){planKey=key; plan=[]; $('list').innerHTML=''; $('note').textContent='Finding buses.'; loadPlan(key); return}
  const now=Date.now()/1000, day=(now+19800)%86400;
  const live=updates.flatMap(u=>{
    const l=times(u), i=l.findIndex(s=>at(s,stop)&&when(s)>now-30);
    const e=i>=0&&l.slice(i+1).find(s=>at(s,dest));
    return e?[{...info(u),u,m:mins(when(l[i])),ride:mins(when(e))-mins(when(l[i]))}]:[];
  });
  const ids=new Set(live.map(b=>b.key.split('|')[0]));
  const weekday=new Date((now+19800)*1000).getUTCDay();
  const sched=plan.filter(p=>((cal[p.t]??127)>>weekday)&1).flatMap(p=>{
    const m=Math.round(((p.s-day+86400)%86400)/60), route=routes[trips[p.t]]||'Bus';
    return ids.has(p.t)||live.some(b=>b.route===route&&Math.abs(b.m-m)<6)?[]:[{route,m,ride:p.ride}];
  });
  const all=[...live,...sched].filter(b=>b.m<=win).sort((a,b)=>a.m-b.m);
  if(!all.length){renderOld(); return}
  $('note').textContent=all.length+' buses. Live ones can be tracked.';
  $('list').innerHTML=all.map(b=>`<button class="row" ${b.key?`data-trip="${esc(b.key)}"`:'disabled style="opacity:.65"'}><span class="plate">${esc(b.route)}</span><span class="to">${b.key?'● Live':'Timetable'}<small>${b.ride} min ride</small></span><span class="eta">${b.m}<small>min</small></span></button>`).join('');
  live.filter(b=>b.m<=win).forEach(b=>{
    const p=positions[b.u.vehicle?.id]?.position; if(!p) return;
    L.marker([p.latitude,p.longitude],{icon:L.divIcon({className:'',html:`<div class="tag">${esc(b.route)}</div>`,iconSize:[54,24]})})
      .on('click',()=>{trip=b.key; render()}).addTo(many);
  });
};
const showOld=showTrip; showTrip=()=>{many.clearLayers(); $('win').hidden=true; showOld()};
const choicesOld=choices; choices=l=>{many.clearLayers(); $('win').hidden=true; choicesOld(l)};
document.querySelector('.tabs').addEventListener('click',()=>{many.clearLayers(); $('win').hidden=true; if(mode==='stops'&&stop) render()});
