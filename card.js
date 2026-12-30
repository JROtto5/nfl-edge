/* Edge: the one play card, shared by index (Plays, Results) and picks. Styles in ui.css, words in words.js.
   cardHtml(r) draws a row built by mkRow(); ITEMS keeps each drawn row by key so a page can open its depth. */
const TT=TERMS.tier, TN=TERMS.num, MKT=TERMS.mkt;
const CW={oneBook:"1 book", untested:"untested", liveNote:"in progress · prices are live"};
const ITEMS=new Map();
const tierKey=r=>r.live?"live":r.noModel?"nomodel":r.tier;
/* ---------- small helpers ---------- */
const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const money=x=>(x<0?"−":"+")+"$"+Math.abs(x).toFixed(0);
const dec=a=>a>0?1+a/100:1+100/Math.abs(a), imp=a=>1/dec(a);
const amer=a=>a==null?"—":a>0?"+"+Math.round(a):String(Math.round(a));
const fairAm=p=>p<=0||p>=1?null:p>=.5?-Math.round(100*p/(1-p)):Math.round(100*(1-p)/p);
const pct=p=>p==null?"—":(Math.round(p*1000)/10).toFixed(1)+"%";
const sgn=x=>(x>0?"+":"")+x;
const noVig=(a,b)=>{ if(a==null||b==null) return null; const x=imp(a), y=imp(b); return x/(x+y); };
const tm=d=>new Date(d).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});
const etDay=t=>new Date(new Date(t).getTime()-5*36e5).toISOString().slice(0,10);
const whenTxt=d=>{ const t=new Date(d), n=new Date(); const same=t.toDateString()===n.toDateString(); const tmr=new Date(n); tmr.setDate(n.getDate()+1);
  return `${same?"Today":t.toDateString()===tmr.toDateString()?"Tomorrow":t.toLocaleDateString([], {weekday:"short",month:"short",day:"numeric"})} ${tm(d)}`.replace(/ /g,"\u00a0"); };  /* "Today 7:30 PM" never splits across lines */
/* Bowl names without the sponsor: "Old El Paso Sun Bowl" -> "Sun Bowl", "Liberty Mutual Music City Bowl" -> "Music City Bowl".
   The one word before "Bowl" is the name, unless the two or three words before it are a known longer name. */
const BOWL_LONG=["Music City","First Responder","Las Vegas","New Mexico","New Orleans","Myrtle Beach","Boca Raton","Armed Forces","Duke's Mayo","Idaho Potato","Guaranteed Rate","Cure","Salute to Veterans","GameAbove Sports","68 Ventures"];
const bowlName=n=>{ const w=n.replace(/\s+(Presented|Pres\.|Game|Classic)\b.*$/,"").replace(/ Bowl.*$/,"").split(" ");
  for(const k of [3,2]){ const t=w.slice(-k).join(" "); if(BOWL_LONG.includes(t)) return t+" Bowl"; } return w[w.length-1]+" Bowl"; };
const evtShort=n=>{ if(!n) return ""; const m=/College Football Playoff (First Round|Quarterfinal|Semifinal|National Championship)(?: (?:Game )?at the (.+? Bowl)\b)?/.exec(n);
  if(m) return `CFP ${m[1].toLowerCase()}${m[2]?" · "+bowlName(m[2]):""}`; if(/Wild Card|Divisional|Championship|Super Bowl/.test(n)) return n.replace(/ Playoffs$/,""); return / Bowl\b/.test(n)?bowlName(n):n; };

