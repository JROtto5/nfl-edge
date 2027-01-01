/* Permanent per-game market archive, for closing-line value and weather/QB back-tests.
   The price log (edge/markets-hist.json) is trimmed 4 days after kickoff and keeps no weather, so no open/close history
   was building up. While a game is still "pre", noteGame() keeps a few extra fields on its price-log entry. Once
   kickoff has passed, archiveRecord() turns the entry into one small record. /api/markets stores the records per
   season in edge/markets-archive-<season>.json, which is never trimmed. Data only: nothing here feeds a pick or a stake.
   "open" is the first DK/FD snapshot we saw (games enter the log about 30 h before kickoff), not the book's true open.
   dkOpen is ESPN's own DraftKings opening number. "close" is the last snapshot taken before the scheduled kickoff.
   ESPN can still say "pre" for a while after kickoff while the books already post in-game prices, so a snapshot only
   counts as pre-game if its time is before the scheduled kickoff, not just if ESPN's state says "pre". */
const ARCH_V=2;   // records archived by v1 (arch:1) could hold in-game prices as the "close"; re-archive them once
const kickoff=L=>new Date(L.date).getTime();
const FIELDS=["total","over","under","spreadHome","spreadHomeOdds","spreadAwayOdds","mlHome","mlAway"];
const season=date=>{ const d=new Date(date); return d.getUTCMonth()>=2?d.getUTCFullYear():d.getUTCFullYear()-1; };   // Jan/Feb games belong to the previous season
const wxOf=w=>w?{temp:w.temp??null,gust:w.gust??null,precip:w.precip??null}:null;
function noteGame(L,g,t){
  L.lg=g.lg; L.away=g.away; L.home=g.home; L.indoor=!!g.indoor; if(g.venue) L.venue=g.venue;
  if(g.state!=="pre"||!(t<kickoff({date:L.date||g.date}))) return L;
  const wx=wxOf(g.weather); if(wx){ if(!L.wx0) L.wx0={t,...wx}; L.wxc={t,...wx}; }
  if(g.dk) L.dkOpen={total:g.dk.total&&g.dk.total.open,spread:g.dk.spread&&g.dk.spread.open,mlHome:g.dk.ml&&g.dk.ml.openHome,mlAway:g.dk.ml&&g.dk.ml.openAway};
  L.qbOut=(g.injuries||[]).filter(j=>j.pos==="QB"&&/out|doubtful|injured reserve/i.test(j.status||"")).map(j=>`${j.team}:${j.n}:${j.status}`);
  L.lastPre=t; return L;
}
function archiveRecord(id,L){
  const ko=kickoff(L), pre=(L.snaps||[]).filter(s=>s.s==="pre"&&s.t<ko); if(!pre.length) return null;
  const f=pre[0], c=pre[pre.length-1];
  return {id,lg:L.lg||null,date:L.date,away:L.away||null,home:L.home||null,indoor:L.indoor??null,venue:L.venue||null,
    open:{t:f.t,dk:f.dk,fd:f.fd},close:{t:c.t,lastSeen:L.lastPre&&L.lastPre<ko?L.lastPre:c.t,dk:c.dk,fd:c.fd},dkOpen:L.dkOpen||null,
    wxFirst:L.wx0||null,wxClose:L.wxc||null,qbOut:L.qbOut||[]};
}
/* price-log entries whose kickoff has passed and that are not archived yet (or only by v1), grouped by season */
function dueBySeason(H,t){
  const by={}; Object.keys(H).forEach(k=>{ const L=H[k]; if(!L||(L.arch||0)>=ARCH_V||!(kickoff(L)<=t)) return; if(!(L.snaps||[]).some(s=>s.s==="pre"&&s.t<kickoff(L))) return; (by[season(L.date)]=by[season(L.date)]||[]).push(k); });
  return by;
}
const emptyArchive=s=>({season:Number(s),about:"First (open) and last pre-kickoff (close) DraftKings/FanDuel prices per game, with ESPN forecast weather and QBs listed Out/Doubtful. Data only. See api/_archive.js.",fields:FIELDS,games:{}});
module.exports={ARCH_V,FIELDS,season,noteGame,archiveRecord,dueBySeason,emptyArchive};
