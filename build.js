const fs=require('fs'),JSZip=require('jszip'),Papa=require('papaparse');
(async()=>{
  const r=await fetch('https://maps.reclaim.city/gtfs/bengaluru.zip');
  if(!r.ok) throw Error('GTFS download failed: '+r.status);
  const zip=await JSZip.loadAsync(Buffer.from(await r.arrayBuffer()));
  const csv=async n=>Papa.parse((await zip.file(n).async('string')).replace(/^\uFEFF/,''),{header:true,skipEmptyLines:true}).data;
  fs.mkdirSync('public',{recursive:true});
  const save=(n,d)=>fs.writeFileSync('public/'+n,JSON.stringify(d));
  save('stops.json',(await csv('stops.txt')).map(s=>[s.stop_id,s.stop_name,+s.stop_lat,+s.stop_lon,s.stop_desc||'']));
  save('routes.json',Object.fromEntries((await csv('routes.txt')).map(x=>[x.route_id,x.route_short_name||x.route_long_name])));
  save('trips.json',Object.fromEntries((await csv('trips.txt')).map(x=>[x.trip_id,x.route_id])));
  if(zip.file('calendar.txt')){
    const days='sunday monday tuesday wednesday thursday friday saturday'.split(' ');
    const mask=Object.fromEntries((await csv('calendar.txt')).map(c=>[c.service_id,days.reduce((m,d,i)=>m|(+c[d]<<i),0)]));
    save('cal.json',Object.fromEntries((await csv('trips.txt')).map(t=>[t.trip_id,mask[t.service_id]??127]).filter(x=>x[1]!==127)));
  } else save('cal.json',{});
  const B=Array.from({length:100},()=>({}));
  Papa.parse((await zip.file('stop_times.txt').async('string')).replace(/^\uFEFF/,''),{header:true,skipEmptyLines:true,step:({data:x})=>{
    const [h,m,sec]=(x.arrival_time||x.departure_time||'').split(':').map(Number);
    if(sec===undefined) return;
    const k=[...x.stop_id].reduce((a,c)=>(a*31+c.charCodeAt(0))%100,0);
    (B[k][x.stop_id]??=[]).push([x.trip_id,+x.stop_sequence,h*3600+m*60+sec]);
  }});
  fs.mkdirSync('public/t',{recursive:true});
  B.forEach((b,i)=>save('t/'+i+'.json',b));
  for(const f of ['index.html','manifest.json','icon.svg','sw.js','extra.js','times.js','pro.js','pro.css']) fs.copyFileSync(f,'public/'+f);
})().catch(e=>{console.error(e);process.exit(1)});