function mkRow(o){
  const q=o.quotes.filter(x=>x.price!=null); if(!q.length) return null;
  const best=q.reduce((a,b)=>dec(b.price)>dec(a.price)?b:a);
  const fairs=q.map(x=>noVig(x.price,x.other)).filter(x=>x!=null);
  const mf=fairs.length?fairs.reduce((a,b)=>a+b,0)/fairs.length:null;
  const p=o.p!=null?o.p:mf;
  const ev=p!=null?p*dec(best.price)-1:null;
  /* own: the chance is ours (a rule's hit rate or the TD model). Otherwise it is the books' no-vig number and the
     last column is only the best price against the books, never an edge. */
  return {...o,quotes:q,best,mf,p,ev,fair:p!=null?fairAm(p):null,books:q.length,own:o.p!=null||!!o.untested};
}

/* ---------- the one card ---------- */
function cardHtml(r){
  ITEMS.set(r.key,r);
  const k=tierKey(r), coloured=(r.tier==="staked"||r.tier==="paper")&&!r.noModel&&!r.live;
  const tag=r.result?`<span class="res ${r.result}">${TERMS.result[r.result]||r.result}</span>${r.tier!=="staked"?`<span class="badge b-${k}">${TT[k].replace(/ \$0$/,"")}</span>`:""}`
    :`<span class="badge b-${k}">${TT[k]}</span>${r.stake?`<span class="stake">$${r.stake}</span>`:""}`;
  const sub=[MKT[r.mkt],`${esc(r.matchup)}`,r.live?CW.liveNote:whenTxt(r.date),r.note?esc(evtShort(r.note)):"",r.lg==="nfl"?"NFL":""].filter(Boolean).join(" · ");
  const nums=r.result
    ?[`<span><i>${TN.price}</i>${r.best?`${r.best.book} ${amer(r.best.price)}`:"—"}</span>`,
      `<span><i>${r.mkt==="td"?TN.chance:TN.model}</i>${r.mkt==="td"?pct(r.p):r.conf!=null?calConf(r.lg,r.conf)+"%":"—"}</span>`,
      `<span><i>stake</i>$${r.stake||0}</span>`,
      `<span class="${r.pl>0?"pos":r.pl<0?"neg":"dim"}"><i>result</i>${r.pl>0?"+$"+r.pl.toFixed(0):r.pl<0?"−$"+Math.abs(r.pl).toFixed(0):"$0"}</span>`]
    :[`<span><i>${TN.price}</i>${r.best.book} ${amer(r.best.price)} ${r.books>1?`<small>${r.quotes.filter(q=>q!==r.best).map(q=>`${q.book} ${amer(q.price)}`).join(" ")}</small>`:`<small>${CW.oneBook}</small>`}</span>`,
      `<span${r.own?"":` title="${TERMS.numWhy.books}"`}><i>${r.own?TN.chance:TN.books}</i>${r.live||r.untested?"—":pct(r.p)}</span>`,
      `<span><i>${TN.fair}</i>${r.live||r.untested||r.fair==null?"—":amer(r.fair)}</span>`,
      `<span class="${coloured&&r.ev>0?"pos":coloured&&r.ev<0?"neg":"dim"}"${r.own?"":` title="${TERMS.numWhy.gap}"`}><i>${r.own?TN.edge:TN.gap}</i>${r.live?"—":r.untested?CW.untested:r.ev==null?"—":(r.ev>=0?"+":"−")+Math.abs(r.ev*100).toFixed(1)+"%"}</span>`];
  return `<article class="pc t-${k}${r.result?" r-"+r.result:""}" data-k="${esc(r.key)}">
    <button class="pc-top" type="button" aria-expanded="false"><span class="logos">${[r.awayLogo,r.homeLogo].map((u,i)=>u?`<img src="${esc(u)}" alt="" loading="lazy">`:`<b class="nologo">${esc(String(i?r.home:r.away||"").slice(0,3))}</b>`).join("")}</span>
      <span class="pc-main"><span class="pc-sel">${esc(r.mkt==="td"&&r.player?r.player:r.sel)}</span><span class="pc-sub">${sub}</span></span>
      <span class="pc-tag">${tag}</span></button>
    <div class="pc-nums">${nums.join("")}</div>
    <div class="an"><div class="pc-more"></div></div></article>`;
}
