/* GET /api/markets — DraftKings + FanDuel prices, injuries and weather for today's/tonight's games (see _markets.js).
   Rebuilt at most every 5 minutes; ?fresh=1 forces a rebuild. */
const {buildMarkets}=require("./_markets.js"); const {readJSON,writeJSON}=require("./_store.js");
let building=null;
module.exports=async(req,res)=>{
  res.setHeader("Cache-Control","public, s-maxage=60, stale-while-revalidate=300"); res.setHeader("Access-Control-Allow-Origin","*");
  const doc=await readJSON("edge/markets.json"); const age=doc&&doc.generatedAt?(Date.now()-new Date(doc.generatedAt))/6e4:999;
  if(doc&&age<5&&!(req.query&&req.query.fresh)){ res.status(200).json(doc); return; }
  try{ building=building||buildMarkets().then(async d=>{ await writeJSON("edge/markets.json",d); return d; }).finally(()=>{ building=null; }); res.status(200).json(await building); }
  catch(e){ if(doc) res.status(200).json({...doc,stale:true}); else res.status(502).json({error:String(e.message||e).slice(0,200)}); }
};
