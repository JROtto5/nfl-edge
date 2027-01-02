/* THE rule set for Edge — shared by the app (index.html) and the server (api/_applog.js).
   verdict(g) -> {tier, dir, conf, side, why}; playsOf(g) -> staked plays; result()/sideResult() grade them. */
/* ---- the one rule set: what's a PLAY, what's a LEAN, and how confident ---- */
/* From this week of the season on (bowls count as week 16+), a college model-only call is a lean, not a stake:
   the 55–58% tier since 2026-11-14, the 58%+ tier since 2026-12-28 (see CHANGELOG.md). The dog-implied OVER is not gated. */
const LATE_WK=7;
/* Postseason (bowls, CFP, NFL playoffs) and NFL week 18. Every number below is from reports/postseason/RESULTS.md:
   2023–25 postseason games, closing line, gates written before the first run. Nothing new passed the stake gate
   (n ≥ 40, 56%+, every season ≥ 52.4%), so the new postseason spots are leans or info, never stakes.
   NFL week 18: starters rest in games we can't identify ahead of time, so nothing is staked that week.
   NFL playoffs: stricter totals, a staked total needs the model at 60%+ (58% in the regular season). */
const PLAYOFF_MIN=60;
/* Display only: the college totals model is overconfident. On held-out 2024-26 games its lean toward 50% was best at
   k ~ .4 (edge-research notes/tests/2026-12-30-shrink-RESULT.md), so a raw 60% is really about 54%. Every college model
   percent a person sees is the calibrated one, p' = 50 + k(p - 50). The rules below still read the raw number (m.conf);
   stakes and tiers do not change. NFL is shown raw: its held-out calibration was fine. */
