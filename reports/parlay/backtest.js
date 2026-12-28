// Parlay back-test: every 2-, 3- and 4-leg combination of STAKED plays on the same ET day (different games only),
// priced as the product of each leg's real posted price (plays with no posted price are left out: no -110 guesses).
// Compared with the same legs bet as singles. Also measures how correlated same-day legs are, and how an anytime-TD
// play correlates with its own game's total (2026 TD log).
// node reports/parlay/backtest.js verdict.js   (EDGE_DATA = replay dir; run on ax1)
const fs=require("fs"),path=require("path"); const V=require(path.resolve(process.argv[2]||"verdict.js"));
const D=process.env.EDGE_DATA||path.join(require("os").homedir(),".cache/edge-review");
const dec=a=>a>0?1+a/100:1+100/Math.abs(a);
const files={2023:"games_2023.json",2024:"games_2024.json",2025:"games_2025.json",2026:"games.json"};
const day=t=>new Date(new Date(t).getTime()-5*36e5).toISOString().slice(0,10);
function combos(a,k,start=0,cur=[],out=[]){ if(cur.length===k){ out.push(cur.slice()); return out; } for(let i=start;i<a.length;i++){ if(cur.some(x=>x.gid===a[i].gid)) continue; cur.push(a[i]); combos(a,k,i+1,cur,out); cur.pop(); } return out; }
const res={}; const GAMES={};
for(const [y,f] of Object.entries(files)){
  const G=JSON.parse(fs.readFileSync(path.join(D,f),"utf8")).games.filter(g=>!g.noLine&&g.state==="post");
  G.forEach(g=>{ GAMES[g.id]=g; });
  const P=G.flatMap(g=>V.playsOf(g).filter(x=>(x.r==="win"||x.r==="loss")&&x.price!=null).map(x=>({gid:g.id,lg:g.lg,date:g.date,win:x.r==="win",d:dec(x.price),rule:x.rule})));
  const byDay={}; P.forEach(p=>{ (byDay[day(p.date)]=byDay[day(p.date)]||[]).push(p); });
  const seg=(k,fwd)=>{ let n=0,w=0,staked=0,ret=0,pairs=0,both=0,pa=0,pb=0;
    Object.entries(byDay).forEach(([dd,L])=>{ if(y==="2026"&&fwd!==(dd>="2026-09-28")) return;
      if(k===1){ L.forEach(p=>{ n++; staked++; if(p.win){ w++; ret+=p.d; } }); return; }
      let C=combos(L,k); if(C.length>3000) C=C.filter((_,i)=>i%Math.ceil(C.length/3000)===0);   // sample very big days evenly
      const wt=1/C.length*Math.min(C.length,L.length);   // each day counts about as much as its singles do
      C.forEach(c=>{ n+=wt; staked+=wt; if(c.every(x=>x.win)){ w+=wt; ret+=wt*c.reduce((a,x)=>a*x.d,1); } });
      if(k===2) C.forEach(c=>{ pairs++; both+=c[0].win&&c[1].win?1:0; pa+=c[0].win?1:0; pb+=c[1].win?1:0; }); });
    return {n:Math.round(n),hit:n?w/n:0,roi:staked?(ret-staked)/staked:0,corr:k===2&&pairs?{pairs,joint:both/pairs,indep:(pa/pairs)*(pb/pairs)}:null}; };
  const segs=y==="2026"?{"2026 tuned (≤9/27)":false,"2026 forward (>9/27)":true}:{[y+" (in-sample)"]:null};
  for(const [lab,fwd] of Object.entries(segs)){ res[lab]={}; for(const k of [1,2,3,4]) res[lab][k]=seg(k,fwd); }
}
console.log("| season | legs | combos (day-weighted) | all legs hit | ROI | same-day pair: joint hit vs independent |\n|---|---|---|---|---|---|");
for(const [lab,r] of Object.entries(res)) for(const k of [1,2,3,4]){ const x=r[k]; console.log(`| ${lab} | ${k===1?"single":k} | ${x.n} | ${(100*x.hit).toFixed(1)}% | ${(100*x.roi>=0?"+":"")}${(100*x.roi).toFixed(1)}% | ${x.corr?`${(100*x.corr.joint).toFixed(1)}% vs ${(100*x.corr.indep).toFixed(1)}% (${x.corr.pairs} pairs)`:""} |`); }
// TD play vs its own game's total
const tl=JSON.parse(fs.readFileSync(path.join(D,"tdlog.json"),"utf8")).plays||{};
const T=Object.values(tl).filter(r=>(r.result==="win"||r.result==="loss")&&GAMES[r.gid]&&GAMES[r.gid].total!=null);
for(const lg of ["nfl","cfb"]){ const L=T.filter(r=>r.lg===lg); const ov=L.filter(r=>{ const g=GAMES[r.gid]; return g.hs+g.as>g.total; }), un=L.filter(r=>{ const g=GAMES[r.gid]; return g.hs+g.as<g.total; });
  const h=a=>a.length?(100*a.filter(r=>r.result==="win").length/a.length).toFixed(1)+"% of "+a.length:"—";
  console.log(`\nTD plays (${lg}) when their game went OVER: ${h(ov)}; UNDER: ${h(un)}; all: ${h(L)}`); }
