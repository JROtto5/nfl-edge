/* Edge app: two views on one card.
   Plays   = every play coming up (spread, total, moneyline, TD scorer, player props), grouped "Today · next 24 h" /
             "This week" / "Later". Built from /api/markets (DraftKings + FanDuel, next ~30 h), /api/upcoming (DraftKings
             lines + the model + verdict.js, the week) and /api/td (anytime-TD model at FanDuel prices).
   Results = graded plays, newest first (/api/applog game plays + /api/td graded TD plays), the forward-record banner,
             the season chart and the breakdowns.
   One card component (cardHtml) draws every play in both views. Words: TERMS (words.js) + WORDS below.
   Honesty rules kept from the views this replaces:
   - "chance" is a measured number only where one exists: a staked rule's graded hit rate (RULE_RATE, shrunk toward
     50%), or the TD model in the range it was tested (25%+). Everywhere else it is the books' own no-vig number;
   - two books only (DraftKings via ESPN, FanDuel), never "best odds in the market";
   - live games are shown, not rated; leans are shown, not staked; nothing here places a bet. */
const $=id=>document.getElementById(id);
const getJSON=u=>fetch(u,{cache:"no-store"}).then(r=>{ if(!r.ok) throw new Error(u+" HTTP "+r.status); return r.json(); });
const TT=TERMS.tier, TN=TERMS.num, MKT=TERMS.mkt;
const VIEWS=Object.fromEntries(TERMS.tabs.concat(TERMS.more).map(t=>[t.id,t]));

const WORDS={
  loading:"loading…", offlineShort:"offline · retrying", offline:"Can't reach the server. Retrying shortly",
  honest:TERMS.honest,
  honestFwd:(rec,pl)=>`${TERMS.honest.replace(/\.$/,"")}: since its rules were set on Sep 27, the plays are <b>${rec}</b> (${pl}).`,
  search:"Search team, player, market or tier",
  chipsMkt:[["all","All markets"],["spread",MKT.spread],["total",MKT.total],["ml",MKT.ml],["td","TD"],["prop","Props"]],
  chipsTier:[["picks","Plays & leans"],["plays","Plays"],["lean","Leans"],["watch","Watch"],["all","Every price"]],
  chipsRes:[["all","All results"],["win","Won"],["loss","Lost"]],
  nPlays:n=>`${n} play${n===1?"":"s"}`, nLeans:n=>`${n} lean${n===1?"":"s"}`, nMatch:n=>`${n} match${n===1?"":"es"}`,
  todayNone:"No plays in the next 24 hours. Nothing clears a measured rule; leans and paper plays still show here, and “Every price” lists every market we price.",
  noMatch:q=>q?`Nothing matches “${q}”`:"Nothing matches these filters",
  noMatchWhy:"Search covers teams, players, markets and tiers.", clear:"Clear search and filters",
  noData:"Can't load the plays", showMore:n=>`Show ${n} more`,
  legendT:`How to read ${TN.chance} · ${TN.fair} · ${TN.edge} ▾`,
  legend:`<b>Chance</b> is our number. It is measured only for plays (the rule's graded hit rate, pulled toward 50%) and TD picks (the TD model, tested from 25% up). Everywhere else it is the books' own no-vig number, so the edge there is only the gap between two books. <b>Fair</b> = the price that breaks even at our chance. <b>Edge</b> = expected profit per $1 at the best price shown. <b>${TT.staked}</b> = ${TERMS.tierWhy.staked}. <b>${TT.paper}</b> = ${TERMS.tierWhy.paper} (college TD picks since Dec 28: they hit 24% when we showed 35%). <b>${TT.lean}</b> = ${TERMS.tierWhy.lean}. <b>${TT.watch}</b> = ${TERMS.tierWhy.watch}.`,
  foot:"Prices: DraftKings (via ESPN) and FanDuel. Only these two books, so “best” means the better of the two, not the best in the market. FanDuel and moneylines are loaded for games in the next ~30 hours. Picks only. Nothing here is a bet placed.",
  oneBook:"1 book", untested:"untested", tdLeg:"anytime TD", liveNote:"in progress · prices are live",
  whyRule:r=>`${RULES[r]||r}: ${RULE_RATE[r]?`${RULE_RATE[r].w}–${RULE_RATE[r].l} graded 2023–26 (${RULE_RATE[r].fw}–${RULE_RATE[r].fl} since Sep 27). Chance is that rate pulled toward 50%, because 2023–25 is in-sample for the model.`:"no graded record yet."}`,
  whyLean:t=>`Lean, not staked. ${String(t||"").replace(/<[^>]+>/g,"")}`,
  whyWatch:"Watch: the TD model is more than 12 points above FanDuel's price. Gaps that big have lost money (the book usually knows something), so it isn't a play.",
  whyNone:n=>`No edge we can measure. Best price shown is ${n>1?"the better of two books":"one book only"}.`,
  whyNoModel:"No model for this prop. Chance is FanDuel's own no-vig number.",
  postseason:"Postseason", playoffs:"Playoffs",
  phaseBowls:(n,c)=>`${n} bowl${n>1?"s":""} to play${c?` · ${c} CFP`:""}: college model calls are leans, nothing new staked`,
  phaseNflPost:r=>`NFL ${r}: staked totals need the model at 60%+`, phase18:"NFL week 18: nothing staked (rest risk)",
  updatedAt:d=>"updated "+d.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}),
  /* depth */
  dWhy:"Why", dLines:"Line history (open → now)", noMove:"no move", lineNote:"Open and current only so far. Every price change is logged from Dec 28, so history fills in from here.",
  logged:n=>`Prices we logged (${n} changes, newest first)`, loggedNote:h=>`Total · ${h} spread · ${h} moneyline at each change.`,
  dModel:"Model vs market", modelSays:"Totals model", marketSays:"Market (DK, no-vig)", verdictIs:"Our call", fwd:"since Sep 27",
  modelNote:lg=>lg==="nfl"?"NFL totals model: 58%+ tier 22–12 on 2026 games it never saw; below 58% it was a coin flip.":"College totals model: near a coin flip. Its raw number runs about 2.5× too sure (on held-out games a raw 60% hit about 54%), so the % shown is calibrated. Context only.",
  dWeather:"Weather", dome:v=>`Indoors${v?` (${v})`:""}: no weather.`, wx:w=>`${w.temp??"—"}°F${w.gust!=null?` · gusts ${w.gust} mph`:""}${w.precip!=null?` · ${w.precip}% rain`:""}${w.text?` · ${w.text}`:""}`,
  dInj:"Injuries (Out · Doubtful · Questionable)", noInj:"None listed.", dContext:"Context · info, not staked", dNumbers:"The numbers",
  /* results */
  rsTitle:"Graded plays · newest first", rsNone:"No graded plays match.",
  histTitle:"Game plays · 2026", replayTitle:"Replay · whole season", fwdTitle:"Since Sep 27 · the fair test",
  byRule:"By rule · replay, whole season", byLeague:"By league · since Sep 27", college:"College", planTitle:"Your plan · model 60%+ (raw) vs every play · since Sep 27", tdTitle:"TD picks · graded at the FanDuel price we logged",
  tdPaperNote:"College TD picks are paper ($0) since Dec 28: on 348 graded college picks the chance we showed averaged 35% and they hit 24%. NFL TD picks are still staked at $5.",
  legendLine:"Running $ (replay of today's rules, game plays)", legendTuned:"Games the rules were chosen on: not a fair test",
  histFoot:"Replay: every 2026 game run through today's rules, using only what was known before kickoff, graded at the closing line and price. Stakes $10, $5 on NFL model plays. Before Sep 27 the rules were tuned on these same games, so judge the board by the forward number. TD picks are graded at the FanDuel price we logged; a player who doesn't play is void.",
  tdHowT:"How the TD model works", tdBtT:"TD back-test · every 2026 game, only info known before kickoff",
  noGraded:"No graded plays yet.",
  pmTitle:TERMS.parlayMaker+" <small class=\"dim\" style=\"font-weight:600;font-size:var(--fs-2)\">plays only · higher variance</small>",
  pmLead:"<b>Higher variance.</b> A parlay doesn't create an edge. It multiplies whatever edge the legs have, and that includes none. Only plays (staked legs), only prices we actually have, 2–4 legs, one book per ticket.",
  pmBack:"Back-test (reports/parlay): staked plays at their real posted prices, all 2–4-leg combinations on the same day, different games. Since the rules were set (Sep 28, 26 betting days) singles returned +4.5%, but the 90% range is −14% to +21%, so there's no proven edge. 2-leg tickets: median +17%, range −33% to +84%. 3-leg: −41% to +313%. 4-leg: −55% to +736%. Those ranges are the variance, not a promise. Same-day legs from different games were close to independent: pairs hit together 34.2% of the time vs 34.4% expected.",
  pm:{ ours:TN.chance, tdLeg:"NFL TD play", full:"4 legs max", clashSame:"same game: only a TD + its game's total can share a ticket",
    noLegs:"No staked legs right now", noLegsWhy:"The maker only uses plays a measured rule stakes. Paper plays and leans are left out.",
    pick:n=>n?"Add at least one more leg.":"Tap 2–4 legs.", pays:d=>`$10 pays $${(10*d).toFixed(2)}`, bookChance:p=>`book says ${(p*100).toFixed(1)}%`,
    ev:x=>`${x>=0?"+":"−"}${Math.abs(x*100).toFixed(1)}% expected`, missing:L=>`no price we have for: ${L.map(x=>String(x).replace(/[<>&]/g,"")).join(", ")} (FanDuel is loaded for games in the next 30 hours)`,
    ourChance:"Our chance all legs hit", fairOdds:"Fair price at our chance", loseRate:"You lose this ticket about", inTen:"times in 10",
    sgp:f=>`<b>Same-game parlay.</b> A TD and its game's total move together. On 255 graded NFL TD plays the scorer hit 32.4% when the game went OVER and 23.0% UNDER, and our chance above includes that. The book knows this too: its same-game parlay price will be shorter than the product shown here, which you'd only get on a regular parlay, and books don't allow same-game legs there. Only bet it if the book's SGP price is longer than ${f} (our fair price).`,
    variance:"Every leg has to win. Small stakes only. Nothing here is a bet placed.",
    rates:L=>`“Chance” per leg comes from: ${L.join(" · ")}. Each rate is pulled toward 50%, because 2023–25 is in-sample for the model. If the legs are weaker than that, the expected number above is too high.`,
    tdRate:"NFL TD plays: the TD model's chance (since 11-14 it ran slightly low: shown 29.7%, hit 34.8%)",
    sameRule:"<b>Same rule, same week.</b> These legs share one rule, so they win and lose more as a block. Pairs from the same rule in the same NFL week hit together 42.2% vs 40.3% if independent (256 pairs), and whole weeks swing: 7–0 one week, 1–4 another. Our chance above doesn't add that link, which leaves it about right on average but hides how lumpy the results are." }
};
const RULE_DATES=[{d:"2026-09-27",l:"rules set"},{d:"2026-11-14",l:"late-season gate"}];
const FWD_FROM=new Date("2026-09-28T00:00:00Z");
document.querySelectorAll("[data-w]").forEach(el=>{ const w=WORDS[el.dataset.w]; if(typeof w==="string") el.innerHTML=w; });

