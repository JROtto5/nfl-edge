/* Self-test for The Edge Board. Runs the page's OWN script in a Node vm against live
   ESPN through the real /api handlers (the method the README describes), then asserts
   the things that have actually broken in production. Dev only; nothing is deployed.

   Run:  node scripts/selftest.js
*/
const fs=require("fs"),path=require("path"),vm=require("vm");
const ROOT=path.join(__dirname,"..");
const {fetchOne,fetchDetail,clampLimit,dayList,ESPN_MAX_LIMIT}=require(path.join(ROOT,"api/_espn.js"));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let pass=0,fail=0;
const ok=(name,cond,extra="")=>{ if(cond){pass++;console.log(`  PASS  ${name}${extra?"  — "+extra:""}`);} else {fail++;console.log(`  FAIL  ${name}${extra?"  — "+extra:""}`);} };

/* ---- stubbed DOM, same shape the server grader uses ---- */
class El{constructor(){this.dataset={};this.children=[];this.style={};this.hidden=false;
  this.classList={add(){},remove(){},toggle(){},contains(){return false;}};}
  addEventListener(){}appendChild(c){this.children.push(c);}closest(){return null;}remove(){}
  set innerHTML(v){this._h=v;}get innerHTML(){return this._h||"";}
  set textContent(v){this._t=v;}get textContent(){return this._t||"";}
  querySelectorAll(){return[];}querySelector(){return null;}setAttribute(){}removeAttribute(){}click(){}}

function loadScript(){
  const html=fs.readFileSync(path.join(ROOT,"board.html"),"utf8");
  const script=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(b=>b.includes("const state="));
  const j=script.lastIndexOf("})();");
  return script.slice(0,j)+"\nwindow.__T=()=>({state,bestPlay,topPlays,bestBets,edgesFor,callNumber,playProb,renderBest,invalidateEdges,recomputeExposure,isBusy:()=>detailRunning||detailQueue.length>0});\n"+script.slice(j);
}

async function runPage({fetchOverride}={}){
  const els={};
  const doc={getElementById:id=>els[id]||(els[id]=new El()),addEventListener(){},querySelectorAll:()=>[],
    querySelector:()=>null,documentElement:new El(),createElement:()=>new El(),body:new El(),hidden:false};
  const ls={};
  const realFetch=async(u,o)=>{
    if(typeof u==="string"&&u.startsWith("/api/espn")){
      const t=decodeURIComponent(u.split("u=")[1]);
      const {body,status,reason}=await fetchDetail(t);
      return {ok:!!body,status:body?200:502,headers:{get:k=>k.toLowerCase()==="x-edge-reason"?(reason||null):null},
        json:async()=>body??{error:"upstream failed",upstream:status,reason}};
    }
    if(typeof u==="string"&&u.startsWith("/api/bulk")){
      const urls=JSON.parse(o.body).urls; const res=await Promise.all(urls.map(fetchOne));
      return {ok:true,status:200,headers:{get:()=>null},json:async()=>({results:res})};
    }
    if(typeof u==="string"&&u.startsWith("/api/")) return {ok:false,status:404,headers:{get:()=>null},json:async()=>({})};
    throw new Error("direct ESPN calls are blocked from a browser (CORS) — must not be relied on");
  };
  const sb={document:doc,fetch:fetchOverride?fetchOverride(realFetch):realFetch,
    localStorage:{getItem:k=>ls[k]??null,setItem:(k,v)=>{ls[k]=v;},removeItem:k=>{delete ls[k];}},
    location:{protocol:"https:",hostname:"local.test",hash:"",search:"?static=1"},history:{replaceState(){}},
    matchMedia:()=>({matches:false}),navigator:{serviceWorker:{register:()=>Promise.resolve()}},
    addEventListener(){},console:{log(){},warn(){},error(){}},
    setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},Date,Math,JSON,Promise,URL,
    Blob:class{},Set,Map,Number,String,Array,Object,RegExp,Error,isNaN,parseFloat,parseInt};
  sb.window=sb; vm.createContext(sb); vm.runInContext(loadScript(),sb);
  const T=sb.window.__T();
  const t0=Date.now();
  while(Date.now()-t0<60000){ await sleep(400); if(T.state.games.length&&!T.isBusy()&&Date.now()-t0>4000) break; }
  return {T,els};
}

