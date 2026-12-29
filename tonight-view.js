/* Tonight: every market we can price for today's/tonight's games, our number next to the best price we have.
   Data: /api/upcoming (DraftKings lines + the model + verdict.js), /api/markets (DraftKings + FanDuel spread / total /
   moneyline, FanDuel player props, injuries, weather), /api/td (anytime-TD model at FanDuel prices).
   Honesty rules this view keeps:
   - "our probability" is a measured number only where one exists: a staked rule's graded hit rate (RULE_RATE, shrunk
     toward 50%), or the TD model's shown chance in the range it was tested (25%+). Everywhere else our number IS the
     market's own no-vig number, so the edge is just the price difference between the two books, and it says so;
   - only two books (DraftKings via ESPN, FanDuel). Never called "best odds in the market".
   Words live in WORDS.tn (index.html). */
(function(){
const $=id=>document.getElementById(id), W=WORDS.tn;
const dec=a=>a>0?1+a/100:1+100/Math.abs(a);
const imp=a=>1/dec(a);
const amer=a=>a==null?"—":a>0?"+"+Math.round(a):String(Math.round(a));
const fairAm=p=>p<=0||p>=1?null:p>=.5?-Math.round(100*p/(1-p)):Math.round(100*(1-p)/p);
const pct=p=>p==null?"—":(Math.round(p*1000)/10).toFixed(1)+"%";
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const sgn=x=>(x>0?"+":"")+x;
const up=()=>{ try{ return UP; }catch(e){ return null; } };
let MK=null, TDD=null, F={q:"",mkt:"all",tier:"all"}, OPEN=new Set();

/* no-vig chance of side A from a two-way price pair */
const noVig=(a,b)=>{ if(a==null||b==null) return null; const x=imp(a), y=imp(b); return x/(x+y); };

/* one priced selection → a row. quotes: [{book,line,price,other}] all at the same line */
function mkRow(o){
  const q=o.quotes.filter(x=>x.price!=null); if(!q.length) return null;
  const best=q.reduce((a,b)=>dec(b.price)>dec(a.price)?b:a);
  const fairs=q.map(x=>noVig(x.price,x.other)).filter(x=>x!=null);
  const mf=fairs.length?fairs.reduce((a,b)=>a+b,0)/fairs.length:null;
  const p=o.p!=null?o.p:mf;
  const ev=p!=null?p*dec(best.price)-1:null;
  return {...o,best,mf,p,ev,fair:p!=null?fairAm(p):null,books:q.length};
}
function gameRows(m){ const out=gameRowsRaw(m); if(m.state==="in") out.rows.forEach(r=>{ r.live=true; r.p=null; r.ev=null; r.fair=null; r.why=null; }); return out; }
function gameRowsRaw(m){
  const U=up(), g=((U&&U.games)||[]).find(x=>x.id===m.id)||null;
  const v=g&&!g.noLine?verdict(g):null, plays=g&&!g.noLine?playsOf(g):[];
  const rows=[], dk=m.dk||{}, fd=m.fd||{}, matchup=`${m.away} @ ${m.home}`;
  const base={gid:m.id,lg:m.lg,matchup,away:m.away,home:m.home};
  const staked=(dir)=>plays.find(x=>x.v.dir===dir&&x.lab.startsWith(dir));
  /* totals */
  const tq=(side)=>{ const L=[]; if(dk.total&&dk.total.line!=null) L.push({book:"DK",line:dk.total.line,price:side==="OVER"?dk.total.over:dk.total.under,other:side==="OVER"?dk.total.under:dk.total.over});
    if(fd.total&&fd.total.line!=null) L.push({book:"FD",line:fd.total.line,price:side==="OVER"?fd.total.over:fd.total.under,other:side==="OVER"?fd.total.under:fd.total.over}); return L; };
  ["OVER","UNDER"].forEach(side=>{ const L=tq(side); const lines=[...new Set(L.map(x=>x.line))];
    lines.forEach(line=>{ const s=staked(side), main=g&&g.total===line;
      const tier=s&&main?"staked":v&&v.tier==="lean"&&v.dir===side&&main?"lean":"none";
      const rule=s&&main?s.rule:null, p=rule?ruleP(rule):null;
      rows.push(mkRow({...base,mkt:"total",sel:`${side} ${line}`,quotes:L.filter(x=>x.line===line),tier,rule,p,stake:s&&main?s.amt:0,
        why:tier==="staked"?W.whyRule(rule):tier==="lean"?W.whyLean(v.why[0]):null})); }); });
  /* spreads (home line h; away line −h) */
  const sq=(team)=>{ const L=[], home=team===m.home;
    if(dk.spread&&dk.spread.home!=null) L.push({book:"DK",line:home?dk.spread.home:-dk.spread.home,price:home?dk.spread.homeOdds:dk.spread.awayOdds,other:home?dk.spread.awayOdds:dk.spread.homeOdds});
    if(fd.spread&&fd.spread.home!=null) L.push({book:"FD",line:home?fd.spread.home:-fd.spread.home,price:home?fd.spread.homeOdds:fd.spread.awayOdds,other:home?fd.spread.awayOdds:fd.spread.homeOdds}); return L; };
  [m.away,m.home].forEach(team=>{ const L=sq(team); [...new Set(L.map(x=>x.line))].forEach(line=>{
    const sp=plays.find(x=>v&&v.side&&x.lab.startsWith(v.side.team)&&v.side.team===team);
    const main=g&&(team===g.home?g.spread:-g.spread)===line;
    const tier=sp&&main?"staked":v&&v.side&&v.side.team===team&&v.side.tier==="lean"&&main?"lean":"none";
    const rule=tier==="staked"?sp.rule:null;
    rows.push(mkRow({...base,mkt:"spread",sel:`${team} ${line>0?"+":""}${line}`,quotes:L.filter(x=>x.line===line),tier,rule,p:rule?ruleP(rule):null,stake:tier==="staked"?sp.amt:0,
      why:tier==="staked"?W.whyRule(rule):tier==="lean"?W.whyLean((v.why.find(x=>/Side/.test(x))||"")):null})); }); });
  /* moneyline: no model, ever */
  [m.away,m.home].forEach(team=>{ const home=team===m.home, L=[];
    if(dk.ml&&dk.ml.home!=null) L.push({book:"DK",line:null,price:home?dk.ml.home:dk.ml.away,other:home?dk.ml.away:dk.ml.home});
    if(fd.ml&&fd.ml.home!=null) L.push({book:"FD",line:null,price:home?fd.ml.home:fd.ml.away,other:home?fd.ml.away:fd.ml.home});
    rows.push(mkRow({...base,mkt:"ml",sel:`${team} to win`,quotes:L,tier:"none",p:null})); });
  /* anytime TD (FanDuel only) */
  const tg=TDD&&(TDD.games||[]).find(x=>x.id===m.id);
  if(tg) tg.teams.forEach(t=>t.players.forEach(pl=>{ if(pl.price==null) return;
    const tested=pl.model>=TDD.rule.minP*100, paper=!TDD.rule.staked[m.lg];
    const tier=pl.play?(paper?"paper":"staked"):pl.watch?"watch":"none";
    rows.push(mkRow({...base,mkt:"td",sel:`${pl.n} anytime TD`,player:pl.n,team:t.team,quotes:[{book:"FD",line:null,price:pl.price,other:null}],tier,
      p:tested?pl.p/100:null,untested:!tested,stake:tier==="staked"?TDD.rule.stake:0,why:tier==="staked"||tier==="paper"?(pl.why||[])[0]:tier==="watch"?W.whyWatch:null})); }));
  /* other player props (FanDuel over/unders): price only */
  (m.props||[]).forEach(pr=>{ ["Over","Under"].forEach(side=>{
    rows.push(mkRow({...base,mkt:"prop",sel:`${pr.player} ${side.toLowerCase()} ${pr.line} ${pr.stat.toLowerCase()}`,player:pr.player,quotes:[{book:"FD",line:pr.line,price:side==="Over"?pr.over:pr.under,other:side==="Over"?pr.under:pr.over}],tier:"none",p:null,noModel:true})); }); });
  return {g,v,rows:rows.filter(Boolean)};
}
const mnfOf=m=>{ const k=new Date(m.date); return m.lg==="nfl"&&k.getUTCDay()===2&&k.getUTCHours()<6; };
const TIER_RANK={staked:0,paper:1,lean:2,watch:3,none:4};
const tierLab=r=>W.tier[r.noModel?"nomodel":r.tier];
const edgeTxt=r=>r.live?"—":r.untested?W.untested:r.ev==null?"—":(r.ev>=0?"+":"−")+Math.abs(r.ev*100).toFixed(1)+"%";
const bookTxt=r=>r.books>1?`${r.best.book} ${amer(r.best.price)} <span class="dim">· ${r.quotes.filter(q=>q!==r.best).map(q=>`${q.book} ${amer(q.price)}`).join(" ")}</span>`:`${r.best.book} ${amer(r.best.price)} <span class="dim">· ${W.oneBook}</span>`;
function rowHtml(r,inGame){
  const no=!(r.tier==="staked"||r.tier==="paper")||r.noModel;   // edge is coloured only on rows we stake or track
  return `<div class="tn-row t-${r.noModel?"nomodel":r.tier}">
    <div class="tn-sel"><b>${esc(r.sel)}</b><small>${W.mktName[r.mkt]}${inGame===true?"":" · "+esc(r.matchup)}</small></div>
    <div class="tn-px">${bookTxt(r)}</div>
    <div class="tn-n"><span><i>${W.ours}</i>${r.untested?"—":pct(r.p)}</span><span><i>${W.fair}</i>${r.untested||r.fair==null?"—":amer(r.fair)}</span><span class="${r.ev>0&&!no?"pos":r.ev<0&&!no?"neg":"dim"}"><i>${W.edge}</i>${edgeTxt(r)}</span></div>
    <div class="tn-tier"><span class="badge b-${r.live?"live":r.noModel?"nomodel":r.tier}">${r.live?W.liveTier:tierLab(r)}</span>${r.stake?`<span class="stake">$${r.stake}</span>`:""}</div>
    ${r.why?`<div class="tn-why">${esc(r.why).replace(/&lt;\/?b&gt;/g,"")}</div>`:""}
  </div>`; }
/* price snapshots we logged (only changes are kept): [total, over, under, home spread, home odds, away odds, home ML, away ML] */
function histHtml(m){ const S=((MK&&MK.history)||{})[m.id]||[]; if(S.length<2) return `<p class="dim tn-note">${W.lineNote}</p>`;
  const f=(a)=>a?`${a[0]??"—"} · ${a[3]!=null?sgn(a[3]):"—"} · ${amer(a[6])}`:"—";
  return `<h4>${W.logged(S.length)}</h4><div class="kv">${S.slice(-8).reverse().map(x=>`<div>${new Date(x.t).toLocaleTimeString([], {weekday:"short",hour:"numeric",minute:"2-digit"})}</div><div>DK ${f(x.dk)}<br>FD ${f(x.fd)}</div>`).join("")}</div><p class="dim tn-note">${W.loggedNote(m.home)}</p>`; }
function depthHtml(m,g,v){
  const dk=m.dk||{}, inj=m.injuries||[], qb=inj.filter(x=>x.pos==="QB"), w=m.weather;
  const mv=(a,b,f=x=>x)=>a!=null&&b!=null&&a!==b?`${f(a)} → ${f(b)}`:b!=null?`${f(b)} <span class="dim">(${W.noMove})</span>`:"—";
  const rr=v&&v.rule?RULE_RATE[v.rule]:null;
  const mfair=dk.total?noVig(dk.total.over,dk.total.under):null;
  return `<div class="tn-depth">
    <div><h4>${W.dLines}</h4><div class="kv">
      <div>${W.mktName.total} (DK)</div><div>${mv(dk.total&&dk.total.open,dk.total&&dk.total.line)}</div>
      <div>${W.mktName.spread} ${esc(m.home)} (DK)</div><div>${mv(dk.spread&&dk.spread.open,dk.spread&&dk.spread.home,sgn)}</div>
      <div>${W.mktName.ml} ${esc(m.home)} (DK)</div><div>${mv(dk.ml&&dk.ml.openHome,dk.ml&&dk.ml.home,amer)}</div></div>${histHtml(m)}</div>
    <div><h4>${W.dModel}</h4><div class="kv">
      <div>${W.modelSays}</div><div>${g&&g.model?`${g.model.conf}% ${g.model.dir}`:"—"}</div>
      <div>${W.marketSays}</div><div>${mfair!=null?`${pct(mfair)} OVER`:"—"}</div>
      <div>${W.verdictIs}</div><div>${v?(v.tier==="play"?W.tier.staked:v.tier==="lean"?W.tier.lean:W.tier.none):"—"}</div>
      ${rr?`<div>${esc(RULES[v.rule]||v.rule)}</div><div>${rr.w}–${rr.l} · ${W.fwd} ${rr.fw}–${rr.fl}</div>`:""}
      ${TDD&&TDD.totals&&TDD.totals[m.lg]?`<div>${W.tdRec}</div><div>${TDD.totals[m.lg].w}–${TDD.totals[m.lg].l} · ${TDD.totals[m.lg].won>=0?"+":"−"}$${Math.abs(TDD.totals[m.lg].won).toFixed(0)}</div>`:""}</div>
      ${g&&g.model?`<p class="dim tn-note">${W.modelNote(m.lg)}</p>`:""}</div>
    <div><h4>${W.dWeather}</h4><p>${m.indoor?W.dome(m.venue):w?W.wx(w):"—"}</p></div>
    <div><h4>${W.dInj} ${qb.length?`<span class="badge b-watch">${W.qbFlag}</span>`:""}</h4>${inj.length?`<div class="kv">${inj.slice(0,14).map(x=>`<div>${x.pos==="QB"?"<b>":""}${esc(x.team)} ${esc(x.pos)} ${esc(x.n)}${x.pos==="QB"?"</b>":""}</div><div>${esc(x.status)}</div>`).join("")}</div>`:`<p class="dim">${W.noInj}</p>`}</div>
    ${v&&(v.notes||[]).length?`<div><h4>${W.dContext}</h4>${v.notes.map(x=>`<p>${x}</p>`).join("")}</div>`:""}
  </div>`; }
function pass(r){
  if(F.mkt!=="all"&&r.mkt!==F.mkt) return false;
  if(F.tier!=="all"){ const t=r.noModel?"nomodel":r.tier; if(F.tier==="bets"?!(t==="staked"||t==="paper"):F.tier==="noedge"?!(t==="none"||t==="nomodel"):t!==F.tier) return false; }
  if(F.q){ const q=F.q.toLowerCase(); if(!(`${r.sel} ${r.matchup} ${r.player||""} ${r.team||""}`.toLowerCase().includes(q))) return false; }
  return true; }
function render(){
  if(!MK){ return; }
  const etDay=t=>new Date(new Date(t).getTime()-5*36e5).toISOString().slice(0,10);
  const today=etDay(Date.now()), nflT=g=>g.lg==="nfl"&&etDay(g.date)===today?0:1;
  const G=MK.games.slice().sort((a,b)=>nflT(a)-nflT(b)||(a.state==="in"?0:1)-(b.state==="in"?0:1)||new Date(a.date)-new Date(b.date));
  const all=G.map(m=>({m,...gameRows(m)}));
  const rows=all.flatMap(x=>x.rows).filter(pass), filtering=!!(F.q||F.mkt!=="all"||F.tier!=="all");
  // best bets: every staked / paper bet across all games, by edge; then the honest "no edge" list
  const todayIds=new Set(MK.games.filter(m=>etDay(m.date)===etDay(Date.now())&&m.state==="pre").map(m=>m.id));
  const bets=rows.filter(r=>r.tier==="staked"&&!r.untested&&todayIds.has(r.gid)).sort((a,b)=>TIER_RANK[a.tier]-TIER_RANK[b.tier]||(b.ev??-9)-(a.ev??-9));
  $("tnBest").innerHTML=bets.length?bets.map(rowHtml).join(""):`<div class="empty"><b>${W.noBets}</b>${W.noBetsWhy}</div>`;
  $("tnBestN").textContent=bets.length||"";
  // the headline answer for each NFL game today (MNF on a Monday): what we'd do in each market, in one card
  const heroes=all.filter(x=>x.m.lg==="nfl"&&etDay(x.m.date)===etDay(Date.now())&&x.m.state!=="post");
  $("tnHero").innerHTML=heroes.map(({m,g,v,rows:R})=>{ const pick=k=>{ const r=R.filter(x=>x.mkt===k&&!x.noModel).sort((a,b)=>TIER_RANK[a.tier]-TIER_RANK[b.tier]||(b.ev??-9)-(a.ev??-9))[0]; return r; };
    const line=(k)=>{ const r=pick(k); if(!r) return `<div class="tn-hl"><span>${W.mktName[k]}</span><b class="dim">${W.noPrice}</b></div>`;
      const t=r.noModel||(k==="ml"&&r.tier==="none")?"nomodel":r.tier; return `<div class="tn-hl"><span>${W.mktName[k]}</span><b>${t==="none"?W.heroNone(k,g):esc(r.sel)} <em>${amer(r.best.price)} ${r.best.book}</em></b><span class="badge b-${t}">${W.tier[t]}</span></div>`; };
    const kick=new Date(m.date);
    return `<div class="tn-hero"><div class="tn-ht"><div class="logos"><img src="${(g&&g.awayLogo)||""}" alt=""><img src="${(g&&g.homeLogo)||""}" alt=""></div><div><b>${esc((g&&g.awayName)||m.away)} @ ${esc((g&&g.homeName)||m.home)}</b><small>${m.state==="in"?W.liveNote:kick.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})} · ${W.heroSub}</small></div></div>
      ${(()=>{ const st=R.filter(x=>x.tier==="staked"&&!x.untested).sort((a,b)=>(b.ev??-9)-(a.ev??-9)), ln=R.filter(x=>x.tier==="lean")[0];
        return `<p class="tn-sum">${st.length?W.sumStaked(st.map(x=>`${esc(x.sel)} ${amer(x.best.price)} ${x.best.book}`).join(" · ")):W.sumNone(mnfOf(m)?"MNF":esc(m.away+" @ "+m.home),ln?`${esc(ln.sel)} ${amer(ln.best.price)} ${ln.best.book}`:null)}</p>`; })()}
      ${["spread","total","ml","td"].map(line).join("")}<p class="tn-hn">${W.heroNote}</p></div>`; }).join("");
  $("tnHero").classList.toggle("two",heroes.length>1);
  $("tnGames").innerHTML=all.map(({m,g,v,rows:R})=>{ const r=R.filter(pass); if(!r.length&&(F.q||F.mkt!=="all"||F.tier!=="all")) return "";
    const live=m.state==="in", kick=new Date(m.date), tonight=etDay(m.date)===etDay(Date.now());
    const mnf=m.lg==="nfl"&&kick.getUTCDay()===2&&kick.getUTCHours()<6;  // Monday night ET = Tuesday early UTC
    const ord=r.sort((a,b)=>TIER_RANK[a.tier]-TIER_RANK[b.tier]||(a.noModel?1:0)-(b.noModel?1:0)||(b.ev??-9)-(a.ev??-9));
    const shown=OPEN.has(m.id)?ord:ord.slice(0,6);
    return `<article class="tn-game${OPEN.has(m.id)?" open":""}" data-gid="${m.id}">
      <header class="tn-gh" data-tg="${m.id}"><div class="logos"><img src="${(g&&g.awayLogo)||""}" alt=""><img src="${(g&&g.homeLogo)||""}" alt=""></div>
        <div class="tn-gt"><b>${esc(m.away)} @ ${esc(m.home)}</b>${mnf?`<span class="badge b-mnf">${W.mnf}</span>`:""}${live?'<span class="state live">LIVE</span>':""}
        <small>${live?W.liveNote:`${tonight?W.tonight:kick.toLocaleDateString([], {weekday:"short"})} · ${kick.toLocaleTimeString([], {hour:"numeric",minute:"2-digit"})}`}${g&&g.note?" · "+esc(g.note):""} · ${m.lg==="nfl"?"NFL":W.college}</small></div>
        <div class="tn-cnt">${(()=>{ const ns=ord.filter(x=>x.tier==="staked").length, np=ord.filter(x=>x.tier==="paper").length;
          return ns||np?[ns?`<span class="badge b-staked">${W.nStaked(ns)}</span>`:"",np?`<span class="badge b-paper">${W.nPaper(np)}</span>`:""].join(" "):`<span class="badge b-none">${W.tier.none}</span>`; })()}</div></header>
      <div class="tn-rows">${shown.map(r=>rowHtml(r,true)).join("")||`<p class="dim" style="padding:var(--sp-3)">${W.nothingFilter}</p>`}
      ${ord.length>6?`<button class="tn-more" data-tg="${m.id}">${OPEN.has(m.id)?W.less:W.more(ord.length-6)}</button>`:""}</div>
      ${OPEN.has(m.id)?depthHtml(m,g,v):`<button class="tn-more" data-tg="${m.id}">${W.depth}</button>`}
    </article>`; }).join("")||(filtering?`<div class="empty"><b>${W.noMatch(esc(F.q))}</b>${W.noMatchWhy} <button class="tn-clear" data-clear="1">${W.clear}</button></div>`:`<div class="empty"><b>${W.noGames}</b>${W.noGamesWhy}</div>`);
  $("tnCount").textContent=filtering?W.nMatch(rows.length):""; $("tnCount").hidden=!filtering;
  $("tnUpd").textContent=W.books(MK.fanduel);
  if(!$("vTonight").hidden) $("upd").textContent=WORDS.updatedAt(new Date(MK.generatedAt));
}
async function load(){
  try{
    const [m,t]=await Promise.all([getJSON("/api/markets"),getJSON("/api/td").catch(()=>null)]);
    if(!m||!Array.isArray(m.games)) throw new Error("markets: no games list"); MK=m; TDD=t; $("tnBestN").parentElement.hidden=false; $("pm").hidden=false; window.__MK=m; window.__TDD=t; if(!up()) await loadUp(); render(); if(window.Parlay) Parlay.render();
  }catch(e){ if(!MK){ $("tnGames").innerHTML=`<div class="empty"><b>${W.offline}</b>${WORDS.offline}.</div>`; $("tnBest").innerHTML=""; $("tnBestN").parentElement.hidden=true; $("pm").hidden=true; } setTimeout(()=>{ if(!$("vTonight").hidden) load(); },30e3); }
}
document.addEventListener("click",e=>{
  const t=e.target.closest("[data-tg]"); if(t&&t.closest("#vTonight")){ const id=t.dataset.tg; OPEN.has(id)?OPEN.delete(id):OPEN.add(id); render(); return; }
  const c=e.target.closest("#vTonight .tn-chips button"); if(c){ F[c.dataset.k]=c.dataset.v; c.parentElement.querySelectorAll("button").forEach(b=>b.classList.toggle("on",b===c)); render(); }
});
let qt=0; document.addEventListener("input",e=>{ if(e.target.id!=="tnQ") return; clearTimeout(qt); qt=setTimeout(()=>{ F.q=e.target.value.trim(); render(); },80); });
/* keyboard: "/" jumps to the search from any tab, Esc clears it */
const clearQ=()=>{ $("tnQ").value=""; F.q=""; render(); };
document.addEventListener("keydown",e=>{
  if(e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test((e.target.tagName||""))&&!e.target.isContentEditable){
    e.preventDefault(); if($("vTonight").hidden&&typeof setView==="function"){ window.__userNav=1; setView("tonight"); } $("tnQ").focus(); $("tnQ").select(); }
  else if(e.key==="Escape"&&e.target.id==="tnQ"){ if($("tnQ").value) clearQ(); else $("tnQ").blur(); } });
document.addEventListener("click",e=>{ if(e.target.closest("[data-clear]")){ clearQ(); F.mkt="all"; F.tier="all"; document.querySelectorAll("#vTonight .tn-chips").forEach(c=>c.querySelectorAll("button").forEach((b,i)=>b.classList.toggle("on",i===0))); render(); } });
window.Tonight={load,render};
})();
/* ---------- Parlay maker: only staked legs, only prices we actually have, 2–4 legs ----------
   Leg chance = the same "ours" as above (a staked rule's shrunk graded rate, or the TD model). Legs from different
   games are treated as independent: in 2023–26, same-day staked pairs hit together 34.2% vs 34.4% if independent
   (reports/parlay). The only same-game pair allowed is an anytime TD with its own game's total, where we measured the
   link on 255 graded NFL TD plays: they hit 32.4% when the game went OVER, 23.0% UNDER, 28.2% overall. */