/* ---------- small helpers ---------- */
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const money=x=>(x<0?"−":"+")+"$"+Math.abs(x).toFixed(0);
const dec=a=>a>0?1+a/100:1+100/Math.abs(a), imp=a=>1/dec(a);
const amer=a=>a==null?"—":a>0?"+"+Math.round(a):String(Math.round(a));
const fairAm=p=>p<=0||p>=1?null:p>=.5?-Math.round(100*p/(1-p)):Math.round(100*(1-p)/p);
const pct=p=>p==null?"—":(Math.round(p*1000)/10).toFixed(1)+"%";
const sgn=x=>(x>0?"+":"")+x;
const noVig=(a,b)=>{ if(a==null||b==null) return null; const x=imp(a), y=imp(b); return x/(x+y); };
const tm=d=>new Date(d).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});
const etDay=t=>new Date(new Date(t).getTime()-5*36e5).toISOString().slice(0,10);
const whenTxt=d=>{ const t=new Date(d), n=new Date(); const same=t.toDateString()===n.toDateString(); const tmr=new Date(n); tmr.setDate(n.getDate()+1);
  return `${same?"Today":t.toDateString()===tmr.toDateString()?"Tomorrow":t.toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"})} ${tm(d)}`; };
const evtShort=n=>{ if(!n) return ""; const m=/College Football Playoff (First Round|Quarterfinal|Semifinal|National Championship)[^]*?(?: at the (?:[A-Z][\w'&.-]* )*?([A-Z][\w'.-]* Bowl))?/.exec(n);
  if(m) return `CFP ${m[1].toLowerCase()}${m[2]?" · "+m[2]:""}`; const b=/([A-Z][\w'.ʻ-]*(?: [A-Z][\w'.ʻ-]*)? Bowl)/.exec(n); if(/Wild Card|Divisional|Championship|Super Bowl/.test(n)) return n.replace(/ Playoffs$/,""); return b?b[1]:n; };
const modelTxt=(lg,m)=>m?`${calConf(lg,m.conf)}% ${m.dir}${lg==="cfb"?` <span class="dim">(raw ${m.conf}%)</span>`:""}`:"—";
const ruleOf=r=>r.rule||(r.kind==="side"?"fcs-fav":r.lg==="nfl"?"nfl-model58":"cfb-model55");

let UP=null, MK=null, TDD=null, LOG=null, VIEW="plays";
const F={q:"",mkt:"all",tier:"picks",res:"all"}, SHOWN={};
const ITEMS=new Map(), OPENK=new Set();   // key → item, for opening a card's depth

