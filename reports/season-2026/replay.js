// Offline replay of /api/applog on a given checkout, with Vercel Blob replaced by a local dir (no prod writes).
const path=require("path"),fs=require("fs");
const ROOT=process.argv[2]||path.join(process.env.HOME,"nfl-edge");
const DATA=process.env.EDGE_DATA||path.join(require("os").homedir(),".cache/edge-review"); const BLOB=path.join(DATA,"blob"); fs.mkdirSync(BLOB,{recursive:true});
const storePath=require.resolve(path.join(ROOT,"api/_store.js"));
require.cache[storePath]={id:storePath,filename:storePath,loaded:true,exports:{
  readJSON:async p=>{ const f=path.join(BLOB,p.replace(/\//g,"__")); return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,"utf8")):null; },
  writeJSON:async (p,o)=>{ fs.writeFileSync(path.join(BLOB,p.replace(/\//g,"__")),JSON.stringify(o)); return "local"; }}};
const {scan}=require(path.join(ROOT,"api/_scan.js"));
const V=require(path.join(ROOT,"verdict.js"));
(async()=>{
  const d=await scan({past:true});
  const out=process.argv[3]||path.join(DATA,"games.json");
  // keep each game with its verdict so the review can slice any way
  d.games.forEach(g=>{ if(!g.noLine){ const v=V.verdict(g); g.verdict={tier:v.tier,dir:v.dir||null,conf:v.conf||null,side:v.side||null}; g.plays=V.playsOf(g).map(x=>({lab:x.lab,conf:x.conf,amt:x.amt,price:x.price,r:x.r,kind:x.v.side&&x.lab.startsWith(x.v.side.team)?"side":"total"})); } });
  fs.writeFileSync(out,JSON.stringify(d));
  console.log("games",d.games.length,"withLine",d.games.filter(g=>!g.noLine).length,"ms",d.ms);
})();
