/* Edge: the shared words. One term per concept, used by every page (index, power, picks, board).
   docs/GLOSSARY.md explains each term; scripts/selftest.js checks the two agree. Change a word here, not in a page. */
(function(g){
const TERMS={
  app:"Edge",
  /* two main views; everything else lives under More */
  tabs:[
    {id:"plays",   label:"Plays",   href:"/#plays",   title:"Plays",   sub:"every play coming up"},
    {id:"results", label:"Results", href:"/#results", title:"Results", sub:"graded plays · season record"}
  ],
  more:[
    {id:"parlay", label:"Parlay maker", href:"/#parlay", title:"Parlay maker", sub:"2–4 plays on one ticket"},
    {id:"poll",   label:"Power poll",   href:"/power",   title:"Power poll",   sub:"neutral-field rankings"},
    {id:"pro",    label:"Board",        href:"/board",   title:"Board",        sub:"every signal, every game"},
    {id:"picks",  label:"Picks",        href:"/picks",   title:"Picks",        sub:"the older reference page"}
  ],
  moreLabel:"More",
  /* time groups on Plays */
  groups:{today:"Today · next 24 h", week:"This week", later:"Later"},
  /* tiers: what we do with a pick */
  tier:{staked:"Play", paper:"Paper $0", lean:"Lean", watch:"Watch", none:"No edge", nomodel:"No model", live:"Live · not rated"},
  tierWhy:{
    staked:"a measured rule stakes real money on it ($10, or $5 on NFL model plays)",
    paper:"tracked at $0, not staked",
    lean:"shown, not staked",
    watch:"the model is far above the price; gaps that big have lost money, so not a play",
    none:"the book's price looks fair to us",
    nomodel:"we have no model for this market; the price is shown for reference",
    live:"the game has started; we don't rate live prices"
  },
  result:{win:"Won", loss:"Lost", push:"Push", void:"Void"},
  /* markets */
  mkt:{spread:"Spread", total:"Total", ml:"Moneyline", td:"TD scorer", prop:"Player prop"},
  /* the numbers on a pick */
  num:{chance:"chance", fair:"fair", edge:"edge", model:"model", price:"price", books:"books", gap:"vs books"},
  /* leans and unrated prices carry no chance of ours: they show the books' number and the price gap instead */
  numWhy:{books:"The books' own no-vig chance, not ours", gap:"Best price against the books' no-vig chance. Not an edge: we have no chance of our own here"},
  honest:"Edge shows where the line and the conditions disagree. It does not claim to beat the book.",
  parlayMaker:"Parlay maker", parlayTracker:"Parlay tracker",
  pageTitle:t=>`${TERMS.app} · ${t}`
};
/* the shared tab bar: Plays · Results · More (menu). index renders buttons for its own views, other pages render links */
TERMS.navHtml=(on,asButtons)=>{
  const own=t=>asButtons&&t.href.startsWith("/#");
  const item=t=>own(t)
    ?`<button data-v="${t.id}"${t.id===on?' class="on" aria-current="page"':""}>${t.label}</button>`
    :`<a href="${t.href}"${t.id===on?' class="on" aria-current="page"':""}>${t.label}</a>`;
  const moreOn=TERMS.more.some(t=>t.id===on);
  return TERMS.tabs.map(item).join("")
    +`<div class="more-wrap"><button type="button" class="more-btn${moreOn?" on":""}" aria-haspopup="true" aria-expanded="false">${TERMS.moreLabel} ▾</button>`
    +`<div class="more-menu" role="menu" hidden>${TERMS.more.map(t=>`<a role="menuitem" href="${t.href}"${t.id===on?' aria-current="page"':""}${own(t)?` data-v="${t.id}"`:""}><b>${t.label}</b><small>${t.sub}</small></a>`).join("")}</div></div>`;
};
/* More menu behaviour, shared by every page that shows the tab bar */
TERMS.wireNav=(nav)=>{
  const btn=nav.querySelector(".more-btn"), menu=nav.querySelector(".more-menu"); if(!btn) return;
  const set=o=>{ menu.hidden=!o; btn.setAttribute("aria-expanded",String(o)); };
  btn.addEventListener("click",e=>{ e.stopPropagation(); set(menu.hidden); });
  document.addEventListener("click",e=>{ if(!e.target.closest(".more-wrap")) set(false); });
  document.addEventListener("keydown",e=>{ if(e.key==="Escape") set(false); });
  menu.addEventListener("click",()=>set(false));
};
g.TERMS=TERMS;
if(typeof module!=="undefined") module.exports=TERMS;
})(typeof window!=="undefined"?window:globalThis);