/* ---------- building the plays ---------- */
function mkRow(o){
  const q=o.quotes.filter(x=>x.price!=null); if(!q.length) return null;
  const best=q.reduce((a,b)=>dec(b.price)>dec(a.price)?b:a);
  const fairs=q.map(x=>noVig(x.price,x.other)).filter(x=>x!=null);
  const mf=fairs.length?fairs.reduce((a,b)=>a+b,0)/fairs.length:null;
  const p=o.p!=null?o.p:mf;
  const ev=p!=null?p*dec(best.price)-1:null;
  return {...o,quotes:q,best,mf,p,ev,fair:p!=null?fairAm(p):null,books:q.length};
}
const gameOf=id=>((UP&&UP.games)||[]).find(x=>x.id===id)||null;
const tdGameOf=id=>((TDD&&TDD.games)||[]).find(x=>x.id===id)||null;
function baseOf(id,src){ const g=gameOf(id)||{}, t=tdGameOf(id)||{}, s=src||{};
  const away=s.away||g.away||t.away, home=s.home||g.home||t.home;
  return {gid:id,lg:s.lg||g.lg||t.lg,date:s.date||g.date||t.date,state:s.state||g.state||"pre",away,home,matchup:`${away} @ ${home}`,
    awayLogo:g.awayLogo||t.awayLogo||"",homeLogo:g.homeLogo||t.homeLogo||"",awayName:g.awayName||t.awayName||away,homeName:g.homeName||t.homeName||home,note:g.note||""}; }
/* one game's rows. m = the /api/markets game when we have one (DK + FD, ML, props); otherwise DraftKings lines from /api/upcoming */
function gameRows(id,m){
  const g=gameOf(id), v=g&&!g.noLine?verdict(g):null, plays=g&&!g.noLine?playsOf(g):[];
  const base=baseOf(id,m), rows=[], dk=(m&&m.dk)||{}, fd=(m&&m.fd)||{};
  const staked=dir=>plays.find(x=>x.v.dir===dir&&x.lab.startsWith(dir));
  /* totals */
  const tq=side=>{ const L=[], O=side==="OVER";
    if(m){ if(dk.total&&dk.total.line!=null) L.push({book:"DK",line:dk.total.line,price:O?dk.total.over:dk.total.under,other:O?dk.total.under:dk.total.over});
      if(fd.total&&fd.total.line!=null) L.push({book:"FD",line:fd.total.line,price:O?fd.total.over:fd.total.under,other:O?fd.total.under:fd.total.over}); }
    else if(g&&g.total!=null) L.push({book:"DK",line:g.total,price:O?g.overOdds:g.underOdds,other:O?g.underOdds:g.overOdds});
    return L; };
  ["OVER","UNDER"].forEach(side=>{ const L=tq(side); [...new Set(L.map(x=>x.line))].forEach(line=>{ const s=staked(side), main=g&&g.total===line;
    const tier=s&&main?"staked":v&&v.tier==="lean"&&v.dir===side&&main?"lean":"none", rule=tier==="staked"?s.rule:null;
    rows.push(mkRow({...base,mkt:"total",sel:`${side} ${line}`,quotes:L.filter(x=>x.line===line),tier,rule,p:rule?ruleP(rule):null,stake:tier==="staked"?s.amt:0,
      why:tier==="staked"?WORDS.whyRule(rule):tier==="lean"?WORDS.whyLean(v.why[0]):null})); }); });
  /* spreads (home line h; away line −h) */
  const sq=team=>{ const L=[], H=team===base.home;
    if(m){ if(dk.spread&&dk.spread.home!=null) L.push({book:"DK",line:H?dk.spread.home:-dk.spread.home,price:H?dk.spread.homeOdds:dk.spread.awayOdds,other:H?dk.spread.awayOdds:dk.spread.homeOdds});
      if(fd.spread&&fd.spread.home!=null) L.push({book:"FD",line:H?fd.spread.home:-fd.spread.home,price:H?fd.spread.homeOdds:fd.spread.awayOdds,other:H?fd.spread.awayOdds:fd.spread.homeOdds}); }
    else if(g&&g.spread!=null) L.push({book:"DK",line:H?g.spread:-g.spread,price:H?g.homeSpreadOdds:g.awaySpreadOdds,other:H?g.awaySpreadOdds:g.homeSpreadOdds});
    return L; };
  [base.away,base.home].forEach(team=>{ const L=sq(team); [...new Set(L.map(x=>x.line))].forEach(line=>{
    const sp=plays.find(x=>v&&v.side&&x.lab.startsWith(v.side.team)&&v.side.team===team), main=g&&(team===g.home?g.spread:-g.spread)===line;
    const tier=sp&&main?"staked":v&&v.side&&v.side.team===team&&v.side.tier==="lean"&&main?"lean":"none", rule=tier==="staked"?sp.rule:null;
    rows.push(mkRow({...base,mkt:"spread",sel:`${team} ${line>0?"+":""}${line}`,quotes:L.filter(x=>x.line===line),tier,rule,p:rule?ruleP(rule):null,stake:tier==="staked"?sp.amt:0,
      why:tier==="staked"?WORDS.whyRule(rule):tier==="lean"?WORDS.whyLean((v.why.find(x=>/Side/.test(x))||"")):null})); }); });
  /* moneyline: no model, ever (markets window only) */
  if(m) [base.away,base.home].forEach(team=>{ const H=team===base.home, L=[];
    if(dk.ml&&dk.ml.home!=null) L.push({book:"DK",line:null,price:H?dk.ml.home:dk.ml.away,other:H?dk.ml.away:dk.ml.home});
    if(fd.ml&&fd.ml.home!=null) L.push({book:"FD",line:null,price:H?fd.ml.home:fd.ml.away,other:H?fd.ml.away:fd.ml.home});
    rows.push(mkRow({...base,mkt:"ml",sel:`${team} to win`,quotes:L,tier:"none",noModel:true})); });
  /* anytime TD (FanDuel) */
  const tg=tdGameOf(id);
  if(tg&&TDD) tg.teams.forEach(t=>t.players.forEach(pl=>{ if(pl.price==null) return;
    const tested=pl.model>=TDD.rule.minP*100, paper=!TDD.rule.staked[base.lg];
    const tier=pl.play?(paper?"paper":"staked"):pl.watch?"watch":"none";
    rows.push(mkRow({...base,mkt:"td",sel:`${pl.n} ${WORDS.tdLeg}`,player:pl.n,team:t.team,quotes:[{book:"FD",line:null,price:pl.price,other:null}],tier,
      p:tested?pl.p/100:null,untested:!tested,stake:tier==="staked"?TDD.rule.stake:0,why:tier==="staked"||tier==="paper"?(pl.why||[]).join(" "):tier==="watch"?WORDS.whyWatch:null})); }));
  /* other player props (FanDuel over/unders): price only */
  ((m&&m.props)||[]).forEach(pr=>["Over","Under"].forEach(side=>{
    rows.push(mkRow({...base,mkt:"prop",sel:`${pr.player} ${side.toLowerCase()} ${pr.line} ${pr.stat.toLowerCase()}`,player:pr.player,quotes:[{book:"FD",line:pr.line,price:side==="Over"?pr.over:pr.under,other:side==="Over"?pr.under:pr.over}],tier:"none",noModel:true})); }));
  const out=rows.filter(Boolean);
  if(base.state==="in") out.forEach(r=>{ r.live=true; r.p=null; r.ev=null; r.fair=null; });
  out.forEach(r=>{ r.key=`${r.gid}|${r.mkt}|${r.sel}`; if(!r.why) r.why=r.live?null:r.noModel?(r.mkt==="prop"?WORDS.whyNoModel:null):r.tier==="none"?WORDS.whyNone(r.books):null; });
  return out;
}
function upcomingItems(){
  const M=((MK&&MK.games)||[]).filter(m=>m.state!=="post"), have=new Set(M.map(m=>m.id)), out=[];
  M.forEach(m=>out.push(...gameRows(m.id,m)));
  ((UP&&UP.games)||[]).filter(g=>g.state!=="post"&&!have.has(g.id)).forEach(g=>{ have.add(g.id); out.push(...gameRows(g.id,null)); });
  ((TDD&&TDD.games)||[]).filter(t=>!have.has(t.id)&&new Date(t.date)>Date.now()-4*36e5).forEach(t=>{ have.add(t.id); out.push(...gameRows(t.id,null)); });
  return out;
}
const TIER_RANK={staked:0,paper:1,lean:2,watch:3,none:4};
const tierKey=r=>r.live?"live":r.noModel?"nomodel":r.tier;

