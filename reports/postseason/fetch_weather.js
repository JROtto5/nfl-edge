// Kickoff weather for every finished postseason game (college bowls/CFP, NFL playoffs) in the replay files.
// ESPN summary -> venue city/state/indoor; Open-Meteo geocoding + archive (free, no key) -> max gust/wind,
// precip sum and mean temp over kickoff..+3h. Output: $EDGE_DATA/post_weather.json. Run on the lab server.
const fs=require("fs"),path=require("path");
const DATA=process.env.EDGE_DATA||path.join(require("os").homedir(),".cache/edge-review");
const SITE={nfl:"https://site.api.espn.com/apis/site/v2/sports/football/nfl",cfb:"https://site.api.espn.com/apis/site/v2/sports/football/college-football"};
const OUT=path.join(DATA,"post_weather.json");
const out=fs.existsSync(OUT)?JSON.parse(fs.readFileSync(OUT,"utf8")):{};
const j=async u=>{ for(let i=0;i<3;i++){ try{ const r=await fetch(u); if(r.ok) return await r.json(); }catch(e){} await new Promise(r=>setTimeout(r,800)); } return null; };
const geo={};
(async()=>{
  const games=["games_2023.json","games_2024.json","games_2025.json","games.json"].flatMap(f=>JSON.parse(fs.readFileSync(path.join(DATA,f),"utf8")).games)
    .filter(g=>g.post&&g.state==="post"&&g.home!=="NFC"&&g.away!=="AFC"&&g.home!=="AFC");
  let n=0;
  for(const g of games){ if(out[g.id]) continue;
    const s=await j(`${SITE[g.lg]}/summary?event=${g.id}`); const v=((s||{}).gameInfo||{}).venue||{}; const a=v.address||{};
    const rec={city:a.city||null,state:a.state||null,country:a.country||null,venue:v.fullName||null,indoor:!!v.indoor||!!g.indoor,
      note:((((s||{}).header||{}).competitions||[])[0]?.notes||[])[0]?.headline||null};
    if(!rec.indoor&&rec.city){
      const key=`${rec.city}|${rec.state||rec.country||""}`;
      if(!(key in geo)){ const r=await j(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(rec.city)}&count=10&country=${rec.country&&rec.country!=="USA"?"":"US"}`);
        const c=((r||{}).results||[]).find(x=>!rec.state||x.admin1===rec.state||(x.admin1||"").startsWith(rec.state))||((r||{}).results||[])[0]; geo[key]=c?{lat:c.latitude,lon:c.longitude}:null; }
      const c=geo[key];
      if(c){ const d=g.date.slice(0,10), d2=new Date(new Date(g.date).getTime()+864e5).toISOString().slice(0,10);
        const w=await j(`https://archive-api.open-meteo.com/v1/archive?latitude=${c.lat}&longitude=${c.lon}&start_date=${d}&end_date=${d2}&hourly=temperature_2m,precipitation,wind_speed_10m,wind_gusts_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=GMT`);
        const H=(w||{}).hourly; if(H){ const t0=new Date(g.date).getTime(); const idx=H.time.map((t,i)=>[new Date(t+"Z").getTime(),i]).filter(([t])=>t>=t0-36e5&&t<=t0+3*36e5).map(x=>x[1]);
          const pick=k=>idx.map(i=>H[k][i]).filter(x=>x!=null);
          rec.gust=Math.max(...pick("wind_gusts_10m"),0); rec.wind=Math.max(...pick("wind_speed_10m"),0);
          rec.precip=Math.round(pick("precipitation").reduce((a,b)=>a+b,0)*10)/10; const T=pick("temperature_2m"); rec.temp=T.length?Math.round(T.reduce((a,b)=>a+b,0)/T.length):null; } } }
    out[g.id]=rec; if(++n%20===0){ fs.writeFileSync(OUT,JSON.stringify(out)); console.log(n); }
  }
  fs.writeFileSync(OUT,JSON.stringify(out)); console.log("done",Object.keys(out).length,"games",games.length);
})();
