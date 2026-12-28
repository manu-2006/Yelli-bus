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
  for(const f of ['index.html','manifest.json','icon.svg','sw.js']) fs.copyFileSync(f,'public/'+f);
})().catch(e=>{console.error(e);process.exit(1)});
