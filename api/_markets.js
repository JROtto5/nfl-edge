/* Every market we can actually price for games today and tonight (and through the next ~30 h):
   - DraftKings (via ESPN's odds feed): spread, total, moneyline, with the opening numbers;
   - FanDuel (its public sportsbook feed): spread, total, moneyline, and player over/under props (passing,
     rushing, receiving) for NFL games;
   - ESPN game summary: injuries (Out / Doubtful / Questionable, with positions, so QB status is visible) and weather.
   Nothing here is a model. The Tonight view puts our numbers next to these prices. Only two books are covered; the
   page says so instead of pretending to shop the whole market. */
const {fetchOne}=require("./_espn.js"); const {readJSON}=require("./_store.js");
const SITE={nfl:"https://site.api.espn.com/apis/site/v2/sports/football/nfl",cfb:"https://site.api.espn.com/apis/site/v2/sports/football/college-football"};
const CORE={nfl:"https://sports.core.api.espn.com/v2/sports/football/leagues/nfl",cfb:"https://sports.core.api.espn.com/v2/sports/football/leagues/college-football"};
const FD={nfl:"nfl",cfb:"ncaaf"}, AK="FhMFpcPWXMeyZxOx", FDB="https://sbapi.nj.sportsbook.fanduel.com/api";
const PROP_TABS=["passing-props","rushing-props","receiving-props"];
const PROP_TYPE=/^PLAYER_[A-Z]_(PASSING_YARDS|PASSING_TOUCHDOWNS|PASSING_ATTEMPTS|PASS_COMPLETIONS|RUSHING_YARDS|RUSHING_ATTEMPTS|RECEIVING_YARDS|RECEPTIONS|LONGEST_RECEPTION|LONGEST_RUSH|INTERCEPTIONS)/;
const norm=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g,"").replace(/[^a-z0-9 ]/g,"").replace(/\bstate\b/g,"st").replace(/\s+/g," ").trim();
async function fdJSON(u){ try{ const r=await fetch(u); if(!r.ok) return null; return await r.json(); }catch(e){ return null; } }
async function pool(items,n,fn){ const out=new Array(items.length); let i=0; await Promise.all(Array.from({length:n},async()=>{ while(i<items.length){ const k=i++; try{ out[k]=await fn(items[k]); }catch(e){ out[k]=null; } } })); return out; }
const am=r=>{ const a=(((r||{}).winRunnerOdds||{}).americanDisplayOdds||{}).americanOdds; return typeof a==="number"?a:null; };
const num=v=>{ if(v==null) return null; if(v==="EVEN") return 100; const n=parseFloat(String(v).replace("+","")); return Number.isNaN(n)?null:n; };

