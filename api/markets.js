/* GET /api/markets — DraftKings + FanDuel prices, injuries and weather for today's/tonight's games (see _markets.js).
   GET /api/markets?archive=2026 — the permanent per-game open/close/weather archive for a season (data only).
   Rebuilt at most every 5 minutes; ?fresh=1 forces a rebuild. */
const {buildMarkets}=require("./_markets.js"); const {readJSON,readJSONStrict,writeJSON}=require("./_store.js");
const AR=require("./_archive.js");
let building=null;
/* Every build appends a compact price snapshot per game (DK + FD spread / total / moneyline) to edge/markets-hist.json:
   real line history for the Tonight view and, later, closing-line value for every call. Kept 4 days after kickoff.
   Once a game kicks off, its open/close/forecast weather go into the permanent season archive (see _archive.js). */
async function snapshot(d){
  const H=(await readJSON("edge/markets-hist.json"))||{}, t=Date.now();
  const pk=b=>b?[b.total&&b.total.line,b.total&&b.total.over,b.total&&b.total.under,b.spread&&b.spread.home,b.spread&&b.spread.homeOdds,b.spread&&b.spread.awayOdds,b.ml&&b.ml.home,b.ml&&b.ml.away]:null;
  d.games.forEach(g=>{ const s={t,s:g.state,dk:pk(g.dk),fd:pk(g.fd)}; const L=H[g.id]=H[g.id]||{date:g.date,snaps:[]}; const last=L.snaps[L.snaps.length-1];
    if(!last||JSON.stringify([last.dk,last.fd])!==JSON.stringify([s.dk,s.fd])) L.snaps.push(s); if(L.snaps.length>300) L.snaps.splice(1,L.snaps.length-300); AR.noteGame(L,g,t); });
  await archive(H,t);
  Object.keys(H).forEach(k=>{ if(t-new Date(H[k].date).getTime()>4*864e5) delete H[k]; });
  await writeJSON("edge/markets-hist.json",H);
  const out={}; d.games.forEach(g=>{ out[g.id]=H[g.id].snaps; }); return out;
}
/* move kicked-off games into edge/markets-archive-<season>.json. A failed archive read skips this round (retried on
   the next build) instead of overwriting the archive with an empty one. */
async function archive(H,t){
  for(const [s,ids] of Object.entries(AR.dueBySeason(H,t))){
    try{ const p=`edge/markets-archive-${s}.json`, A=(await readJSONStrict(p))||AR.emptyArchive(s);
      ids.forEach(k=>{ const r=AR.archiveRecord(k,H[k]); if(r) A.games[k]=r; });
      A.updatedAt=new Date(t).toISOString(); await writeJSON(p,A); ids.forEach(k=>{ H[k].arch=AR.ARCH_V; }); }catch(e){}
  }
}
module.exports=async(req,res)=>{
  const yr=req.query&&req.query.archive;
  if(yr!=null){ res.setHeader("Access-Control-Allow-Origin","*");
    if(!/^20\d\d$/.test(String(yr))){ res.status(400).json({error:"archive=<season year>, e.g. archive=2026"}); return; }
    const A=await readJSON(`edge/markets-archive-${yr}.json`); res.setHeader("Cache-Control","public, s-maxage=300, stale-while-revalidate=600");
    res.status(A?200:404).json(A||{error:`no archive for ${yr} yet`}); return; }
  res.setHeader("Cache-Control","public, s-maxage=60, stale-while-revalidate=300"); res.setHeader("Access-Control-Allow-Origin","*");
  const doc=await readJSON("edge/markets.json"); const age=doc&&doc.generatedAt?(Date.now()-new Date(doc.generatedAt))/6e4:999;
  if(doc&&age<5&&!(req.query&&req.query.fresh)){ res.status(200).json(doc); return; }
  try{ building=building||buildMarkets().then(async d=>{ await writeJSON("edge/markets.json",d); try{ d.history=await snapshot(d); await writeJSON("edge/markets.json",d); }catch(e){} return d; }).finally(()=>{ building=null; }); res.status(200).json(await building); }
  catch(e){ if(doc) res.status(200).json({...doc,stale:true}); else res.status(502).json({error:String(e.message||e).slice(0,200)}); }
};
