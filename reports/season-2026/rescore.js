// Re-apply a verdict.js to saved replays (same games/features), report staked plays per season.
const fs=require("fs"),path=require("path");
const V=require(path.resolve(process.argv[2]));
const files={2023:"games_2023.json",2024:"games_2024.json",2025:"games_2025.json",2026:"games.json"};
const win=p=>{ const pr=p.price==null?-110:p.price; return p.amt*(pr<0?100/Math.abs(pr):pr/100); };
for(const [y,f] of Object.entries(files)){
  const d=JSON.parse(fs.readFileSync(path.join(process.env.EDGE_DATA||path.join(require("os").homedir(),".cache/edge-review"),f)));
  const P=d.games.filter(g=>!g.noLine&&g.state==="post").flatMap(g=>V.playsOf(g).map(x=>({...x,lg:g.lg,date:g.date})));
  const s=(rs)=>{ const w=rs.filter(x=>x.r==="win").length,l=rs.filter(x=>x.r==="loss").length; const pl=rs.reduce((a,x)=>a+(x.r==="win"?win(x):x.r==="loss"?-x.amt:0),0); const st=rs.reduce((a,x)=>a+x.amt,0); return `${w}-${l} ${(100*w/Math.max(1,w+l)).toFixed(1)}% $${pl.toFixed(0)} on $${st} (ROI ${(100*pl/Math.max(1,st)).toFixed(1)}%)`; };
  const fwd=P.filter(x=>x.date>="2026-09-28");
  console.log(y,"all",s(P),"| cfb",s(P.filter(x=>x.lg==="cfb")),"| nfl",s(P.filter(x=>x.lg==="nfl")),y==="2026"?"| fwd>9/27 "+s(fwd):"");
}