/* ---------- the one card ---------- */
function cardHtml(r){
  ITEMS.set(r.key,r);
  const k=tierKey(r), coloured=(r.tier==="staked"||r.tier==="paper")&&!r.noModel&&!r.live;
  const tag=r.result?`<span class="res ${r.result}">${TERMS.result[r.result]||r.result}</span>${r.tier!=="staked"?`<span class="badge b-${k}">${TT[k]}</span>`:""}`
    :`<span class="badge b-${k}">${TT[k]}</span>${r.stake?`<span class="stake">$${r.stake}</span>`:""}`;
  const sub=[MKT[r.mkt],`${esc(r.matchup)}`,r.live?WORDS.liveNote:whenTxt(r.date),r.note?esc(evtShort(r.note)):"",r.lg==="nfl"?"NFL":""].filter(Boolean).join(" · ");
  const nums=r.result
    ?[`<span><i>${TN.price}</i>${r.best?`${r.best.book} ${amer(r.best.price)}`:"—"}</span>`,
      `<span><i>${r.mkt==="td"?TN.chance:TN.model}</i>${r.mkt==="td"?pct(r.p):r.conf!=null?calConf(r.lg,r.conf)+"%":"—"}</span>`,
      `<span><i>stake</i>$${r.stake||0}</span>`,
      `<span class="${r.pl>0?"pos":r.pl<0?"neg":"dim"}"><i>result</i>${r.pl>0?"+$"+r.pl.toFixed(0):r.pl<0?"−$"+Math.abs(r.pl).toFixed(0):"$0"}</span>`]
    :[`<span><i>${TN.price}</i>${r.best.book} ${amer(r.best.price)} ${r.books>1?`<small>${r.quotes.filter(q=>q!==r.best).map(q=>`${q.book} ${amer(q.price)}`).join(" ")}</small>`:`<small>${WORDS.oneBook}</small>`}</span>`,
      `<span><i>${TN.chance}</i>${r.live||r.untested?"—":pct(r.p)}</span>`,
      `<span><i>${TN.fair}</i>${r.live||r.untested||r.fair==null?"—":amer(r.fair)}</span>`,
      `<span class="${coloured&&r.ev>0?"pos":coloured&&r.ev<0?"neg":"dim"}"><i>${TN.edge}</i>${r.live?"—":r.untested?WORDS.untested:r.ev==null?"—":(r.ev>=0?"+":"−")+Math.abs(r.ev*100).toFixed(1)+"%"}</span>`];
  return `<article class="pc t-${k}${r.result?" r-"+r.result:""}" data-k="${esc(r.key)}">
    <button class="pc-top" type="button" aria-expanded="false"><span class="logos"><img src="${esc(r.awayLogo)}" alt="" loading="lazy"><img src="${esc(r.homeLogo)}" alt="" loading="lazy"></span>
      <span class="pc-main"><span class="pc-sel">${esc(r.sel)}</span><span class="pc-sub">${sub}</span></span>
      <span class="pc-tag">${tag}</span></button>
    <div class="pc-nums">${nums.join("")}</div>
    <div class="an"><div class="pc-more"></div></div></article>`;
}
/* what opens under a card: the why, then the game's depth */
function depthHtml(r){
  const g=gameOf(r.gid), m=((MK&&MK.games)||[]).find(x=>x.id===r.gid), v=g&&!g.noLine?verdict(g):null;
  const parts=[];
  if(r.why) parts.push(`<p class="why-t">${esc(r.why).replace(/&lt;\/?b&gt;/g,"")}</p>`);
  if(r.note) parts.push(`<p class="dim" style="margin:var(--sp-2) 0 0">${esc(r.note)}</p>`);
  const blocks=[];
  if(m){ const dk=m.dk||{}, inj=m.injuries||[], w=m.weather;
    const mv=(a,b,f=x=>x)=>a!=null&&b!=null&&a!==b?`${f(a)} → ${f(b)}`:b!=null?`${f(b)} <span class="dim">(${WORDS.noMove})</span>`:"—";
    const S=((MK&&MK.history)||{})[m.id]||[], fh=a=>a?`${a[0]??"—"} · ${a[3]!=null?sgn(a[3]):"—"} · ${amer(a[6])}`:"—";
    blocks.push(`<div><h4>${WORDS.dLines}</h4><div class="kv"><div>${MKT.total} (DK)</div><div>${mv(dk.total&&dk.total.open,dk.total&&dk.total.line)}</div>
      <div>${MKT.spread} ${esc(m.home)} (DK)</div><div>${mv(dk.spread&&dk.spread.open,dk.spread&&dk.spread.home,sgn)}</div>
      <div>${MKT.ml} ${esc(m.home)} (DK)</div><div>${mv(dk.ml&&dk.ml.openHome,dk.ml&&dk.ml.home,amer)}</div></div>
      ${S.length<2?`<p class="dim tn-note">${WORDS.lineNote}</p>`:`<h4>${WORDS.logged(S.length)}</h4><div class="kv">${S.slice(-6).reverse().map(x=>`<div>${new Date(x.t).toLocaleTimeString([], {weekday:"short",hour:"numeric",minute:"2-digit"})}</div><div>DK ${fh(x.dk)}<br>FD ${fh(x.fd)}</div>`).join("")}</div><p class="dim tn-note">${WORDS.loggedNote(esc(m.home))}</p>`}</div>`);
    const mfair=dk.total?noVig(dk.total.over,dk.total.under):null, rr=v&&v.rule?RULE_RATE[v.rule]:null;
    blocks.push(`<div><h4>${WORDS.dModel}</h4><div class="kv"><div>${WORDS.modelSays}</div><div>${modelTxt(m.lg,g&&g.model)}</div>
      <div>${WORDS.marketSays}</div><div>${mfair!=null?`${pct(mfair)} OVER`:"—"}</div>
      <div>${WORDS.verdictIs}</div><div>${v?(v.tier==="play"?TT.staked:v.tier==="lean"?TT.lean:TT.none):"—"}</div>
      ${rr?`<div>${esc(RULES[v.rule]||v.rule)}</div><div>${rr.w}–${rr.l} · ${WORDS.fwd} ${rr.fw}–${rr.fl}</div>`:""}</div>${g&&g.model?`<p class="dim tn-note">${WORDS.modelNote(m.lg)}</p>`:""}</div>`);
    blocks.push(`<div><h4>${WORDS.dWeather}</h4><p>${m.indoor?WORDS.dome(esc(m.venue)):w?WORDS.wx(w):"—"}</p></div>`);
    blocks.push(`<div><h4>${WORDS.dInj}</h4>${inj.length?`<div class="kv">${inj.slice(0,14).map(x=>`<div>${x.pos==="QB"?"<b>":""}${esc(x.team)} ${esc(x.pos)} ${esc(x.n)}${x.pos==="QB"?"</b>":""}</div><div>${esc(x.status)}</div>`).join("")}</div>`:`<p class="dim">${WORDS.noInj}</p>`}</div>`);
  } else if(g&&!g.noLine){ const f=g.form||{home:{},away:{}}, w=g.weather, moved=g.openTotal!=null&&g.openTotal!==g.total;
    blocks.push(`<div><h4>${WORDS.dNumbers}</h4><div class="kv">
      <div>${MKT.total}</div><div>${g.total}${moved?` <span class="dim">(opened ${g.openTotal})</span>`:""}</div>
      <div>${MKT.spread}</div><div>${g.spread>0?esc(g.away):esc(g.home)} ${-Math.abs(g.spread)}</div>
      <div>${WORDS.modelSays}</div><div>${modelTxt(g.lg,g.model)}</div>
      <div>${esc(g.away)} pts for / against</div><div>${f.away.ppg??"—"} / ${f.away.pa??"—"}</div>
      <div>${esc(g.home)} pts for / against</div><div>${f.home.ppg??"—"} / ${f.home.pa??"—"}</div>
      <div>Last game vs its total</div><div>${esc(g.away)} ${f.away.lastOU==="O"?"over":f.away.lastOU==="U"?"under":"—"} · ${esc(g.home)} ${f.home.lastOU==="O"?"over":f.home.lastOU==="U"?"under":"—"}</div>
      <div>${WORDS.dWeather}</div><div>${g.indoor?"Dome":w?`${w.temp??"—"}° · ${w.gust??0} mph · ${w.precip??0}% rain`:"—"}</div></div><p class="dim tn-note">${WORDS.modelNote(g.lg)}</p></div>`);
  }
  if(v&&(v.notes||[]).length) blocks.push(`<div><h4>${WORDS.dContext}</h4>${v.notes.map(x=>`<p>${x}</p>`).join("")}</div>`);
  return parts.join("")+(blocks.length?`<div class="tn-depth">${blocks.join("")}</div>`:"");
}
function resultDepth(r){ return r.why?`<p class="why-t">${esc(r.why)}</p>`:""; }

