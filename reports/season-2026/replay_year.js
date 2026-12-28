// Replay verdict.js over a past season Y (all regular + postseason weeks), local blob stub, no prod writes.
const path=require("path"),fs=require("fs");
const ROOT=process.argv[2], Y=Number(process.argv[3]), OUT=process.argv[4];
const DATA=process.env.EDGE_DATA||path.join(require("os").homedir(),".cache/edge-review"); const BLOB=path.join(DATA,"blob"); fs.mkdirSync(BLOB,{recursive:true});
const storePath=require.resolve(path.join(ROOT,"api/_store.js"));
require.cache[storePath]={id:storePath,filename:storePath,loaded:true,exports:{
  readJSON:async p=>{ const f=path.join(BLOB,`y${Y}__`+p.replace(/\//g,"__")); return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,"utf8")):null; },
  writeJSON:async (p,o)=>{ fs.writeFileSync(path.join(BLOB,`y${Y}__`+p.replace(/\//g,"__")),JSON.stringify(o)); return "local"; }}};
const E=require(path.join(ROOT,"api/_espn.js"));
const real=E.fetchOne;
const espnPath=require.resolve(path.join(ROOT,"api/_espn.js"));
const fake=async u=>{
  if(/scoreboard\?limit=1/.test(u)){ const d=await real(u.replace("limit=1",`dates=${Y}&seasontype=2&week=1&limit=1`)); return {...d,week:{number:99},season:{type:4,year:Y}}; }
  return real(u);
};
E.fetchOne=fake; E.seasonWeeks=async u=>E.weeksFromScoreboard(await fake(u));
const {scan}=require(path.join(ROOT,"api/_scan.js"));
const V=require(path.join(ROOT,"verdict.js"));
(async()=>{
  const d=await scan({past:true});
  d.games.forEach(g=>{ if(!g.noLine){ const v=V.verdict(g); g.verdict={tier:v.tier,dir:v.dir||null,conf:v.conf||null,side:v.side||null}; g.plays=V.playsOf(g).map(x=>({lab:x.lab,conf:x.conf,amt:x.amt,price:x.price,r:x.r,kind:x.v.side&&x.lab.startsWith(x.v.side.team)?"side":"total"})); } });
  fs.writeFileSync(OUT,JSON.stringify(d)); console.log(Y,"games",d.games.length,"withLine",d.games.filter(g=>!g.noLine).length,"ms",d.ms);
})();
