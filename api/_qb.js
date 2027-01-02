/* NFL backup-QB flag (a LEAN, never staked). Matches the held-out test in edge-research notes/tests/2027-01-01-nfl-backup-qb-*:
   - a team's starter in a game = the passer with the most attempts;
   - its USUAL starter = the QB who started the most of the team's EARLIER games this season (ties -> the most recent),
     and only once the team has 2+ earlier games with passer data (otherwise unknown = no flag);
   - the test counted a backup start when the usual starter threw 0 passes. Before kickoff we can only see the injury
     report, so live the flag fires when the usual starter is listed Out / Doubtful / Injured Reserve / Suspended.
     (A benched or traded usual starter is missed live: the live rule is a subset of the tested one.)
   Held-out (direction picked on 2023-24 only): 2025 OVER 50-36, 2026 OVER 43-38, pooled 93-74 (55.7%), n=167. */
const OUT_RE=/out|doubtful|injured reserve|suspen/i;
/* ESPN summary -> {TEAM:[[athleteId, attempts], ...]} (empty object if no box score yet) */
function parsePassers(sum){
  const rec={};
  (((sum||{}).boxscore||{}).players||[]).forEach(t=>{ const ab=(t.team||{}).abbreviation; if(!ab) return;
    (t.statistics||[]).forEach(s=>{ if(s.name!=="passing") return;
      rec[ab]=(s.athletes||[]).map(a=>{ const ca=String((a.stats||[])[0]||"0/0").split("/"); return [String((a.athlete||{}).id),Number(ca[1])||0]; }); }); });
  return rec;
}
const starterOf=ps=>ps&&ps.length?ps.reduce((b,p)=>p[1]>b[1]?p:b)[0]:null;
/* starter ids in date order -> the usual starter's id (null if fewer than 2 games) */
function usualStarter(ids){
  if(!ids||ids.length<2) return null;
  const cnt={}; ids.forEach((s,i)=>{ cnt[s]=[(cnt[s]?cnt[s][0]:0)+1,i]; });
  return Object.keys(cnt).reduce((b,s)=>(!b||cnt[s][0]>cnt[b][0]||(cnt[s][0]===cnt[b][0]&&cnt[s][1]>cnt[b][1]))?s:b,null);
}
/* ESPN summary -> {TEAM:{athleteId:{n,status}}} for QBs listed Out/Doubtful/IR/Suspended */
function qbOut(sum){
  const out={};
  (((sum||{}).injuries)||[]).forEach(t=>{ const ab=(t.team||{}).abbreviation; if(!ab) return;
    (t.injuries||[]).forEach(j=>{ const a=j.athlete||{}; if(((a.position||{}).abbreviation)!=="QB") return;
      const st=j.status||(j.type||{}).description||""; if(!OUT_RE.test(st)) return;
      (out[ab]=out[ab]||{})[String(a.id)]={n:a.displayName||a.shortName||"",status:st}; }); });
  return out;
}
/* One upcoming game. pastGames = this team's earlier games (date order) as [{id}], qb = {gameId: parsePassers()}.
   Returns [{team,n,status}] for each side whose usual starter is listed out. Unknown history (a missing box score) = no flag. */
function backupFlags(g,pastByTeam,qb,outMap){
  const res=[];
  [g.home,g.away].forEach(t=>{
    const past=pastByTeam[t]||[]; if(past.some(x=>!qb[x.id])) return;
    const ids=past.map(x=>starterOf(qb[x.id][t])).filter(Boolean);
    const u=usualStarter(ids); const o=u&&(outMap[t]||{})[u];
    if(o) res.push({team:t,n:o.n,status:o.status});
  });
  return res;
}
module.exports={parsePassers,usualStarter,starterOf,qbOut,backupFlags,OUT_RE};
