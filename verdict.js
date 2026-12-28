/* THE rule set for Edge — shared by the app (index.html) and the server (api/_applog.js).
   verdict(g) -> {tier, dir, conf, side, why}; playsOf(g) -> staked plays; result()/sideResult() grade them. */
/* ---- the one rule set: what's a PLAY, what's a LEAN, and how confident ---- */
/* From this week of the season on (bowls count as week 16+), a college model-only call is a lean, not a stake:
   the 55–58% tier since 2026-11-14, the 58%+ tier since 2026-12-28 (see CHANGELOG.md). The dog-implied OVER is not gated. */
const LATE_WK=7;
function verdict(g){
  if(g.noLine) return {tier:"none",why:["No line posted yet."]};
  const m=g.model, f=g.flags, why=[]; let pick=null;
  const late=typeof g.wk==="number"&&g.wk>=LATE_WK;   // unknown week (no g.wk) never gates
  if(g.lg==="cfb"){
    if(f.dogimp10&&!(m.dir==="UNDER"&&m.conf>=55)){ pick={dir:"OVER",tier:"play",conf:Math.max(60,m.dir==="OVER"?m.conf:0),rule:"dogimp10"}; why.push(`Big mismatch: the underdog is expected to score only ~${g.dogImp}. Backups and garbage-time scores push these over — OVER hit 54 / 56 / 58% in 2023–25 and 62% (51–31) in 2026. Nearly all of these games are weeks 1–3.`); }
    if(m.conf>=58&&(!pick||pick.dir===m.dir)&&!(late&&!pick)){ pick={dir:m.dir,tier:"play",conf:Math.max(pick?pick.conf:0,Math.min(65,m.conf)),rule:pick?pick.rule:"cfb-model58"}; why.push(`The totals model is ${m.conf}% on the ${m.dir} — its strongest tier: 60 / 68 / 58% across 2023–25 and 54% (21–18) in 2026.`); }
    else if(!pick&&m.conf>=58&&late){ pick={dir:m.dir,tier:"lean",conf:m.conf}; why.push(`The totals model is ${m.conf}% on the ${m.dir}, but from week ${LATE_WK} on (bowls included) a college model call is a lean, not a stake. Out of sample in 2026 its 58%+ calls went 15–21 from week 7 on (11–7 before), and across every 2026 college game the model did no better than a coin flip.`); }
    else if(!pick&&m.conf>=55&&late){ pick={dir:m.dir,tier:"lean",conf:m.conf}; why.push(`The totals model is ${m.conf}% on the ${m.dir}, but this 55–58% tier is a lean after week ${LATE_WK-1}: weeks 7+ it hit 56 / 58 / 47% in 2023–25 and 48% (24–26) in 2026, against 59 / 56 / 69 / 53% in weeks 1–6.`); }
    else if(!pick&&m.conf>=55){ pick={dir:m.dir,tier:"play",conf:m.conf,rule:"cfb-model55"}; why.push(`The totals model is ${m.conf}% on the ${m.dir}. In weeks 1–6 this 55–58% tier hit 59 / 56 / 69% in 2023–25 and 53% (30–27) in 2026.`); }
    else if(!pick&&m.conf>=52&&f.lowlast&&m.dir==="OVER"){ pick={dir:"OVER",tier:"lean",conf:55}; why.push(`A team is coming off a ≤30-point game (college overs after that, with the model leaning over: 58 / 67 / 56% in 2023–25, 49% in 2026) and the model tilts over at ${m.conf}%.`); }
    if(pick&&pick.dir==="OVER"&&f.lowlast&&pick.tier==="play") why.push("One of these teams just played a ≤30-point game — totals over-correct after those (58 / 67 / 56% in 2023–25, but only 49% in 2026).");
    if(pick&&f.rankclash&&pick.dir==="UNDER") why.push("Ranked vs ranked — these have leaned under the last three seasons.");
  } else {
    if(f.bothunder&&m.dir==="OVER"&&m.conf>=55){ pick={dir:"OVER",tier:"play",conf:Math.min(62,Math.max(58,m.conf)),rule:"nfl-bothunder"}; why.push(`Both teams' last game went under the total — NFL totals over-correct after that (over hit 55 / 59 / 63% the last three seasons) — and the model agrees at ${m.conf}%.`); }
    else if((f.windy||f.wet)&&!g.indoor&&!(m.conf>=58&&m.dir==="OVER")){ pick={dir:"UNDER",tier:m.conf>=58&&m.dir==="UNDER"?"play":"lean",conf:m.conf>=58&&m.dir==="UNDER"?Math.min(62,m.conf+1):57,half:true,rule:"nfl-weather"}; why.push(`Weather: ${g.weather.gust} mph gusts, ${g.weather.precip}% rain. NFL weather unders are 7–1 this season, but historically swingy (71 / 43 / 61% by year) and the market has usually moved the total already.`); }
    else if(f.bothunder&&!(m.dir==="UNDER"&&m.conf>=55)&&!f.windy){ pick={dir:"OVER",tier:"lean",conf:57}; why.push(`Both teams' last game went under the total. NFL totals over-correct after that: over hit 55 / 59 / 63% the last three seasons. The old board called this strong (58%); it's a lean here because the model doesn't back it (${m.conf}% ${m.dir}) and it's only 2–3 when re-checked on 2026 games.`); }
    else if(m.conf>=58){ pick={dir:m.dir,tier:"play",conf:Math.min(60,m.conf),half:true,rule:"nfl-model58"}; why.push(`The NFL totals model is ${m.conf}% on the ${m.dir}. At 58%+ it's 9–3 this season and was a small winner in each of the last three (55 / 57 / 52%) — $5 until it has a bigger sample.`); }
  }
  if(pick&&pick.dir==="OVER"&&f.windy){ why.push(`Skipped: ${g.weather.gust} mph gusts argue against an over.`); pick=null; }
  let side=null;
  if(g.lg==="nfl"&&g.spread!=null){ const a=Math.abs(g.spread), dog=g.spread>0?g.home:g.away, favT=g.spread<0?g.home:g.away;
    const o=g.openSpread!=null?Math.abs(g.openSpread):null, crossed=o!=null&&a>o&&[3,7].some(k=>o<k&&a>=k);
    if(crossed){ side={team:dog,line:+a,tier:"lean",conf:56}; why.push(`<b>Side lean:</b> the line moved through ${o<3&&a>=3?"3":"7"} toward the favorite (${o} → ${a}). Dogs getting a key number this way: 58% the last two seasons, 5–1 this season.`); }
    else if(a>=7&&a<=9.5){ side={team:dog,line:+a,tier:"lean",conf:56}; why.push(`<b>Side lean:</b> NFL dogs of +7 to +9.5 covered 57% the last three seasons and are 5–2 this season.`); }
    else if(a>=0.5&&a<=2.5){ side={team:favT,line:-a,tier:"lean",conf:55}; why.push(`<b>Side lean:</b> small NFL favorites (0.5–2.5) covered 55% the last three seasons and are 5–1 this season.`); } }
  if(f.unrfavfcs){ side={team:g.fav,line:-Math.abs(g.spread),tier:"play",conf:60,rule:"fcs-fav"}; why.push(`<b>Side:</b> ${g.fav} is unranked and laying ${Math.abs(g.spread)} to an FCS school. Unranked favorites keep their foot down in these games — the favorite covered 43 / 58 / 59% in 2023–25 (it failed 2023) and 60% (53–36) in 2026.`); }
  if(!pick&&!side) return {tier:"none",why:why.length?why:["Nothing measured says this line is off — the book's number looks fair."]};
  if(!pick) return {tier:side.tier==="play"?"play":"none",conf:side.conf,dir:null,side,why};
  return {...pick,side,why};
}
function sideResult(g,s){ if(!s||g.state==="pre") return null; if(g.state==="in") return "live"; const cm=(g.hs-g.as)+g.spread; if(cm===0) return "push"; return ((cm>0)===(s.team===g.home))?"win":"loss"; }
function result(g,v){ if(!v.dir||g.total==null) return null; const t=g.hs+g.as; if(g.state==="post") return t===g.total?"push":((t>g.total)===(v.dir==="OVER")?"win":"loss"); if(g.state==="in") return "live"; return null; }
/* every staked play on a game (a game can carry a total AND a side) */
function playsOf(g){ const v=verdict(g), out=[];
  if(v.dir&&v.tier==="play") out.push({g,v,rule:v.rule||null,lab:`${v.dir} ${g.total}`,conf:v.conf,r:result(g,v),amt:v.half?5:10,price:v.dir==="OVER"?g.overOdds:g.underOdds});
  if(v.side&&v.side.tier==="play") out.push({g,v,rule:v.side.rule||null,lab:`${v.side.team} ${v.side.line}`,conf:v.side.conf,r:sideResult(g,v.side),amt:10,price:null});
  return out; }

/* plain-English names for each staked rule — the History screen groups by these */
const RULES={"dogimp10":"College · big mismatch OVER","cfb-model58":"College · model 58%+","cfb-model55":"College · model 55–58%",
  "fcs-fav":"College · favorite vs FCS (side)","nfl-bothunder":"NFL · both last games under → OVER","nfl-weather":"NFL · weather UNDER","nfl-model58":"NFL · model 58%+"};
if(typeof module!=="undefined") module.exports={LATE_WK,RULES,verdict,result,sideResult,playsOf};
