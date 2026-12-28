/* GET /api/markets — DraftKings + FanDuel prices, injuries and weather for today's/tonight's games (see _markets.js).
   Rebuilt at most every 5 minutes; ?fresh=1 forces a rebuild. */
const {buildMarkets}=require("./_markets.js"); const {readJSON,writeJSON}=require("./_store.js");
let building=null;
/* Every build appends a compact price snapshot per game (DK + FD spread / total / moneyline) to edge/markets-hist.json:
   real line history for the Tonight view and, later, closing-line value for every call. Kept 4 days after kickoff. */
async function snapshot(d){
  const H=(await readJSON("edge/markets-hist.json"))||{}, t=Date.now();
  const pk=b=>b?[b.total&&b.total.line,b.total&&b.total.over,b.total&&b.total.under,b.spread&&b.spread.home,b.spread&&b.spread.homeOdds,b.spread&&b.spread.awayOdds,b.ml&&b.ml.home,b.ml&&b.ml.away]:null;
  d.games.forEach(g=>{ const s={t,s:g.state,dk:pk(g.dk),fd:pk(g.fd)}; const L=H[g.id]=H[g.id]||{date:g.date,snaps:[]}; const last=L.snaps[L.snaps.length-1];
    if(!last||JSON.stringify([last.dk,last.fd])!==JSON.stringify([s.dk,s.fd])) L.snaps.push(s); if(L.snaps.length>300) L.snaps.splice(1,L.snaps.length-300); });
  Object.keys(H).forEach(k=>{ if(t-new Date(H[k].date).getTime()>4*864e5) delete H[k]; });
  await writeJSON("edge/markets-hist.json",H);
  const out={}; d.games.forEach(g=>{ out[g.id]=H[g.id].snaps; }); return out;
}
module.exports=async(req,res)=>{
  res.setHeader("Cache-Control","public, s-maxage=60, stale-while-revalidate=300"); res.setHeader("Access-Control-Allow-Origin","*");
  const doc=await readJSON("edge/markets.json"); const age=doc&&doc.generatedAt?(Date.now()-new Date(doc.generatedAt))/6e4:999;
  if(doc&&age<5&&!(req.query&&req.query.fresh)){ res.status(200).json(doc); return; }
  try{ building=building||buildMarkets().then(async d=>{ await writeJSON("edge/markets.json",d); try{ d.history=await snapshot(d); await writeJSON("edge/markets.json",d); }catch(e){} return d; }).finally(()=>{ building=null; }); res.status(200).json(await building); }
  catch(e){ if(doc) res.status(200).json({...doc,stale:true}); else res.status(502).json({error:String(e.message||e).slice(0,200)}); }
};
