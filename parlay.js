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