/* ---------- filters ---------- */
const hay=r=>`${r.sel} ${r.matchup} ${r.awayName} ${r.homeName} ${r.player||""} ${r.team||""} ${MKT[r.mkt]} ${TT[tierKey(r)]} ${r.result?TERMS.result[r.result]:""} ${r.note||""} ${r.lg==="nfl"?"nfl":"college"}`.toLowerCase();
function passQ(r){ if(!F.q) return true; return F.q.toLowerCase().split(/\s+/).every(w=>hay(r).includes(w)); }
function passPlays(r){
  if(F.mkt!=="all"&&r.mkt!==F.mkt) return false;
  const t=tierKey(r);
  if(F.tier==="picks"&&!["staked","paper","lean","watch"].includes(t)) return false;
  if(F.tier==="plays"&&!["staked","paper"].includes(t)) return false;
  if((F.tier==="lean"||F.tier==="watch")&&t!==F.tier) return false;
  return passQ(r); }
function passRes(r){ if(F.mkt!=="all"&&r.mkt!==F.mkt) return false; if(F.res!=="all"&&r.result!==F.res) return false; return passQ(r); }
const filtering=()=>!!(F.q||F.mkt!=="all"||(VIEW==="plays"?F.tier!=="picks":F.res!=="all"));
function chips(){
  const row=(list,k,cur)=>list.map(([v,l])=>`<button type="button" data-k="${k}" data-v="${v}" class="${v===cur?"on":""}" aria-pressed="${v===cur}">${l}</button>`).join("");
  $("chipA").innerHTML=row(VIEW==="results"?WORDS.chipsMkt.filter(x=>x[0]!=="ml"&&x[0]!=="prop"):WORDS.chipsMkt,"mkt",F.mkt);
  $("chipB").innerHTML=VIEW==="results"?row(WORDS.chipsRes,"res",F.res):row(WORDS.chipsTier,"tier",F.tier);
}
const emptyMatch=()=>`<div class="empty"><b>${WORDS.noMatch(esc(F.q))}</b>${WORDS.noMatchWhy}<button type="button" class="clear-btn" data-clear="1">${WORDS.clear}</button></div>`;
const listHtml=(rows,id,cap)=>{ const n=SHOWN[id]||cap; return rows.slice(0,n).map(cardHtml).join("")+(rows.length>n?`<button type="button" class="more-row" data-more="${id}">${WORDS.showMore(Math.min(cap,rows.length-n))}</button>`:""); };

