/* Grades board calls whose game has left the engine's Mon–Sun window before it was graded.
   The engine (board.html, run on Vercel in UTC) only grades games that are in the current week's
   window. A Sunday game that ends after 00:00 UTC Monday (every late-afternoon NFL kick, every
   Sunday-night bowl, and the Super Bowl itself) drops out of the window before the grader sees
   it final, so it stayed ungraded forever: 43 calls were stuck on 2026-12-28. This looks each such
   game up by id and grades it with exactly the rules gradeRecords() uses. */
const {fetchOne}=require("./_espn.js");
const SITE={nfl:"https://site.api.espn.com/apis/site/v2/sports/football/nfl",cfb:"https://site.api.espn.com/apis/site/v2/sports/football/college-football"};
const AFTER_KICK_MS=4*36e5;   // a game is worth looking up 4 h after kickoff
const MAX_PER_RUN=40;         // bounded: one grader run never fans out into hundreds of calls

/* final score of one event from its summary, or null if it isn't final (or ESPN didn't answer) */
function finalOf(sum){
  const c=(((sum||{}).header||{}).competitions||[])[0]; if(!c) return null;
  const st=((c.status||{}).type)||{}; if(st.state!=="post"&&!st.completed) return null;
  const h=(c.competitors||[]).find(x=>x.homeAway==="home"), a=(c.competitors||[]).find(x=>x.homeAway==="away");
  const hs=Number(h&&h.score), as=Number(a&&a.score);
  if(!h||!a||Number.isNaN(hs)||Number.isNaN(as)) return null;
  return {hs,as,cancelled:/cancel|postpon/i.test(st.name||st.description||"")};
}
/* same result rules as board.html gradeRecords() */
function gradeOne(rec,hs,as){
  if(rec.type==="total"){ if(rec.lineTotal==null) return null; const t=hs+as; return t===rec.lineTotal?"push":((rec.dir==="OVER")===(t>rec.lineTotal)?"win":"loss"); }
  if(rec.lineSpread==null) return null;
  const cm=(hs-as)+rec.lineSpread; if(cm===0) return "push";
  return ((cm>0)===(rec.dir===rec.homeAb))?"win":"loss";
}
async function gradeOrphans(records,{now=Date.now(),fetch1=fetchOne}={}){
  const due=records.filter(r=>!r.graded&&r.gameId&&r.kickoff&&now-r.kickoff>AFTER_KICK_MS&&SITE[r.lg]);
  const ids=[...new Set(due.map(r=>r.lg+"|"+r.gameId))].slice(0,MAX_PER_RUN);
  const finals={};
  await Promise.all(ids.map(async k=>{ const [lg,id]=k.split("|"); finals[k]=finalOf(await fetch1(`${SITE[lg]}/summary?event=${id}`)); }));
  const graded=[];
  due.forEach(rec=>{ const f=finals[rec.lg+"|"+rec.gameId]; if(!f||f.cancelled) return;
    const r=gradeOne(rec,f.hs,f.as); if(!r) return;
    const seenPre=rec.kickoff?Math.min(rec.lastSeenTs||0,rec.kickoff):(rec.lastSeenTs||0);
    const gapMin=(seenPre&&rec.lastStrongTs)?(seenPre-rec.lastStrongTs)/6e4:0;
    rec.result=r; rec.faded=gapMin>30; rec.graded=true; rec.finalHome=f.hs; rec.finalAway=f.as; rec.gradedLate=true;
    graded.push(rec); });
  return {looked:ids.length,graded};
}
module.exports={gradeOrphans,finalOf,gradeOne,AFTER_KICK_MS};
