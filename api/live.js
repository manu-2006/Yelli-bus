const get=async n=>{const r=await fetch(`https://maps.reclaim.city/bengaluru/rt/${n}.json`,{signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error(n+' returned '+r.status);return (await r.json()).entity||[]};
module.exports=async(req,res)=>{
  try{
    const set=k=>new Set(String(req.query[k]||'').split(',').filter(Boolean));
    const S=set('s'),R=set('r'),T=set('t'),reg=String(req.query.reg||'');
    const [tu,vp]=await Promise.all([get('trip_updates'),get('vehicle_positions')]);
    const trip=tu.filter(e=>{
      const u=e.tripUpdate||e.trip_update; if(!u) return false;
      const d=u.trip||{}, veh=String(u.vehicle?.label||u.vehicle?.id||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
      return T.has(d.tripId||d.trip_id)||R.has(d.routeId||d.route_id)||(reg.length>3&&veh.includes(reg))
        ||(u.stopTimeUpdate||u.stop_time_update||[]).some(x=>S.has(x.stopId||x.stop_id));
    });
    const ids=new Set(trip.map(e=>(e.tripUpdate||e.trip_update).vehicle?.id));
    res.setHeader('Cache-Control','s-maxage=10, stale-while-revalidate=20');
    res.json({t:{entity:trip},v:{entity:vp.filter(e=>ids.has(e.vehicle?.vehicle?.id))}});
  }catch(e){res.status(502).json({error:e.message})}
};
2