/* ---------- Plays ---------- */
function renderPlays(){
  if(!UP&&!MK&&!TDD) return;
  const all=upcomingItems(), now=Date.now();
  const shown=all.filter(passPlays).sort((a,b)=>TIER_RANK[a.tier]-TIER_RANK[b.tier]||(a.noModel?1:0)-(b.noModel?1:0)||(b.ev??-9)-(a.ev??-9)||new Date(a.date)-new Date(b.date));
  const grpOf=r=>r.state==="in"||new Date(r.date)-now<=24*36e5?"today":new Date(r.date)-now<=7*864e5?"week":"later";
  const G={today:[],week:[],later:[]}; shown.forEach(r=>G[grpOf(r)].push(r));
  const todayAll=all.filter(r=>grpOf(r)==="today"), nP=todayAll.filter(r=>r.tier==="staked"&&!r.live).length, nL=todayAll.filter(r=>r.tier==="lean"&&!r.live).length;
  /* postseason strip */
  const gs=(UP&&UP.games)||[], bowls=gs.filter(g=>g.lg==="cfb"&&g.post&&g.state!=="post"), cfp=bowls.filter(g=>/College Football Playoff/.test(g.note||"")), nfl=gs.filter(g=>g.lg==="nfl"&&g.state!=="post");
  const nflPost=nfl.filter(g=>g.post), nfl18=nfl.some(g=>!g.post&&g.wk===18);
  const ph=[bowls.length?WORDS.phaseBowls(bowls.length,cfp.length):"",nflPost.length?WORDS.phaseNflPost(evtShort(nflPost[0].note)||WORDS.playoffs):nfl18?WORDS.phase18:""].filter(Boolean);
  $("phase").innerHTML=ph.length?`<b>${WORDS.postseason}</b>${ph.map(x=>`<span>${x}</span>`).join("")}`:""; $("phase").hidden=!ph.length;
  const grp=(k,rows,extra)=>`<h2 class="grp">${TERMS.groups[k]} <small>${extra||WORDS.nPlays(rows.filter(r=>r.tier==="staked").length)}</small></h2><div class="plist">${rows.length?listHtml(rows,"p-"+k,k==="today"?40:24):`<div class="empty" style="padding:var(--sp-4)">${filtering()?WORDS.noMatch(esc(F.q)):WORDS.todayNone}</div>`}</div>`;
  const any=shown.length;
  $("plList").innerHTML=!any&&filtering()?emptyMatch()
    :grp("today",G.today,`${WORDS.nPlays(nP)} · ${WORDS.nLeans(nL)}`)+(G.week.length?grp("week",G.week):"")+(G.later.length?grp("later",G.later):"");
  $("qCount").textContent=filtering()?WORDS.nMatch(shown.length):""; $("qCount").hidden=!filtering();
  const t=[UP&&UP.generatedAt,MK&&MK.generatedAt].filter(Boolean).map(x=>new Date(x)).sort((a,b)=>b-a)[0];
  if(t){ $("upd").textContent=WORDS.updatedAt(t); $("pulse").classList.add("ok"); }
}
/* ---------- Results ---------- */
const isW=r=>r.result==="win", isL=r=>r.result==="loss";
const winAmt=r=>r.price!=null&&r.price>0?r.amt*r.price/100:r.amt*100/Math.abs(r.price||110);
const pl=rs=>rs.reduce((a,r)=>a+(isW(r)?winAmt(r):isL(r)?-r.amt:0),0), rt=rs=>`${rs.filter(isW).length}–${rs.filter(isL).length}`;
const hit=rs=>{ const n=rs.filter(r=>isW(r)||isL(r)).length; return n?Math.round(100*rs.filter(isW).length/n):0; };
function resultItems(){
  const out=[];
  ((LOG&&LOG.plays)||[]).filter(r=>r.result).forEach(r=>{ const rule=ruleOf(r);
    out.push({key:`R|${r.id}`,gid:String(r.id).split("|")[0],lg:r.lg,date:r.date,away:r.away,home:r.home,matchup:`${r.away} ${r.as}–${r.hs} ${r.home}`,awayLogo:r.awayLogo,homeLogo:r.homeLogo,awayName:r.away,homeName:r.home,
      mkt:r.kind==="side"?"spread":"total",sel:r.pick,tier:"staked",stake:r.amt,result:r.result,conf:r.conf,best:{book:"DK",price:r.price??-110},pl:isW(r)?winAmt(r):isL(r)?-r.amt:0,rule,why:`${RULES[rule]||rule}.`}); });
  ((TDD&&TDD.history)||[]).filter(r=>r.result).forEach(r=>{
    out.push({key:`T|${r.key}`,gid:r.gid,lg:r.lg,date:r.date,away:r.away,home:r.home,matchup:`${r.away} @ ${r.home}`,awayLogo:"",homeLogo:"",awayName:r.away,homeName:r.home,player:r.n,team:r.team,
      mkt:"td",sel:`${r.n} ${WORDS.tdLeg}`,tier:r.paper?"paper":"staked",stake:r.amt||0,result:r.result,p:r.p/100,best:{book:"FD",price:r.price},pl:r.won||0}); });
  const logo=new Map(); ((UP&&UP.games)||[]).concat((TDD&&TDD.games)||[]).forEach(g=>{ logo.set(g.away,g.awayLogo); logo.set(g.home,g.homeLogo); });
  ((LOG&&LOG.plays)||[]).forEach(r=>{ if(r.awayLogo) logo.set(r.away,r.awayLogo); if(r.homeLogo) logo.set(r.home,r.homeLogo); });
  out.forEach(r=>{ if(!r.awayLogo) r.awayLogo=logo.get(r.away)||""; if(!r.homeLogo) r.homeLogo=logo.get(r.home)||""; });
  return out.sort((a,b)=>new Date(b.date)-new Date(a.date));
}
function chartSvg(P){
  const day=t=>new Date(new Date(t).getTime()-5*36e5).toISOString().slice(0,10), byDay=new Map();
  P.forEach(r=>{ const k=day(r.date); byDay.set(k,(byDay.get(k)||0)+(isW(r)?winAmt(r):isL(r)?-r.amt:0)); });
  let s=0; const S=[...byDay.entries()].sort().map(([k,v])=>({t:new Date(k+"T17:00:00Z").getTime(),v:s+=v}));
  if(S.length<2) return "";
  const W=Math.max(300,Math.round(($("chart").clientWidth||600))),H=W<560?190:240,L=44,R=10,T=16,B=24;
  const t0=S[0].t, t1=S.at(-1).t, lo=Math.min(0,...S.map(p=>p.v)), hi=Math.max(10,...S.map(p=>p.v));
  const step=[25,50,100,200,250,500,1000].find(k=>(hi-lo)/k<=5)||1000;
  const x=t=>L+(W-L-R)*(t-t0)/Math.max(1,t1-t0), y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo||1));
  const ticks=[]; for(let v=Math.ceil(lo/step)*step; v<=hi; v+=step) ticks.push(v);
  const months=[]; const d=new Date(t0); d.setUTCDate(1); d.setUTCHours(12); for(d.setUTCMonth(d.getUTCMonth()+1); d.getTime()<=t1; d.setUTCMonth(d.getUTCMonth()+1)) months.push(d.getTime());
  const fx=x(Math.min(t1,Math.max(t0,FWD_FROM.getTime()))), last=S.at(-1);
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Running profit over the 2026 season">
    <rect class="tuned" x="${L}" y="${T}" width="${Math.max(0,fx-L)}" height="${H-T-B}"/>
    ${ticks.map(v=>`<line class="${v===0?"zero":"gl"}" x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L-6}" y="${y(v)+3.5}" text-anchor="end">${v<0?"−":""}$${Math.abs(v)}</text>`).join("")}
    ${months.map(m=>`<text class="ax" x="${x(m)}" y="${H-8}" text-anchor="middle">${new Date(m).toLocaleDateString([], {month:"short",timeZone:"UTC"})}</text>`).join("")}
    ${RULE_DATES.filter(r=>{ const t=new Date(r.d).getTime(); return t>t0&&t<t1; }).map(r=>{ const X=x(new Date(r.d).getTime()); return `<line class="mk" x1="${X}" x2="${X}" y1="${T}" y2="${H-B}"/><text class="mkl" x="${X+4}" y="${T+10}">${r.l}</text>`; }).join("")}
    <path class="ln" d="M${S.map(p=>`${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(" L")}"/><circle cx="${x(last.t)}" cy="${y(last.v)}" r="4" fill="var(--accent)"/></svg>`;
}
function renderSummary(){
  if(!LOG) return; const P=LOG.plays||[];
  const v=pl(P), tot=$("hTot"); tot.className="mid "+(v>=0?"pos":"neg"); tot.textContent=money(v);
  const risked=P.reduce((a,r)=>a+r.amt,0);
  $("hTots").textContent=`${rt(P)} · ${hit(P)}% hit · ${Math.round(100*v/Math.max(1,risked))}% return on $${risked.toLocaleString()} · includes the games the rules were tuned on, so not a fair test`;
  const F2=P.filter(r=>new Date(r.date)>=FWD_FROM), fv=pl(F2);
  $("hFwd").textContent=money(fv); $("hFwd").className="big "+(fv>=0?"pos":"neg");
  $("hFwds").textContent=`${rt(F2)} · ${hit(F2)}% hit · $${F2.reduce((a,r)=>a+r.amt,0).toLocaleString()} staked`;
  $("chart").innerHTML=chartSvg(P);
  $("legend").innerHTML=`<span><i style="background:var(--accent)"></i>${WORDS.legendLine}</span><span><i style="background:var(--surface2);border:1px solid var(--edge2)"></i>${WORDS.legendTuned}</span>`;
  const row=(l,rs,note)=>{ const x=pl(rs), n=rs.filter(r=>isW(r)||isL(r)).length; return `<div class="hrow"><div class="dot ${n?(x>=0?"w":"l"):"p"}">${n?(x>=0?"▲":"▼"):"·"}</div><div class="t">${l}<small>${n?`${rt(rs)} · ${hit(rs)}% hit`:"no graded plays yet"}${note?" · "+note:""}</small></div><div class="m ${x>=0?"pos":"neg"}">${money(x)}</div></div>`; };
  const groups={}; P.forEach(r=>{ (groups[ruleOf(r)]=groups[ruleOf(r)]||[]).push(r); });
  $("bysig").innerHTML=Object.entries(groups).sort((a,b)=>pl(b[1])-pl(a[1])).map(([k,rs])=>{ const f=rs.filter(r=>new Date(r.date)>=FWD_FROM); return row(RULES[k]||k,rs,f.length?`since Sep 27 ${rt(f)}`:""); }).join("");
  /* one number, one meaning: the big figure is the fair test (since Sep 27); the replay is labelled as such */
  const set=(id,lg)=>{ const rs=F2.filter(r=>r.lg===lg), all=P.filter(r=>r.lg===lg), x=pl(rs); $(id).textContent=money(x); $(id).className="v "+(x>=0?"pos":"neg");
    $(id+"s").textContent=`${rt(rs)} · ${hit(rs)}% hit · replay, whole season ${money(pl(all))} (${rt(all)})`; };
  set("hC","cfb"); set("hN","nfl");
  const since=F2, hiP=since.filter(r=>r.conf>=60), loP=since.filter(r=>r.conf<60);
  const nG=since.filter(r=>isW(r)||isL(r)).length, xh=pl(hiP), xa=pl(since);
  $("plan").innerHTML=row("Model 60%+ only (your plan)",hiP,`${hiP.length} plays`)+row("Under 60% (the extra plays)",loP,`${loP.length} plays`)+row("Every play",since,`${since.length} plays`)
    +`<div class="dim" style="font-size:var(--fs-2);margin-top:var(--sp-2)">${nG<30?`Verdict after 30 graded plays (${nG} so far). Small samples swing hard, so don't switch on a good or bad weekend.`:xh<0&&xa<0?"Neither is making money since Sep 27. Bet less, not more, until the offseason re-fit.":xa-xh>20&&pl(loP)>0?"The broader pool is earning more. The 55–59% plays are adding profit.":"Sticking to 60%+ is holding up. The extra plays aren't adding enough to be worth the risk."}</div>`;
}
function renderTDRecord(){
  if(!TDD) return; const T=TDD.totals||{};
  $("tdRec").innerHTML=["nfl","cfb"].map(lg=>{ const t=T[lg]; if(!t) return ""; return `<div><div class="hl">${lg==="nfl"?"NFL":WORDS.college} TD</div><div class="v ${t.won>=0?"pos":"neg"}">${money(t.won)}</div><div class="s">${t.w}–${t.l}${t.void?` · ${t.void} void`:""} · ${t.w+t.l?Math.round(100*t.w/(t.w+t.l)):0}% hit</div></div>`; }).join("");
  const lg="nfl", k=TDD.k, R=TDD.rule;
  $("tdHow").innerHTML=`<p><b>The idea:</b> a player scores when his team scores and he's the one with the ball. So the model multiplies two things the data tells us well.</p>
    <p><b>1 · How many TDs his team should score.</b> The betting line gives each team's expected points (from the total and the spread). Every 2026 game says how many offensive TDs a point is worth: ${k.nfl.toFixed(3)} in the NFL, ${k.cfb.toFixed(3)} in college. Scoring far above or below average moves that by less than a straight line would (the lines overrate blowouts: the backups score too), and the team's own recent TDs per point nudges it up or down.</p>
    <p><b>2 · How much of that is his.</b> His share of the team's carries and targets over the last 6 games (recent games count more). Actual TDs scored count a little, but touches count much more, because a few lucky TDs don't make a goal-line back.</p>
    <p><b>3 · Turn it into a chance.</b> Expected TDs → chance of at least one: 1 − e<sup>−x</sup>.</p>
    <p><b>4 · Don't trust the model over the book.</b> Measured this season, the model said about 36% on the picks it liked and they hit about 22%; FanDuel's prices implied about 21%. So the chance we show is FanDuel's price pulled just ${Math.round(R.shrink*100)}% of the way toward the model. A bigger gap than ${R.cap*100} points is marked <b>Watch</b>, not a play: those lost money.</p>
    <p><b>5 · Fresh roles only.</b> The newest 3 games count double. If his last 2 games were under a third of his earlier workload, the model drops him.</p>
    <p><b>6 · Injuries.</b> Players listed Out, Doubtful or IR are removed and their touches go to everyone else.</p>
    <p><b>7 · The play.</b> The raw model must be ${R.minP*100}%+ and beat FanDuel's break-even by ${R.minEdge*100} to ${R.cap*100} points, max ${R.perGame} per game. $${R.stake} a play, because even good TD bets lose more often than they win. College TD picks are paper ($0).</p>`;
  const bt=TDD.backtest||{}, pc=x=>Math.round(100*x.hit/Math.max(1,x.n));
  $("tdBT").innerHTML=["nfl","cfb"].filter(l=>bt[l]).map(l=>{ const b=bt[l]; return `<h4>${l==="nfl"?"NFL":WORDS.college} · ${b.players.toLocaleString()} player-games</h4><div class="kv">${b.bins.filter(x=>x.n).map(x=>`<div>Model said ${Math.round(x.lo*100)}–${Math.round(x.hi*100)}% <span class="dim">(${x.n})</span></div><div>${x.hit}% scored</div>`).join("")}<div>Model's #1 pick per team scored</div><div>${pc(b.top)}% (${b.top.hit}/${b.top.n})</div></div>`; }).join("")
    +`<p class="dim fine">When “% scored” matches what the model said, the model is honest. FanDuel doesn't publish past prices, so this proves accuracy, not profit. Profit is in the graded TD picks above.</p>`;
}
function renderResults(){
  renderSummary(); renderTDRecord();
  const rows=resultItems().filter(passRes);
  $("rsList").innerHTML=rows.length?listHtml(rows,"r",30):filtering()?emptyMatch():`<div class="empty">${WORDS.noGraded}</div>`;
  $("qCount").textContent=filtering()?WORDS.nMatch(rows.length):""; $("qCount").hidden=!filtering();
  if(LOG){ $("upd").textContent=WORDS.updatedAt(new Date(LOG.generatedAt||Date.now())); $("pulse").classList.add("ok"); }
}
function reopen(){ OPENK.forEach(k=>{ const c=document.querySelector(`.pc[data-k="${CSS.escape(k)}"]`), r=ITEMS.get(k); if(!c||!r) return; c.querySelector(".pc-more").innerHTML=`<div class="pc-in">${r.result?resultDepth(r):depthHtml(r)}</div>`; c.classList.add("open"); c.querySelector(".pc-top").setAttribute("aria-expanded","true"); }); }
function render(){ chips(); if(VIEW==="plays") renderPlays(); else if(VIEW==="results") renderResults(); reopen(); if(window.Parlay) Parlay.render(); }