(function(){
const $=id=>document.getElementById(id), W=WORDS.pm;
const dec=a=>a>0?1+a/100:1+100/Math.abs(a), amer=d=>d>=2?"+"+Math.round((d-1)*100):String(-Math.round(100/(d-1)));
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const LIFT={OVER:32.4/28.2,UNDER:23.0/28.2}, MAX=4;
let SEL=[];
function legs(){
  let U=null; try{ U=UP; }catch(e){}
  const MKg=id=>{ try{ return (window.__MK&&__MK.games||[]).find(x=>x.id===id); }catch(e){ return null; } };
  const out=[];
  ((U&&U.games)||[]).filter(g=>g.state==="pre"&&!g.noLine).forEach(g=>playsOf(g).forEach(x=>{
    const isSide=x.v.side&&x.lab.startsWith(x.v.side.team), m=MKg(g.id), q={};
    if(!isSide){ q.DK=x.price; if(m&&m.fd&&m.fd.total&&m.fd.total.line===g.total) q.FD=x.v.dir==="OVER"?m.fd.total.over:m.fd.total.under; }
    else { const home=x.v.side.team===g.home; q.DK=home?g.homeSpreadOdds:g.awaySpreadOdds; if(m&&m.fd&&m.fd.spread&&(home?m.fd.spread.home:-m.fd.spread.home)===x.v.side.line) q.FD=home?m.fd.spread.homeOdds:m.fd.spread.awayOdds; }
    Object.keys(q).forEach(k=>{ if(q[k]==null) delete q[k]; }); if(!Object.keys(q).length) return;
    out.push({id:g.id+"|"+x.lab,gid:g.id,kind:isSide?"side":"total",dir:isSide?null:x.v.dir,lab:x.lab,game:`${g.away} @ ${g.home}`,date:g.date,lg:g.lg,p:ruleP(x.rule),rule:x.rule,q}); }));
  let T=null; try{ T=window.__TDD; }catch(e){}
  ((T&&T.plays)||[]).filter(p=>!p.paper&&p.price!=null&&new Date(p.date)>Date.now()).forEach(p=>out.push({id:p.gid+"|td|"+p.n,gid:p.gid,kind:"td",lab:`${p.n} anytime TD`,game:`${p.away} @ ${p.home}`,date:p.date,lg:p.lg,p:p.p/100,q:{FD:p.price}}));
  return out.sort((a,b)=>new Date(a.date)-new Date(b.date));
}
/* can leg b go on a ticket with the legs already chosen? */
function clash(b,chosen){ for(const a of chosen){ if(a.gid!==b.gid) continue;
    const td=[a,b].filter(x=>x.kind==="td").length, tot=[a,b].filter(x=>x.kind==="total").length;
    if(!(td===1&&tot===1)) return W.clashSame; } return null; }
function price(chosen){
  const books=["DK","FD"].map(bk=>{ const miss=chosen.filter(l=>l.q[bk]==null); if(miss.length) return {bk,miss};
    const d=chosen.reduce((a,l)=>a*dec(l.q[bk]),1); return {bk,d}; });
  let p=chosen.reduce((a,l)=>a*l.p,1), sgp=false;
  chosen.filter(l=>l.kind==="td").forEach(t=>{ const tot=chosen.find(l=>l.kind==="total"&&l.gid===t.gid); if(tot){ p*=LIFT[tot.dir]; sgp=true; } });
  return {books,p,sgp}; }
function render(){
  const L=legs(); SEL=SEL.filter(id=>L.some(l=>l.id===id));
  const chosen=SEL.map(id=>L.find(l=>l.id===id));
  $("pmLegs").innerHTML=L.length?L.map(l=>{ const on=SEL.includes(l.id), why=on?null:SEL.length>=MAX?W.full:clash(l,chosen);
    return `<button class="pm-leg${on?" on":""}" data-leg="${esc(l.id)}" ${why?"disabled":""}><span class="pm-ck">${on?"✓":"+"}</span><span class="pm-l"><b>${esc(l.lab)}</b><small>${esc(l.game)} · ${new Date(l.date).toLocaleDateString([], {weekday:"short"})} · ${l.kind==="td"?W.tdLeg:esc(RULES[l.rule]||"")}${why&&!on?` · ${why}`:""}</small></span><span class="pm-q">${Object.entries(l.q).map(([k,v])=>`${k} ${v>0?"+":""}${v}`).join("<br>")}<small>${W.ours} ${(l.p*100).toFixed(1)}%</small></span></button>`; }).join("")
    :`<div class="empty"><b>${W.noLegs}</b>${W.noLegsWhy}</div>`;
  $("pmN").textContent=L.length;
  if(chosen.length<2){ $("pmOut").innerHTML=`<p class="dim">${W.pick(chosen.length)}</p>`; return; }
  const r=price(chosen), fair=1/r.p;
  $("pmOut").innerHTML=`<div class="pm-res">${r.books.map(b=>b.d?`<div class="pm-bk"><span>${b.bk==="DK"?"DraftKings":"FanDuel"}</span><b>${amer(b.d)}</b><small>${W.pays(b.d)} · ${W.bookChance(1/b.d)}</small><em class="${r.p*b.d-1>=0?"pos":"neg"}">${W.ev(r.p*b.d-1)}</em></div>`
      :`<div class="pm-bk off"><span>${b.bk==="DK"?"DraftKings":"FanDuel"}</span><b>—</b><small>${W.missing(b.miss.map(m=>m.lab))}</small></div>`).join("")}</div>
    <div class="kv pm-kv"><div>${W.ourChance}</div><div>${(r.p*100).toFixed(1)}%</div><div>${W.fairOdds}</div><div>${amer(fair)}</div><div>${W.loseRate}</div><div>${Math.round((1-r.p)*10)} ${W.inTen}</div></div>
    ${(()=>{ const rules=[...new Set(chosen.map(l=>l.rule).filter(Boolean))]; return `<p class="dim pm-bt">${W.rates(rules.map(k=>`${esc(RULES[k]||k)} ${RULE_RATE[k].w}–${RULE_RATE[k].l} (since Sep 27: ${RULE_RATE[k].fw}–${RULE_RATE[k].fl})`).concat(chosen.some(l=>l.kind==="td")?[W.tdRate]:[]))}</p>`; })()}
    ${chosen.filter(l=>l.rule).some((l,i,a)=>a.findIndex(x=>x.rule===l.rule)!==i)?`<p class="pm-warn">${W.sameRule}</p>`:""}
    ${r.sgp?`<p class="pm-warn">${W.sgp(amer(fair))}</p>`:""}
    <p class="pm-warn">${W.variance}</p>`;
}
document.addEventListener("click",e=>{ const b=e.target.closest("#pmLegs .pm-leg"); if(!b||b.disabled) return; const id=b.dataset.leg; SEL=SEL.includes(id)?SEL.filter(x=>x!==id):SEL.concat(id); render(); });
window.Parlay={render};
})();
