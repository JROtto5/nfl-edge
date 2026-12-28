// Re-run a verdict.js over the saved replays; write {gameId: [{rule,r,price,amt}]} for backtest.py.
// node reports/postseason/plays_now.js <verdict.js> > $EDGE_DATA/plays_now.json
const fs=require("fs"),path=require("path"); const V=require(path.resolve(process.argv[2]||"verdict.js"));
const D=process.env.EDGE_DATA||path.join(require("os").homedir(),".cache/edge-review"); const out={};
["games_2023.json","games_2024.json","games_2025.json","games.json"].forEach(f=>JSON.parse(fs.readFileSync(path.join(D,f),"utf8")).games
  .filter(g=>!g.noLine&&g.state==="post").forEach(g=>{ out[g.id]=V.playsOf(g).map(x=>({rule:x.rule,r:x.r,price:x.price,amt:x.amt,lab:x.lab})); }));
process.stdout.write(JSON.stringify(out));