/* ---------- loading ---------- */
async function loadUp(){ try{ UP=await getJSON("/api/upcoming"); window.UPG=UP; }catch(e){ if(!UP) throw e; } }
async function loadPlays(){
  const r=await Promise.allSettled([getJSON("/api/upcoming"),getJSON("/api/markets"),getJSON("/api/td")]);
  if(r[0].status==="fulfilled") UP=r[0].value; if(r[1].status==="fulfilled"&&Array.isArray(r[1].value.games)) MK=r[1].value; if(r[2].status==="fulfilled") TDD=r[2].value;
  window.__MK=MK; window.__TDD=TDD; window.UPG=UP;
  if(!UP&&!MK&&!TDD){ $("upd").textContent=WORDS.offlineShort; $("pulse").classList.remove("ok"); $("plList").innerHTML=`<div class="empty"><b>${WORDS.noData}</b>${WORDS.offline}.</div>`; setTimeout(loadPlays,30e3); return; }
  if(r.some(x=>x.status==="rejected")) $("upd").textContent=WORDS.offlineShort;
  render();
}
async function loadLog(){
  try{ LOG=await getJSON("/api/applog"); const F2=(LOG.plays||[]).filter(r=>new Date(r.date)>=FWD_FROM); $("honestTxt").innerHTML=WORDS.honestFwd(rt(F2),money(pl(F2))); }
  catch(e){ if(VIEW==="results"&&!LOG){ $("hTot").textContent="—"; $("chart").innerHTML=`<div class="empty"><b>Results didn't load</b>${WORDS.offline}.</div>`; document.querySelectorAll("#vResults .hgrid>.hcard:not(.wide)").forEach(c=>c.hidden=true); $("rsList").innerHTML=""; setTimeout(()=>{ loadLog().then(()=>VIEW==="results"&&render()); },30e3); } return; }
  document.querySelectorAll("#vResults .hgrid>.hcard").forEach(c=>c.hidden=false);
}