const CFB_K=0.4;
function calConf(lg,conf){ if(conf==null) return null; return lg==="cfb"?Math.round((50+CFB_K*(conf-50))*10)/10:conf; }
const cfbPct=c=>`${calConf("cfb",c)}% after calibration (raw ${c}%)`;
function verdict(g){
  if(g.noLine) return {tier:"none",why:["No line posted yet."]};
  const m=g.model, f=g.flags, why=[]; let pick=null;
  const late=typeof g.wk==="number"&&g.wk>=LATE_WK;   // unknown week (no g.wk) never gates
  const post=!!g.post, wk18=g.lg==="nfl"&&!post&&g.wk===18, notes=postNotes(g);
  if(g.lg==="cfb"){
    if(f.dogimp10&&!(m.dir==="UNDER"&&m.conf>=55)){ pick={dir:"OVER",tier:"play",conf:Math.max(60,m.dir==="OVER"?m.conf:0),rule:"dogimp10"}; why.push(`Big mismatch: the underdog is expected to score only ~${g.dogImp}. Backups and garbage-time scores push these over — OVER hit 54 / 56 / 58% in 2023–25 and 62% (51–31) in 2026. Nearly all of these games are weeks 1–3.`); }
    if(m.conf>=58&&(!pick||pick.dir===m.dir)&&!(late&&!pick)){ pick={dir:m.dir,tier:"play",conf:Math.max(pick?pick.conf:0,Math.min(65,m.conf)),rule:pick?pick.rule:"cfb-model58"}; why.push(`The college totals model is ${cfbPct(m.conf)} on the ${m.dir}, its strongest tier (58%+ raw): 60 / 68 / 58% across 2023–25 and 54% (21–18) in 2026.`); }
    else if(!pick&&m.conf>=58&&late){ pick={dir:m.dir,tier:"lean",conf:m.conf}; why.push(`The college totals model is ${cfbPct(m.conf)} on the ${m.dir}. From week ${LATE_WK} on (bowls included) a college model call is a lean, not a stake. Out of sample in 2026 its 58%+ calls went 15–21 from week 7 on (11–7 before), and across every 2026 college game the model did no better than a coin flip.`); }
    else if(!pick&&m.conf>=55&&late){ pick={dir:m.dir,tier:"lean",conf:m.conf}; why.push(`The college totals model is ${cfbPct(m.conf)} on the ${m.dir}, near a coin flip. Its 55–58% raw tier is a lean after week ${LATE_WK-1}: weeks 7+ it hit 56 / 58 / 47% in 2023–25 and 48% (24–26) in 2026, against 59 / 56 / 69 / 53% in weeks 1–6.`); }
    else if(!pick&&m.conf>=55){ pick={dir:m.dir,tier:"play",conf:m.conf,rule:"cfb-model55"}; why.push(`The college totals model is ${cfbPct(m.conf)} on the ${m.dir}. In weeks 1–6 this 55–58% raw tier hit 59 / 56 / 69% in 2023–25 and 53% (30–27) in 2026.`); }
    else if(!pick&&m.conf>=52&&f.lowlast&&m.dir==="OVER"){ pick={dir:"OVER",tier:"lean",conf:55}; why.push(`A team is coming off a ≤30-point game (college overs after that, with the model leaning over: 58 / 67 / 56% in 2023–25, 49% in 2026) and the model tilts over (${cfbPct(m.conf)}).`); }
    if(pick&&pick.dir==="OVER"&&f.lowlast&&pick.tier==="play") why.push("One of these teams just played a ≤30-point game — totals over-correct after those (58 / 67 / 56% in 2023–25, but only 49% in 2026).");
    if(pick&&f.rankclash&&pick.dir==="UNDER") why.push("Ranked vs ranked — these have leaned under the last three seasons.");
    if(post&&!pick&&g.indoor){ pick={dir:"OVER",tier:"lean",conf:56}; why.push("Dome bowl: indoor bowls went OVER 21–14 (60%) in 2023–25 and 3–0 so far this postseason. That's under the 40-game bar for a stake, so it's a lean."); }
    else if(post&&!pick&&!g.indoor&&g.weather&&g.weather.gust>=20){ pick={dir:"UNDER",tier:"lean",conf:55}; why.push(`Wind: ${g.weather.gust} mph gusts at an outdoor bowl. Outdoor bowls with 20+ mph gusts went UNDER 17–14 (55%) in 2023–25, a lean at best.`); }
  } else {
    if(f.bothunder&&m.dir==="OVER"&&m.conf>=55){ pick={dir:"OVER",tier:"play",conf:Math.min(62,Math.max(58,m.conf)),rule:"nfl-bothunder"}; why.push(`Both teams' last game went under the total — NFL totals over-correct after that (over hit 55 / 59 / 63% the last three seasons) — and the model agrees at ${m.conf}%.`); }
    else if((f.windy||f.wet)&&!g.indoor&&!(m.conf>=58&&m.dir==="OVER")){ pick={dir:"UNDER",tier:m.conf>=58&&m.dir==="UNDER"?"play":"lean",conf:m.conf>=58&&m.dir==="UNDER"?Math.min(62,m.conf+1):57,half:true,rule:"nfl-weather"}; why.push(`Weather: ${g.weather.gust} mph gusts, ${g.weather.precip}% rain. NFL weather unders are 7–1 this season, but historically swingy (71 / 43 / 61% by year) and the market has usually moved the total already.`); }
    else if(f.bothunder&&!(m.dir==="UNDER"&&m.conf>=55)&&!f.windy){ pick={dir:"OVER",tier:"lean",conf:57}; why.push(`Both teams' last game went under the total. NFL totals over-correct after that: over hit 55 / 59 / 63% the last three seasons. The old board called this strong (58%); it's a lean here because the model doesn't back it (${m.conf}% ${m.dir}) and it's only 2–3 when re-checked on 2026 games.`); }
    else if(m.conf>=58){ pick={dir:m.dir,tier:"play",conf:Math.min(60,m.conf),half:true,rule:"nfl-model58"}; why.push(`The NFL totals model is ${m.conf}% on the ${m.dir}. At 58%+ it's 9–3 this season and was a small winner in each of the last three (55 / 57 / 52%) — $5 until it has a bigger sample.`); }
    /* Backup QB (lean only, since 2027-01-02): the team's usual starter is listed Out/Doubtful/IR/Suspended. Never overrides
       a kept rule; it is the call only when nothing else fired. See api/_qb.js for the tested definition. */
    const bq=f.backupqb?(g.backupQB||[]):[];
    if(bq.length){ const who=bq.map(x=>`${x.team}'s usual starter ${x.n} is listed ${String(x.status).toLowerCase()}`).join(", and ");
      const stat="NFL games with a backup QB starting went OVER 93–74 (56%) in held-out 2025–26 games (the direction was picked on 2023–24 only). A lean, not staked, until it holds up going forward";
      if(!pick){ pick={dir:"OVER",tier:"lean",conf:55}; why.push(`<b>Backup QB:</b> ${who}. ${stat}.`); }
      else why.push(`Backup QB: ${who}. On its own that leans OVER (${stat.charAt(0).toLowerCase()+stat.slice(1)}).`); }
  }
  if(g.lg==="nfl"&&pick&&pick.tier==="play"){
    if(wk18){ pick={dir:pick.dir,tier:"lean",conf:pick.conf}; why.push("<b>Week 18: not staked.</b> Teams that have clinched or are out rest starters, often decided the week of the game, and the model can't see who plays. These spots went 12–7 in 2023–25, but that's the model's own fitting years (in-sample), so it's no reason to take the rest risk."); }
    else if(post&&m.conf<PLAYOFF_MIN){ pick={dir:pick.dir,tier:"lean",conf:pick.conf}; why.push(`<b>Playoffs: stricter totals.</b> A staked playoff total needs the model at ${PLAYOFF_MIN}%+ (it's ${m.conf}%). Playoff samples are tiny (13 games a year), and the model calls the OVER in most of them. It went 18–16 on those OVERs in 2023–25, its own fitting years.`); }
  }
  if(pick&&pick.dir==="OVER"&&f.windy){ why.push(`Skipped: ${g.weather.gust} mph gusts argue against an over.`); pick=null; }
  let side=null;
  if(g.lg==="nfl"&&g.spread!=null){ const a=Math.abs(g.spread), dog=g.spread>0?g.home:g.away, favT=g.spread<0?g.home:g.away;
    const o=g.openSpread!=null?Math.abs(g.openSpread):null, crossed=o!=null&&a>o&&[3,7].some(k=>o<k&&a>=k);
    if(crossed){ side={team:dog,line:+a,tier:"lean",conf:56}; why.push(`<b>Side lean:</b> the line moved through ${o<3&&a>=3?"3":"7"} toward the favorite (${o} → ${a}). Dogs getting a key number this way: 58% the last two seasons, 5–1 this season.`); }
    else if(!post&&a>=7&&a<=9.5){ side={team:dog,line:+a,tier:"lean",conf:56}; why.push(`<b>Side lean:</b> NFL dogs of +7 to +9.5 covered 57% the last three seasons and are 5–2 this season.`); }
    else if(!post&&a>=0.5&&a<=2.5){ side={team:favT,line:-a,tier:"lean",conf:55}; why.push(`<b>Side lean:</b> small NFL favorites (0.5–2.5) covered 55% the last three seasons and are 5–1 this season.`); } }
  if(post&&!side&&g.spread!=null&&g.spread!==0&&g.lg==="nfl"){ const dog=g.spread>0?g.home:g.away; side={team:dog,line:Math.abs(g.spread),tier:"lean",conf:55}; why.push(`<b>Side lean:</b> playoff underdogs covered 23–16 (59%) in 2023–25, but 2025 was 6–7. Under the bar for a stake.`); }
  if(post&&!side&&g.lg==="cfb"&&g.openSpread!=null&&g.spread!=null&&Math.abs(g.spread-g.openSpread)>=2.5){ const mv=g.spread-g.openSpread, toward=mv<0?g.home:g.away, away=toward===g.home?g.away:g.home, ln=away===g.home?g.spread:-g.spread;
    side={team:away,line:ln,tier:"lean",conf:54}; why.push(`<b>Side lean:</b> the spread moved ${Math.abs(mv)} points toward ${toward} since it opened (${g.openSpread>0?"+":""}${g.openSpread} → ${g.spread>0?"+":""}${g.spread} for ${g.home}). That's usually opt-out or transfer news. In 2023–25 bowls, betting against moves this size went 37–31 (54%), following them went 31–37. A lean: the books mostly price the news right.`); }
  if(f.unrfavfcs&&!post){ side={team:g.fav,line:-Math.abs(g.spread),tier:"play",conf:60,rule:"fcs-fav"}; why.push(`<b>Side:</b> ${g.fav} is unranked and laying ${Math.abs(g.spread)} to an FCS school. Unranked favorites keep their foot down in these games — the favorite covered 43 / 58 / 59% in 2023–25 (it failed 2023) and 60% (53–36) in 2026.`); }
  if(!pick&&!side) return {tier:"none",notes,why:why.length?why:["Nothing measured says this line is off — the book's number looks fair."]};
  if(!pick) return {tier:side.tier==="play"?"play":"none",conf:side.conf,dir:null,side,why,notes};
  return {...pick,side,why,notes};
}
/* Postseason context shown on the game, never staked: what each bowl / playoff factor did in 2023–25 (reports/postseason/RESULTS.md). */
function postNotes(g){
  if(!g.post&&!(g.lg==="nfl"&&g.wk===18)) return [];
  const n=[], r=g.rest||{};
  if(g.lg==="nfl"&&!g.post) return ["Week 18: some teams rest starters. Nothing is staked this week."];
  if(g.lg==="cfb"){
    if(r.home!=null&&r.away!=null) n.push(`Layoff: ${g.away} ${r.away} days, ${g.home} ${r.home} days off. Long layoffs didn't move totals: bowls where both teams had 25+ days off went UNDER 32–35 (48%) in 2023–25. A 7+ day rest edge covered 14–17.`);
    n.push("Opt-outs and transfers aren't in our data. They show up as line moves, and the closing line already prices them: following a 2.5+ point move went 31–37 ATS in 2023–25 bowls.");
    if(g.neutral) n.push("Neutral site: bowl favorites covered 59–63 (48%) in 2023–25. No edge either way.");
    if(g.indoor) n.push("Dome: no weather. Indoor bowls went OVER 21–14 in 2023–25.");
    else n.push("Outdoors: bowls with 20+ mph gusts went UNDER 17–14 and cold (≤40°F) bowls 9–5 in 2023–25. Both samples are too small to stake.");
  } else {
    n.push("Playoffs: every playoff game OVER went 19–18 in 2023–25. The market prices these games tightly.");
    if(g.indoor) n.push("Dome: no weather. Dome playoff games went OVER 6–2, too few to mean much.");
    else n.push("Outdoors: playoff weather unders (20+ mph gusts or rain) went 8–7 and cold (≤32°F) unders 8–8 in 2023–25. In the playoffs weather is a lean unless the model is also 60%+ on the UNDER.");
  }
  return n;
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
/* What each staked rule has actually hit, for the "our probability" on Tonight and the parlay maker.
   Graded plays 2023–26 under today's rules (closing line). 2023–25 is in-sample for the totals model, so every rate
   is shrunk hard toward a coin flip: p = (wins + 50) / (graded + 100). fwd = since the rules were set (Sep 28 2026).
   Refreshed 2026-12-28 from reports/season-2026 replays. A lean has no rate here: it is never priced as an edge. */
const RULE_RATE={
  "dogimp10":{w:175,l:127,fw:8,fl:4},"cfb-model55":{w:136,l:94,fw:6,fl:11},"cfb-model58":{w:67,l:41,fw:3,fl:3},"fcs-fav":{w:162,l:135,fw:1,fl:6},
  "nfl-bothunder":{w:108,l:70,fw:15,fl:10},"nfl-model58":{w:54,l:37,fw:4,fl:2},"nfl-weather":{w:0,l:0,fw:0,fl:0}};
function ruleP(rule){ const r=RULE_RATE[rule]; if(!r) return null; return (r.w+50)/(r.w+r.l+100); }
if(typeof module!=="undefined") module.exports={LATE_WK,PLAYOFF_MIN,CFB_K,calConf,RULES,RULE_RATE,ruleP,verdict,postNotes,result,sideResult,playsOf};
