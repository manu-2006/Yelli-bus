$('note').insertAdjacentHTML('afterend','<div id="bar" hidden><span></span><button id="again">Refresh</button><button id="share">Share</button></div>');
let updated=0;
const oldRefresh=refresh;
refresh=async()=>{
  $('list').classList.toggle('load',!$('list').children.length&&!!(stop||busQ));
  await oldRefresh(); $('list').classList.remove('load');
};
$('again').onclick=()=>refresh();
$('share').onclick=()=>{
  const u=updates.find(u=>info(u).key===trip), p=u&&positions[u.vehicle?.id]?.position;
  const text=$('title').textContent+(p?` https://maps.google.com/?q=${p.latitude},${p.longitude}`:' '+location.origin);
  navigator.share?navigator.share({text}).catch(()=>{}):open('https://wa.me/?text='+encodeURIComponent(text));
};
setInterval(()=>{
  $('bar').hidden=!updated;
  $('bar').firstChild.textContent='Updated '+Math.round((Date.now()-updated)/1000)+' s ago';
},1000);