/* FanDuel main lines for one event, from the league page's market list */
function fdMain(markets,eid,homeN){
  const mine=markets.filter(m=>String(m.eventId)===String(eid)), out={};
  const isHome=n=>norm(n)===homeN||homeN.includes(norm(n))||norm(n).includes(homeN);
  mine.forEach(m=>{ const R=(m.runners||[]).filter(r=>!r.runnerStatus||r.runnerStatus==="ACTIVE");
    if(m.marketName==="Total Points"){ const o=R.find(r=>/^over$/i.test(r.runnerName)), u=R.find(r=>/^under$/i.test(r.runnerName)); if(o&&u) out.total={line:o.handicap,over:am(o),under:am(u)}; }
    else if(m.marketName==="Spread"){ const h=R.find(r=>isHome(r.runnerName)), a=R.find(r=>r!==h); if(h&&a) out.spread={home:h.handicap,homeOdds:am(h),awayOdds:am(a)}; }
    else if(m.marketName==="Moneyline"){ const h=R.find(r=>isHome(r.runnerName)), a=R.find(r=>r!==h); if(h&&a) out.ml={home:am(h),away:am(a)}; } });
  return out;
}
async function fdProps(eid){
  const out=[];
  for(const tab of PROP_TABS){ const d=await fdJSON(`${FDB}/event-page?_ak=${AK}&eventId=${eid}&tab=${tab}`);
    Object.values(((d||{}).attachments||{}).markets||{}).forEach(m=>{ if(!PROP_TYPE.test(m.marketType||"")) return;
      const R=(m.runners||[]).filter(r=>!r.runnerStatus||r.runnerStatus==="ACTIVE"); const o=R.find(r=>/ over$/i.test(r.runnerName)), u=R.find(r=>/ under$/i.test(r.runnerName));
      if(!o||!u||am(o)==null||am(u)==null) return;
      const [player,stat]=m.marketName.split(" - ");
      if(!out.some(x=>x.player===player&&x.stat===stat)) out.push({player,stat:stat||m.marketName,line:o.handicap,over:am(o),under:am(u),tab:tab.replace("-props","")}); }); }
  return out;
}
async function buildMarkets(){
  const now=Date.now(), up=await readJSON("edge/upcoming.json");
  const etDay=t=>new Date(new Date(t).getTime()-5*36e5).toISOString().slice(0,10), today=etDay(now);
  // today's games in any state, plus anything kicking off in the next 30 h
  const games=((up&&up.games)||[]).filter(g=>g.state!=="post"&&(etDay(g.date)===today||new Date(g.date).getTime()-now<30*36e5));
  const fd={nfl:null,cfb:null}, status={};
  for(const lg of ["nfl","cfb"]){ if(!games.some(g=>g.lg===lg)) continue; fd[lg]=await fdJSON(`${FDB}/content-managed-page?page=CUSTOM&customPageId=${FD[lg]}&_ak=${AK}&timezone=America%2FNew_York`); status[lg]=fd[lg]?"ok":"unavailable"; }
  const rows=await pool(games,8,async g=>{
    const [sum,odds]=await Promise.all([fetchOne(`${SITE[g.lg]}/summary?event=${g.id}`),fetchOne(`${CORE[g.lg]}/events/${g.id}/competitions/${g.id}/odds`)]);
    const comp=(((sum||{}).header||{}).competitions||[])[0]||{}; const tm=ab=>((comp.competitors||[]).find(c=>c.team&&c.team.abbreviation===ab)||{}).team||{};
    const H=tm(g.home), A=tm(g.away);
    // DraftKings
    const it=(((odds||{}).items)||[]).find(x=>!/live/i.test((x.provider||{}).name||"")&&x.overUnder!=null);
    const dk=it?{book:(it.provider||{}).name||"DraftKings",total:{line:it.overUnder,over:num(it.overOdds),under:num(it.underOdds),open:num((((it.open||{}).total)||{}).alternateDisplayValue)},
      spread:{home:it.spread,homeOdds:num((it.homeTeamOdds||{}).spreadOdds),awayOdds:num((it.awayTeamOdds||{}).spreadOdds),open:num(((((it.homeTeamOdds||{}).open||{}).pointSpread)||{}).alternateDisplayValue)},
      ml:{home:num((it.homeTeamOdds||{}).moneyLine),away:num((it.awayTeamOdds||{}).moneyLine),openHome:num(((((it.homeTeamOdds||{}).open||{}).moneyLine)||{}).alternateDisplayValue),openAway:num(((((it.awayTeamOdds||{}).open||{}).moneyLine)||{}).alternateDisplayValue)}}:null;
    // FanDuel: match by team names
    let fdm=null, props=[], fdId=null;
    const page=fd[g.lg];
    if(page){ const evs=Object.values((page.attachments||{}).events||{}).filter(e=>/ @ /.test(e.name));
      const hn=[H.displayName,H.location,g.homeName].filter(Boolean).map(norm), an=[A.displayName,A.location,g.awayName].filter(Boolean).map(norm);
      const e=evs.find(e=>{ const [a,h]=e.name.split(" @ ").map(norm); return hn.some(x=>x&&(x===h||h.includes(x)))&&an.some(x=>x&&(x===a||a.includes(x))); });
      if(e){ fdId=e.eventId; fdm=fdMain(Object.values((page.attachments||{}).markets||{}),e.eventId,norm(e.name.split(" @ ")[1]));
        if(g.lg==="nfl"&&new Date(g.date).getTime()-now<30*36e5) props=await fdProps(e.eventId); } }
    // injuries that matter tonight: Out / Doubtful / Questionable
    const inj=[]; ((sum||{}).injuries||[]).forEach(t=>{ const ab=t.team&&t.team.abbreviation; (t.injuries||[]).forEach(j=>{ const st=j.status||(j.type||{}).description||""; if(!/out|doubtful|questionable|injured reserve/i.test(st)) return;
      const a=j.athlete||{}; inj.push({team:ab,n:a.displayName||"",pos:((a.position||{}).abbreviation)||"",status:st,detail:((j.details||{}).type)||""}); }); });
    const w=((sum||{}).gameInfo||{}).weather||null, v=((sum||{}).gameInfo||{}).venue||{};
    return {id:g.id,lg:g.lg,date:g.date,state:g.state,away:g.away,home:g.home,dk,fd:fdm,fdEventId:fdId,props,injuries:inj,
      venue:v.fullName||null,indoor:!!(v.indoor||g.indoor),weather:w?{temp:w.temperature??null,gust:w.gust??null,precip:w.precipitation??null,text:w.displayValue||null}:null};
  });
  return {generatedAt:new Date().toISOString(),books:["DraftKings (via ESPN)","FanDuel"],fanduel:status,games:rows.filter(Boolean)};
}
module.exports={buildMarkets,fdMain,norm};