/* ---------- views, hash redirects ---------- */
const HASH={"":"plays",plays:"plays",tonight:"plays",today:"plays",board:"plays",td:"plays",tds:"plays",poll:"plays",results:"results",hist:"results",history:"results",parlay:"parlay"};
function setView(v,push){
  VIEW=v; const t=VIEWS[v];
  document.querySelectorAll("#nav [data-v]").forEach(x=>{ const on=x.dataset.v===v; x.classList.toggle("on",on); if(on) x.setAttribute("aria-current","page"); else x.removeAttribute("aria-current"); });
  document.querySelector("#nav .more-btn").classList.toggle("on",TERMS.more.some(m=>m.id===v));
  $("vPlays").hidden=v!=="plays"; $("vResults").hidden=v!=="results"; $("vParlay").hidden=v!=="parlay"; $("tools").hidden=v==="parlay";
  $("sub").textContent=t.sub; document.title=TERMS.pageTitle(t.title);
  if(push!==false&&history.replaceState) history.replaceState(null,"","#"+v);
  $("q").placeholder=WORDS.search+(matchMedia("(pointer:fine)").matches?"   ( / )":"");
  if(v==="results"&&!LOG) loadLog().then(render); else render();
  window.scrollTo({top:0});
}

/* ---------- events ---------- */
document.addEventListener("click",e=>{
  const nv=e.target.closest("#nav [data-v]"); if(nv){ e.preventDefault(); setView(nv.dataset.v); return; }
  const c=e.target.closest(".chips button"); if(c){ F[c.dataset.k]=c.dataset.v; SHOWN.r=0; render(); return; }
  if(e.target.closest("[data-clear]")){ $("q").value=""; F.q=""; F.mkt="all"; F.tier="picks"; F.res="all"; render(); return; }
  const mr=e.target.closest("[data-more]"); if(mr){ const id=mr.dataset.more; SHOWN[id]=(SHOWN[id]||(id==="r"?30:id==="p-today"?40:24))+(id==="r"?30:24); render(); return; }
  const top=e.target.closest(".pc-top"); if(top){ const card=top.parentElement, r=ITEMS.get(card.dataset.k), open=!card.classList.contains("open");
    if(open&&r){ const box=card.querySelector(".pc-more"); if(!box.innerHTML){ const h=r.result?resultDepth(r):depthHtml(r); if(!h) return; box.innerHTML=`<div class="pc-in">${h}</div>`; } }
    card.classList.toggle("open",open); top.setAttribute("aria-expanded",String(open)); if(open) OPENK.add(card.dataset.k); else OPENK.delete(card.dataset.k); }
});
let qt=0; $("q").addEventListener("input",e=>{ clearTimeout(qt); qt=setTimeout(()=>{ F.q=e.target.value.trim(); render(); },60); });
document.addEventListener("keydown",e=>{
  if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName||"")&&!e.target.isContentEditable){
    e.preventDefault(); if(VIEW==="parlay") setView("plays"); $("q").focus(); $("q").select(); }
  else if(e.key==="Escape"&&e.target.id==="q"){ if($("q").value){ $("q").value=""; F.q=""; render(); } else $("q").blur(); } });
let rz=0; addEventListener("resize",()=>{ clearTimeout(rz); rz=setTimeout(()=>{ if(VIEW==="results"&&LOG) $("chart").innerHTML=chartSvg(LOG.plays||[]); },150); });

/* ---------- boot ---------- */
$("nav").innerHTML=TERMS.navHtml("plays",true); TERMS.wireNav($("nav"));
setView(HASH[location.hash.slice(1)]||"plays");
addEventListener("hashchange",()=>{ const v=HASH[location.hash.slice(1)]; if(v&&v!==VIEW) setView(v); });
loadPlays(); loadLog().then(()=>{ if(VIEW==="results") render(); });
setInterval(()=>{ loadPlays(); loadLog().then(()=>{ if(VIEW==="results") render(); }); },3*60e3);
setInterval(()=>{ if(VIEW==="plays") renderPlays(); },60e3);
if("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(()=>{});