(async()=>{
console.log("\n— unit: ESPN quirks we now guard against —");
ok("limit is clamped to ESPN's real max of 500",
   /limit=500/.test(clampLimit("https://x/scoreboard?limit=900&groups=80")),
   clampLimit("https://x/scoreboard?limit=900&groups=80"));
ok("a limit under the cap is left alone", /limit=100(&|$)/.test(clampLimit("https://x/scoreboard?limit=100")));
ok("a 9-day range enumerates 9 days", dayList("20260914","20260922").length===9);
ok("an over-long range is reported, not truncated", dayList("20260801","20260919").length>16);

console.log("\n— upstream: the two ESPN behaviours that broke the board —");
const range=await fetchDetail("https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?dates=20260914-20260922&limit=400&groups=80");
ok("the dead date-range query is rebuilt and returns games",
   !!range.body&&range.body.events.length>0, `${range.body?range.body.events.length:0} events, src=${range.body&&range.body._edge&&range.body._edge.src}`);
const wk=await fetchDetail("https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?limit=400&groups=80");
ok("the rebuilt range matches ESPN's own current-week count",
   !!range.body&&!!wk.body&&range.body.events.length>=wk.body.events.length,
   `rebuilt ${range.body&&range.body.events.length} vs week ${wk.body&&wk.body.events.length}`);
const over=await fetchDetail("https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=20260801-20260919&limit=900");
ok("an unrebuildable range fails loudly with a reason", over.body===null&&/more than 16 days/.test(over.reason||""), over.reason);
const big=await fetchDetail(`https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?week=3&seasontype=2&limit=900&groups=80`);
ok("asking over the limit cap no longer silently returns 25 events",
   !!big.body&&big.body.events.length>25, `${big.body?big.body.events.length:0} events`);

console.log("\n— page: both leagues on the board —");
const {T,els}=await runPage();
const S=T.state;
const nfl=S.games.filter(g=>g.lg==="nfl"), cfb=S.games.filter(g=>g.lg==="cfb");
ok("NFL games are on the board", nfl.length>0, `${nfl.length}`);
ok("COLLEGE games are on the board", cfb.length>0, `${cfb.length}`);
ok("no league reported a feed error", Object.keys(S.feedErr||{}).length===0, JSON.stringify(S.feedErr||{}));
ok("college games carry a market number (so they can produce edges)",
   cfb.filter(g=>g.state==="pre"&&g.spread!=null).length>0,
   `${cfb.filter(g=>g.state==="pre"&&g.spread!=null).length} of ${cfb.filter(g=>g.state==="pre").length} upcoming priced`);
ok("season-to-date results survive the limit cap (more than 25 per league)",
   S.results.filter(r=>r.lg==="cfb").length>25 && S.results.filter(r=>r.lg==="nfl").length>0,
   `cfb ${S.results.filter(r=>r.lg==="cfb").length}, nfl ${S.results.filter(r=>r.lg==="nfl").length}`);
// MIN_RATED_GAMES is 3, so early in the season most teams are legitimately unrated.
// The invariant that matters: every team with 3+ completed results IS rated.
const played={};
S.results.forEach(r=>{ played[r.home]=(played[r.home]||0)+1; played[r.away]=(played[r.away]||0)+1; });
const eligible=Object.keys(played).filter(t=>played[t]>=3);
const missing=eligible.filter(t=>!(S.power||{})[t]);
ok("every team with 3+ completed results has a power rating",
   eligible.length>0&&missing.length===0,
   `${eligible.length} eligible, ${Object.keys(S.power||{}).length} rated${missing.length?`, missing ${missing.slice(0,5).join(",")}`:""}`);

console.log("\n— page: a fabricated empty feed must not read as an empty slate —");
const {T:T2}=await runPage({fetchOverride:real=>async(u,o)=>{
  // exactly what the old service worker did: answer every failed feed with 200 {"events":[]}
  if(typeof u==="string"&&u.startsWith("/api/espn")) return {ok:true,status:200,headers:{get:()=>null},json:async()=>({events:[]})};
  return real(u,o);
}});
ok("a fabricated empty feed is reported as a feed error, not shown as 'no games'",
   Object.keys(T2.state.feedErr||{}).length>0, JSON.stringify(T2.state.feedErr||{}));

console.log("\n— best bets —");
const bb=T.bestBets();
ok("bestBets() exists and returns a ranked list", Array.isArray(bb.rows), `${bb.rows.length} qualifying`);
ok("every listed bet clears the stated bar", bb.rows.every(r=>r.p>=bb.bar), `bar ${bb.bar}%`);
ok("the list is ranked by estimated hit rate", bb.rows.every((r,i)=>i===0||bb.rows[i-1].p>=r.p));
ok("no contested play is presented as a bet", bb.rows.every(r=>!r.contested));
ok("every bet carries its evidence and the source of its number",
   bb.rows.every(r=>r.cats.length>0&&r.why&&r.src), bb.rows.length?`e.g. ${bb.rows[0].why}`:"n/a");
ok("every bet names the market number it is priced against",
   bb.rows.every(r=>r.call&&/\d/.test(r.call)), bb.rows.length?`e.g. ${bb.rows[0].call}`:"n/a");

ok("only staked plays are presented as bets; the rest are separated",
   bb.rows.every(r=>r.inCut)&&bb.rows.every(r=>r.stake.dollars>=0), `${bb.rows.length} staked, ${bb.unstaked.length} clear-but-unstaked, ${bb.near.length} below the bar`);

console.log("\n— best bets: it has to be allowed to say nothing —");
// Same live slate, but with every market number removed: the signals that need a
// spread or a total cannot fire, so the page must say so rather than pad the list.
const gamesBackup=T.state.games;
T.state.games=gamesBackup.filter(g=>g.lg==="nfl").map(g=>({...g,spread:null,total:null,mlHome:null,mlAway:null}));
T.state.detail={}; T.state.league="nfl"; T.invalidateEdges(); T.recomputeExposure();
const empty=T.bestBets();
T.renderBest();
const html=els.board?els.board.innerHTML:"";
ok("with no market numbers, nothing qualifies", empty.rows.length===0, `${empty.rows.length} rows`);
ok('it says "No Board call" instead of padding the list',
   /No Board call in nfl today/i.test(html)&&!/class="toprow bbrow"/.test(html));
ok("it explains the bar it failed, and does not blame missing data",
   /clears the bar/.test(html)&&/not a gap in the data/.test(html));
T.state.games=gamesBackup; T.state.league="all"; T.invalidateEdges(); T.recomputeExposure();

console.log("\n— verdict.js: the 55–58% model tier is a stake only in weeks 1–6 (2026-11-14 decay fix) —");
{
  const V=require(path.join(ROOT,"verdict.js"));
  const cfb=(wk,conf,dir="OVER",flags={})=>({lg:"cfb",wk,total:55.5,spread:-7,state:"post",hs:30,as:28,model:{dir,conf},
    flags:{dogimp10:false,lowlast:false,rankclash:false,unrfavfcs:false,...flags},dogImp:24,home:"AAA",away:"BBB",fav:"AAA",dog:"BBB"});
  const plays=g=>V.playsOf(g).filter(x=>x.lab.startsWith("OVER")||x.lab.startsWith("UNDER"));
  ok("55–58% model call in week 6 is a staked play", plays(cfb(6,56.5)).length===1);
  ok("the same call in week 7 is a lean, not a stake", plays(cfb(7,56.5)).length===0&&V.verdict(cfb(7,56.5)).tier==="lean"&&V.verdict(cfb(7,56.5)).dir==="OVER");
  ok("58%+ is still a play in week 6", plays(cfb(6,59.1,"UNDER")).length===1);
  ok("58%+ model-only call from week 7 is a lean, not a stake (2026-12-28)", plays(cfb(7,59.1,"UNDER")).length===0&&V.verdict(cfb(7,59.1,"UNDER")).tier==="lean"&&V.verdict(cfb(7,59.1,"UNDER")).dir==="UNDER");
  ok("a bowl game (week 16) 58%+ model call is a lean", plays(cfb(16,61,"UNDER")).length===0&&V.verdict(cfb(16,61,"UNDER")).tier==="lean");
  ok("dog-implied OVER backed by a 58%+ model OVER stays a play late", plays(cfb(11,59.1,"OVER",{dogimp10:true})).length===1&&V.verdict(cfb(11,59.1,"OVER",{dogimp10:true})).conf>=59);
  ok("NFL model 58%+ is not gated by the college rule", V.playsOf({...cfb(12,59.1,"UNDER"),lg:"nfl",flags:{windy:false,wet:false,bothunder:false}}).length===1);
  ok("no week on the game never gates", plays(cfb(undefined,56.5)).length===1);
  ok("dog-implied-<=10 OVER stays a play late in the season", plays(cfb(11,56.5,"OVER",{dogimp10:true})).length===1);
  ok("the late gate starts at week 7", V.LATE_WK===7);
}
console.log("\n— anytime-TD model: calibration constants, freshness, role collapse (offline) —");
{
  const TD=require(path.join(ROOT,"api/_td.js")), CAL=require(path.join(ROOT,"api/_tdcal.js"));
  const g=(ra,tg)=>({pts:24,pl:{A:{n:"Alpha",ra,tg,rtd:0,rctd:0,rec:0,xtd:0},B:{n:"Beta",ra:10,tg:3,rtd:0,rctd:0,rec:0,xtd:0}}});
  const lam=(hist,cal)=>{ const r=TD.teamLambdas(hist,24,.1,"cfb",new Set(),cal).find(x=>x.id==="A"); return r?r.lam:null; };
  const stable=[g(12,3),g(12,3),g(12,3),g(12,3),g(12,3),g(12,3)];
  const fell=[g(1,0),g(1,0),g(12,3),g(12,3),g(12,3),g(12,3)];
  // 2026-11-23: NFL and college share team codes (CIN = Bengals and Cincinnati Bearcats). A team's history must come from its own league.
  { const box=(lg,date,name)=>({lg,date,t:{CIN:{pts:20,pl:{[name]:{n:name,ra:10,tg:2,rtd:1,rctd:0,rec:1,xtd:0}}},XXX:{pts:10,pl:{}}}});
    const boxes=[box("cfb","2026-11-21T20:00Z","Bearcat"),box("nfl","2026-11-16T18:00Z","Bengal")];
    const hn=TD.teamHistory(boxes,"CIN",new Date("2026-11-24T01:00Z"),"nfl");
    ok("an NFL team's history holds no college game with the same team code", hn.length===1&&Object.values(hn[0].pl)[0].n==="Bengal", hn.map(T=>Object.values(T.pl)[0].n).join(","));
    let threw=false; try{ TD.teamHistory(boxes,"CIN",new Date()); }catch(e){ threw=true; }
    ok("teamHistory refuses a call without a league", threw); }
  ok("constants live in api/_tdcal.js and are sane", CAL.K_SHRINK>0&&CAL.K_SHRINK<1&&CAL.EDGE_CAP>CAL.MIN_RAW_EDGE, `k=${CAL.K_SHRINK}, cap=${CAL.EDGE_CAP*100} pts`);
  ok("a steady role is not zeroed", lam(stable,CAL)>0);
  ok("a role that collapsed in his last 2 games is zeroed", lam(fell,CAL)===0);
  ok("collapse rule off (ratio -1) leaves him on the board", lam(fell,{...CAL,COLLAPSE_RATIO:-1})>0);
  const was=[g(2,0),g(2,0),g(12,3),g(12,3),g(12,3),g(12,3)], rising=[g(12,3),g(12,3),g(2,0),g(2,0),g(2,0),g(2,0)];
  ok("recent games count more: a rising role scores higher with the boost than without",
     lam(rising,{...CAL,COLLAPSE_RATIO:-1})>lam(rising,{...CAL,COLLAPSE_RATIO:-1,RECENT_BOOST:1}));
  // 2026-11-23 held-out finding: a team's TDs do not grow 1:1 with the line's implied points (underdogs' top players
  // scored ~2x what the linear model gave them), and teams differ in TDs per point. Both live in _tdcal.js.
  { const lamAt=(imp,cal)=>{ const r=TD.teamLambdas(stable,imp,.1,"cfb",new Set(),{...cal,COLLAPSE_RATIO:-1}).find(x=>x.id==="A"); return r.lam; };
    ok("line dampening constants live in api/_tdcal.js and are sane", CAL.LINE_GAMMA>0&&CAL.LINE_GAMMA<1&&CAL.AVG_TEAM_PTS.nfl>15&&CAL.AVG_TEAM_PTS.cfb>15&&CAL.TEAM_K_POINTS>0, `gamma=${CAL.LINE_GAMMA}, avg pts ${CAL.AVG_TEAM_PTS&&CAL.AVG_TEAM_PTS.nfl}/${CAL.AVG_TEAM_PTS&&CAL.AVG_TEAM_PTS.cfb}, team-eff weight ${CAL.TEAM_K_POINTS} pts`);
    const flat={...CAL,LINE_GAMMA:1,TEAM_K_POINTS:1e12};   // the old model: linear in implied points, no team factor
    ok("old behaviour (gamma 1, no team factor): doubling implied points doubles a player's rate", Math.abs(lamAt(40,flat)/lamAt(20,flat)-2)<1e-9, `${(lamAt(40,flat)/lamAt(20,flat)).toFixed(4)}x`);
    const r=lamAt(40,CAL)/lamAt(20,CAL);
    ok("shipped model: doubling implied points raises a player's rate, but by less than 2x", r>1.1&&r<2-1e-6, `${r.toFixed(3)}x (gamma ${CAL.LINE_GAMMA}: expect ${Math.pow(2,CAL.LINE_GAMMA).toFixed(3)}x)`);
    ok("teamTDs(): at the league-average implied points a team gets k x average points", Math.abs(TD.teamTDs(CAL.AVG_TEAM_PTS.cfb,.1,"cfb")-.1*CAL.AVG_TEAM_PTS.cfb)<1e-9);
    ok("teamTDs(): a 10-pt team gets more TDs per point than a 35-pt team", TD.teamTDs(10,.1,"cfb")/10>TD.teamTDs(35,.1,"cfb")/35);
    const tm=(tds)=>({pts:24,pl:{A:{n:"Alpha",ra:12,tg:3,rtd:tds,rctd:0,rec:0,xtd:0}}});
    const eff=[1,2,3,4,5,6].map(()=>tm(3)), ineff=[1,2,3,4,5,6].map(()=>tm(0));        // 3 TDs on 24 pts a game vs none
    ok("teamEff(): a team that turns points into TDs more than the league does is above 1, one that doesn't is below 1", TD.teamEff(eff,.1,CAL)>1.1&&TD.teamEff(ineff,.1,CAL)<.6, `${TD.teamEff(eff,.1,CAL).toFixed(3)} / ${TD.teamEff(ineff,.1,CAL).toFixed(3)}`);
    ok("teamEff() is shrunk toward 1, not the raw ratio (raw would be 1.25/.1 = 12.5)", TD.teamEff(eff,.1,CAL)<CAL.TEAM_K_POINTS&&TD.teamEff(eff,.1,CAL)<2.5);
    ok("teamEff() is exactly 1 with the weight set huge, and with no history", Math.abs(TD.teamEff(eff,.1,{...CAL,TEAM_K_POINTS:1e12})-1)<1e-6&&TD.teamEff([],.1,CAL)===1);
    ok("teamLambdas() carries the team factor: an efficient team's top player is rated above an inefficient team's", TD.teamLambdas(eff,24,.1,"cfb",new Set(),{...CAL,COLLAPSE_RATIO:-1})[0].lam>TD.teamLambdas(ineff,24,.1,"cfb",new Set(),{...CAL,COLLAPSE_RATIO:-1})[0].lam);
    ok("Platt constants live in api/_tdcal.js and calib() uses them", Array.isArray(CAL.PLATT)&&CAL.PLATT.length===2&&Math.abs(TD.calib(.3)-1/(1+Math.exp(-(CAL.PLATT[0]+CAL.PLATT[1]*Math.log(.3/.7)))))<1e-12, `[${(CAL.PLATT||[]).join(", ")}]`); }
  ok("college TD plays are paper (not staked), NFL TD plays are staked (2026-12-28)", CAL.STAKED&&CAL.STAKED.nfl===true&&CAL.STAKED.cfb===false);
  const mkt=.2, model=.5, shown=mkt+CAL.K_SHRINK*(model-mkt);
  ok("shrink pulls a big model number back toward the price", shown>mkt&&shown<model&&Math.abs(shown-(mkt+CAL.K_SHRINK*(model-mkt)))<1e-9, `${model*100}% model vs ${mkt*100}% price → ${(shown*100).toFixed(1)}% shown`);
}

console.log("\n— season weeks: ESPN restarts week.number at 1 in the postseason (2026-12-28 fix) —");
{
  const {weeksFromScoreboard}=require(path.join(ROOT,"api/_espn.js"));
  const cal=(nReg,post)=>[{label:"Preseason",value:"1",entries:[{value:"1"}]},{label:"Regular Season",value:"2",entries:Array.from({length:nReg},(_,i)=>({value:String(i+1)}))},
    {label:"Postseason",value:"3",entries:post.map(v=>({value:String(v)}))}];
  const sb=(st,wk,nReg,post,year=2026)=>({week:{number:wk},season:{type:st,year},leagues:[{calendar:cal(nReg,post)}]});
  const key=r=>r.weeks.map(w=>`${w.st}:${w.wk}`).join(",");
  const bowls=weeksFromScoreboard(sb(3,1,15,[1,999]));
  ok("college bowl season keeps all 15 regular-season weeks (old code kept weeks 1–2)", bowls.weeks.filter(w=>w.st===2).length===15, key(bowls));
  ok("college bowl season adds the postseason weeks", bowls.weeks.some(w=>w.st===3&&w.wk===1)&&bowls.weeks.some(w=>w.st===3&&w.wk===999));
  ok("a bowl game counts as late season (week 16+), so week gates apply", bowls.weeks.find(w=>w.st===3).seasonWk===16);
  const mid=weeksFromScoreboard(sb(2,10,18,[1,2,3,5]));
  ok("mid-season: weeks 1..current+1, no postseason", key(mid)===Array.from({length:11},(_,i)=>`2:${i+1}`).join(","));
  const last=weeksFromScoreboard(sb(2,18,18,[1,2,3,5]));
  ok("NFL week 18: next slate is wild-card weekend (postseason week 1)", last.weeks.at(-1).st===3&&last.weeks.at(-1).wk===1&&last.weeks.filter(w=>w.st===2).length===18, key(last));
  const div=weeksFromScoreboard(sb(3,2,18,[1,2,3,5]));
  ok("NFL divisional round: all 18 weeks + wild card + divisional + next", div.weeks.filter(w=>w.st===3).map(w=>w.wk).join(",")==="1,2,3", key(div));
  ok("season year comes from ESPN, not a hard-coded 2026", weeksFromScoreboard(sb(2,1,15,[1],2027)).year===2027);
  ok("no calendar on the response falls back safely", weeksFromScoreboard({week:{number:4},season:{type:2,year:2026}}).weeks.length===5);
}

console.log("\n— postseason calendar 2026-27: no Pro Bowl week, Super Bowl = postseason week 4 —");
{
  const {weeksFromScoreboard}=require(path.join(ROOT,"api/_espn.js"));
  const cal=(nReg,post)=>[{label:"Regular Season",value:"2",entries:Array.from({length:nReg},(_,i)=>({value:String(i+1)}))},{label:"Postseason",value:"3",entries:post.map(v=>({value:String(v)}))}];
  const sb=(st,wk)=>({week:{number:wk},season:{type:st,year:2026},leagues:[{calendar:cal(18,[1,2,3,4])}]});
  const post=r=>r.weeks.filter(w=>w.st===3).map(w=>w.wk).join(",");
  ok("conference week also loads the Super Bowl slate", post(weeksFromScoreboard(sb(3,3)))==="1,2,3,4");
  ok("Super Bowl week keeps every playoff round (History grades them all)", post(weeksFromScoreboard(sb(3,4)))==="1,2,3,4"&&weeksFromScoreboard(sb(3,4)).weeks.filter(w=>w.st===2).length===18);
  ok("after the Super Bowl (offseason type 4) the whole season stays", post(weeksFromScoreboard(sb(4,1)))==="1,2,3,4");
}

console.log("\n— calls whose game left the Mon–Sun window before it went final (late Sunday, Super Bowl) —");
await (async()=>{
  const {gradeOrphans}=require(path.join(ROOT,"api/_orphans.js"));
  const now=Date.UTC(2027,1,15,12), kick=Date.UTC(2027,1,14,23,30);
  const sum=(hs,as,state="post")=>({header:{competitions:[{status:{type:{state,completed:state==="post",name:"STATUS_FINAL"}},competitors:[{homeAway:"home",score:String(hs)},{homeAway:"away",score:String(as)}]}]}});
  const recs=[
    {gameId:"1",lg:"nfl",type:"total",dir:"UNDER",lineTotal:47.5,kickoff:kick,graded:false,homeAb:"H",awayAb:"A"},
    {gameId:"1",lg:"nfl",type:"spread",dir:"A",lineSpread:-4.5,kickoff:kick,graded:false,homeAb:"H",awayAb:"A"},
    {gameId:"2",lg:"nfl",type:"total",dir:"OVER",lineTotal:40,kickoff:now-36e5,graded:false},          // kicked off 1 h ago: not due
    {gameId:"3",lg:"cfb",type:"total",dir:"OVER",lineTotal:50,kickoff:kick,graded:false},             // not final yet
    {gameId:"4",lg:"nfl",type:"total",dir:"OVER",lineTotal:40,kickoff:kick,graded:true,result:"loss"}];
  const calls=[];
  const o=await gradeOrphans(recs,{now,fetch1:async u=>{ calls.push(u); return /event=1/.test(u)?sum(24,20):/event=3/.test(u)?sum(0,0,"in"):null; }});
  ok("a final Super Bowl call outside the window gets graded (44 < 47.5 → UNDER wins)", recs[0].graded&&recs[0].result==="win"&&recs[0].finalHome===24);
  ok("the spread call on the same game is graded the board's way (H 24–20 at H −4.5 → A covers)", recs[1].result==="win");
  ok("games not yet 4 h past kickoff, or not final, stay open", !recs[2].graded&&!recs[3].graded);
  ok("already-graded calls are never touched and each game is fetched once", recs[4].result==="loss"&&calls.length===2&&o.graded.length===2, calls.join(" "));
})();

console.log("\n— college model % is shown calibrated (display only) —");
{
  const V=require(path.join(ROOT,"verdict.js"));
  ok("college raw 60% shows 54%, NFL 60% stays 60%", V.calConf("cfb",60)===54&&V.calConf("nfl",60)===60&&V.calConf("cfb",62.9)===55.2);
  const g={lg:"cfb",wk:16,post:true,neutral:true,total:61.5,spread:-1.5,home:"H",away:"A",indoor:false,weather:null,model:{dir:"UNDER",conf:62.9},
    flags:{bothunder:false,windy:false,wet:false,dogimp10:false,unrfavfcs:false,lowlast:false,rankclash:false},rest:{}};
  const v=V.verdict(g);
  ok("the rules still read the raw number (62.9% raw late-season college = lean, conf 62.9)", v.tier==="lean"&&v.conf===62.9);
  ok("the why text quotes the calibrated % first", /55\.2% after calibration \(raw 62\.9%\)/.test(v.why.join(" ")));
}

console.log("\n— postseason rules (reports/postseason/RESULTS.md) —");
{
  const V=require(path.join(ROOT,"verdict.js"));
  const base=(o={})=>({lg:"nfl",wk:10,post:false,total:44.5,spread:-3,home:"H",away:"A",indoor:false,openSpread:-3,weather:null,model:{dir:"OVER",conf:59},
    flags:{bothunder:false,windy:false,wet:false,dogimp10:false,unrfavfcs:false,lowlast:false,rankclash:false},rest:{home:7,away:7},...o});
  ok("regular season: NFL model 59% is a $5 play", V.playsOf(base()).length===1&&V.playsOf(base())[0].amt===5);
  ok("NFL week 18: the same call is a lean, not staked", V.playsOf(base({wk:18})).length===0&&V.verdict(base({wk:18})).tier==="lean");
  ok("NFL playoffs: model 59% is a lean (stricter totals)", V.playsOf(base({wk:19,post:true})).length===0);
  ok("NFL playoffs: model 61% is still a $5 play", V.playsOf(base({wk:19,post:true,model:{dir:"OVER",conf:61}})).length===1);
  ok("NFL playoffs: both-last-under + model 57% is a lean", V.playsOf(base({wk:20,post:true,model:{dir:"OVER",conf:57},flags:{...base().flags,bothunder:true}})).length===0);
  ok("NFL playoffs: underdog side lean, never staked", (V.verdict(base({wk:19,post:true,model:{dir:"OVER",conf:52}})).side||{}).team==="A");
  const bowl=(o={})=>base({lg:"cfb",wk:16,post:true,neutral:true,model:{dir:"UNDER",conf:53},dogImp:20,...o});
  ok("dome bowl: OVER lean, not staked", V.verdict(bowl({indoor:true})).tier==="lean"&&V.verdict(bowl({indoor:true})).dir==="OVER"&&V.playsOf(bowl({indoor:true})).length===0);
  ok("bowl with a 3-pt spread move: fade-the-move side lean", (()=>{ const v=V.verdict(bowl({spread:-6,openSpread:-3})); return v.side&&v.side.team==="A"&&v.side.line===6&&v.side.tier==="lean"; })());
  ok("bowl: context notes (layoff, opt-outs, neutral site) are attached", V.verdict(bowl({rest:{home:30,away:28}})).notes.length>=3);
  ok("bowl: the FCS-favorite side rule never fires", V.playsOf(bowl({spread:-24,flags:{...base().flags,unrfavfcs:true}})).length===0);
}

console.log("\n— NFL backup-QB lean (api/_qb.js, edge-research notes/tests/2027-01-01-nfl-backup-qb-*) —");
{
  const Q=require(path.join(ROOT,"api/_qb.js")), V=require(path.join(ROOT,"verdict.js"));
  const box=(h,a)=>({boxscore:{players:[{team:{abbreviation:"H"},statistics:[{name:"passing",athletes:h.map(([id,att])=>({athlete:{id},stats:[`${att-5}/${att}`]}))}]},
    {team:{abbreviation:"A"},statistics:[{name:"passing",athletes:a.map(([id,att])=>({athlete:{id},stats:[`${att-5}/${att}`]}))}]}]}});
  ok("passers parse from the box score; starter = most attempts", Q.starterOf(Q.parsePassers(box([["1",30],["2",6]],[["9",20]])).H)==="1");
  ok("usual starter = most earlier starts, ties to the most recent, needs 2+ games", Q.usualStarter(["1","2","1"])==="1"&&Q.usualStarter(["1","2"])==="2"&&Q.usualStarter(["1"])===null);
  const inj={injuries:[{team:{abbreviation:"H"},injuries:[{athlete:{id:"1",displayName:"Star QB",position:{abbreviation:"QB"}},status:"Injured Reserve"},
    {athlete:{id:"3",displayName:"WR Guy",position:{abbreviation:"WR"}},status:"Out"}]},{team:{abbreviation:"A"},injuries:[{athlete:{id:"9",displayName:"Q Able",position:{abbreviation:"QB"}},status:"Questionable"}]}]};
  const om=Q.qbOut(inj);
  ok("injury report keeps QBs Out/Doubtful/IR/Suspended only (not Questionable, not other positions)", om.H&&om.H["1"]&&!om.H["3"]&&!om.A);
  const qb={g1:Q.parsePassers(box([["1",30]],[["9",30]])),g2:Q.parsePassers(box([["1",30]],[["9",30]])),g3:Q.parsePassers(box([["2",30]],[["9",30]]))};
  const g={home:"H",away:"A"}, past={H:[{id:"g1"},{id:"g2"},{id:"g3"}],A:[{id:"g1"},{id:"g2"},{id:"g3"}]};
  const fl=Q.backupFlags(g,past,qb,om);
  ok("flag fires when the usual starter is listed out (and only for that team)", fl.length===1&&fl[0].team==="H"&&fl[0].n==="Star QB");
  ok("a missing box score in the team's history = unknown, no flag", Q.backupFlags(g,{H:[{id:"g1"},{id:"gX"}]},qb,om).length===0);
  ok("a team with only 1 earlier game = unknown, no flag", Q.backupFlags(g,{H:[{id:"g1"}]},qb,om).length===0);
  const base=(o={})=>({lg:"nfl",wk:10,post:false,total:41.5,spread:-3,home:"H",away:"A",indoor:false,openSpread:-3,weather:null,model:{dir:"UNDER",conf:52},
    flags:{bothunder:false,windy:false,wet:false,dogimp10:false,unrfavfcs:false,lowlast:false,rankclash:false,backupqb:true},backupQB:[{team:"H",n:"Star QB",status:"Out"}],rest:{home:7,away:7},...o});
  const v=V.verdict(base());
  ok("backup QB alone: OVER lean, never staked", v.tier==="lean"&&v.dir==="OVER"&&V.playsOf(base()).length===0&&/Backup QB/.test(v.why.join(" ")));
  ok("backup QB never overrides a kept rule (NFL model 59% UNDER stays a $5 UNDER play, note attached)", (()=>{ const b=base({model:{dir:"UNDER",conf:59}}), p=V.playsOf(b); return p.length===1&&p[0].v.dir==="UNDER"&&p[0].amt===5&&/Backup QB/.test(V.verdict(b).why.join(" ")); })());
  ok("no flag = no backup-QB lean", V.verdict(base({flags:{...base().flags,backupqb:false}})).tier==="none");
  ok("college games never get it", (()=>{ const v2=V.verdict(base({lg:"cfb",model:{dir:"UNDER",conf:52},dogImp:20})); return !/Backup QB/.test((v2.why||[]).join(" ")); })());
}

console.log("\n— words (docs/GLOSSARY.md is the single source the UI reads via words.js) —");
{
  const T=require(path.join(ROOT,"words.js")), G=fs.readFileSync(path.join(ROOT,"docs/GLOSSARY.md"),"utf8");
  const row=(a,b)=>G.includes(`| ${a} | ${b} |`);
  ok("every view (main and More) is in the glossary with its title", T.tabs.concat(T.more).every(t=>G.includes(`| ${t.label} | ${t.title} |`)), T.tabs.concat(T.more).filter(t=>!G.includes(`| ${t.label} | ${t.title} |`)).map(t=>t.label).join(","));
  ok("the time groups are in the glossary", Object.values(T.groups).every(x=>G.includes(`**${x}**`)));
  ok("every tier label and meaning matches the glossary", Object.keys(T.tier).every(k=>row(T.tier[k],T.tierWhy[k])), Object.keys(T.tier).filter(k=>!row(T.tier[k],T.tierWhy[k])).join(","));
  ok("every number label is in the glossary", Object.values(T.num).every(n=>G.includes(`| ${n} |`)));
  ok("parlay maker and tracker keep distinct names", G.includes(`| ${T.parlayMaker} |`)&&G.includes(`| ${T.parlayTracker} |`));
  const pages=["index.html","power.html","picks.html","board.html"].map(f=>fs.readFileSync(path.join(ROOT,f),"utf8"));
  ok("every page title reads 'Edge · …'", pages.every(h=>/<title>Edge · [^<]+<\/title>/.test(h)));
  const uicss=fs.readFileSync(path.join(ROOT,"ui.css"),"utf8");
  ok("every page with the More menu hides it until tapped ([hidden] rule present)", ["index.html","power.html","picks.html"].every(f=>{ const h=fs.readFileSync(path.join(ROOT,f),"utf8"); return /\[hidden\]\{display:none!important\}/.test(h)||(/href="\/ui\.css"/.test(h)&&/\[hidden\]\{display:none!important\}/.test(uicss)); }));
  ok("one honesty sentence on every betting page (index, picks, board)", [pages[0]+fs.readFileSync(path.join(ROOT,"app.js"),"utf8"),pages[2],pages[3]].every(h=>h.includes(T.honest)||h.includes("TERMS.honest")));
  const appjs=fs.readFileSync(path.join(ROOT,"app.js"),"utf8");
  ok("index and power build their tab bar from words.js", appjs.includes("TERMS.navHtml(")&&pages[1].includes("TERMS.navHtml("));
  ok("old links redirect (tonight, today, td, tds, poll → Plays; hist, history → Results)", ["tonight","today","td","tds","poll"].every(h=>new RegExp(h+':"plays"').test(appjs))&&["hist","history"].every(h=>new RegExp(h+':"results"').test(appjs)));
  const cardjs=fs.readFileSync(path.join(ROOT,"card.js"),"utf8"), picksH=fs.readFileSync(path.join(ROOT,"picks.html"),"utf8");
  ok("one card component (card.js) draws Plays, Results and Picks", (cardjs.match(/function cardHtml\(/g)||[]).length===1&&!/function cardHtml\(/.test(appjs+picksH)
    &&/rows\.slice\(0,n\)\.map\(cardHtml\)/.test(appjs)&&/cardHtml\(/.test(picksH)&&/src="\/card\.js"/.test(picksH));
  ok("every page uses the shared ui.css and tab bar (index, power, picks, board)", pages.every(h=>/href="\/ui\.css"/.test(h))&&pages[3].includes("TERMS.navHtml(")&&pages[1].includes('src="/card.js"')&&!/--glass:/.test(pages[1]));
  { const vj=JSON.parse(fs.readFileSync(path.join(ROOT,"vercel.json"),"utf8")), rr=(vj.redirects||[]).concat(vj.rewrites||[]);
    ok("old short links (/pro, /poll) point at a page that exists under cleanUrls", ["/pro","/poll"].every(src=>{ const r=rr.find(x=>x.source===src); return r&&!/\.html$/.test(r.destination)&&fs.existsSync(path.join(ROOT,r.destination+".html")); })); }
  { const ctx={TERMS:require(path.join(ROOT,"words.js"))}; vm.createContext(ctx); vm.runInContext(cardjs+";this.evtShort=evtShort;",ctx);
    const cases={"Old El Paso Sun Bowl":"Sun Bowl","Liberty Mutual Music City Bowl":"Music City Bowl","Snoop Dogg Arizona Bowl":"Arizona Bowl","College Football Playoff Quarterfinal at the Rose Bowl Game Pres. by Prudential":"CFP quarterfinal · Rose Bowl","College Football Playoff Quarterfinal at the Vrbo Fiesta Bowl":"CFP quarterfinal · Fiesta Bowl","AFC Wild Card Playoffs":"AFC Wild Card"};
    const bad=Object.entries(cases).filter(([k,v])=>ctx.evtShort(k)!==v);
    ok("bowl and playoff names drop the sponsor (Sun Bowl, not Paso Sun Bowl)", !bad.length, bad.map(([k])=>`${k} → ${ctx.evtShort(k)}`).join("; ")); }
  ok("index's before-paint Results subtitle matches words.js", pages[0].includes(`textContent="${T.tabs[1].sub}"`));
  { const m=/const NFL_CITY=(\{[^}]+\})/.exec(appjs); const C=m?Function("return "+m[1])():{};
    ok("search knows all 32 NFL cities (\"kansas city\", \"miami\" find the Chiefs and Dolphins)", Object.keys(C).length===32&&/kansas city/i.test(C.KC)&&/miami/i.test(C.MIA)&&/NFL_CITY\[r\.home\]/.test(appjs)); }
  ok("/tonight (the Sep 6 ticket tracker) redirects to Plays instead of serving a stale page", (JSON.parse(fs.readFileSync(path.join(ROOT,"vercel.json"),"utf8")).redirects||[]).some(r=>r.source==="/tonight"&&r.destination==="/#plays"));
  ok("lean and unrated cards label the books' number, not 'chance' and 'edge'", /own:o\.p!=null/.test(cardjs)&&/r\.own\?TN\.chance:TN\.books/.test(cardjs)&&/r\.own\?TN\.edge:TN\.gap/.test(cardjs));
}

{ const AR=require(path.join(ROOT,"api/_archive.js")), t0=Date.parse("2026-12-31T12:00Z");
  ok("archive seasons: a Jan playoff game belongs to the previous season", AR.season("2027-01-10T18:00Z")===2026&&AR.season("2026-09-10T00:20Z")===2026);
  const g={id:"1",lg:"nfl",date:"2026-12-31T20:00Z",state:"pre",away:"BUF",home:"NE",indoor:false,venue:"Gillette",
    dk:{total:{line:41.5,open:44},spread:{home:3,open:2.5},ml:{openHome:120,openAway:-140}},weather:{temp:30,gust:24,precip:1.2,text:"x"},
    injuries:[{team:"NE",n:"A QB",pos:"QB",status:"Out"},{team:"NE",n:"A WR",pos:"WR",status:"Out"},{team:"BUF",n:"B QB",pos:"QB",status:"Questionable"}]};
  const L={date:g.date,snaps:[{t:t0,s:"pre",dk:[44],fd:[44.5]},{t:t0+36e5,s:"pre",dk:[41.5],fd:[42]},{t:t0+9*36e5,s:"in",dk:[38],fd:[38]}]};
  AR.noteGame(L,g,t0); AR.noteGame(L,{...g,weather:{temp:28,gust:30,precip:2}},t0+36e5); AR.noteGame(L,{...g,state:"in",weather:{gust:5}},t0+9*36e5);
  const r=AR.archiveRecord("1",L);
  ok("archive keeps the first and last pre-kickoff prices (not the in-game one)", r.open.dk[0]===44&&r.close.dk[0]===41.5&&r.close.fd[0]===42);
  ok("archive keeps forecast weather at first sight and at the close, ignoring in-game updates", r.wxFirst.gust===24&&r.wxClose.gust===30&&r.dkOpen.total===44);
  ok("archive lists only QBs who are Out/Doubtful", r.qbOut.length===1&&/NE:A QB:Out/.test(r.qbOut[0]));
  const H={"1":L,"2":{date:"2027-01-02T20:00Z",snaps:[{t:t0,s:"pre"}]},"3":{date:"2026-12-30T20:00Z",snaps:[{t:t0,s:"pre"}],arch:1}};
  const due=AR.dueBySeason(H,t0+9*36e5);
  ok("only kicked-off, not-yet-archived games are due", JSON.stringify(due)==='{"2026":["1"]}');
  // ESPN still says "pre" 15 min after the scheduled kickoff while the books post in-game prices: not the close
  const ko=Date.parse(g.date), L2={date:g.date,snaps:[{t:ko-36e5,s:"pre",dk:[44],fd:[44]},{t:ko-6e5,s:"pre",dk:[43.5],fd:[43]},{t:ko+9e5,s:"pre",dk:[50.5],fd:[60.5]}]};
  AR.noteGame(L2,g,ko-6e5); AR.noteGame(L2,{...g,weather:{temp:20,gust:2,precip:0}},ko+9e5);
  const r2=AR.archiveRecord("2",L2);
  ok("archive close ignores 'pre' snapshots taken after the scheduled kickoff (in-game prices)", r2.close.dk[0]===43.5&&r2.close.fd[0]===43&&r2.close.t===ko-6e5&&r2.close.lastSeen===ko-6e5&&r2.wxClose.gust===24);
  const H2={"a":{date:"2026-12-30T20:00Z",snaps:[{t:t0-2*864e5,s:"pre"}],arch:1},"b":{date:"2026-12-30T20:00Z",snaps:[{t:t0-2*864e5,s:"pre"}],arch:AR.ARCH_V}};
  ok("games archived by v1 are re-archived once with the fixed close", JSON.stringify(AR.dueBySeason(H2,t0))==='{"2026":["a"]}'); }
console.log(`\n${pass} passed, ${fail} failed\n`);
process.exit(fail?1:0);
})().catch(e=>{ console.error("harness error:",e); process.exit(1); });
