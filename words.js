/* Edge: the shared words. One term per concept, used by every page (index, power, picks, board).
   docs/GLOSSARY.md explains each term; scripts/selftest.js checks the two agree. Change a word here, not in a page. */
(function(g){
const TERMS={
  app:"Edge",
  /* tabs, in game-time order: what you open first at kickoff comes first */
  tabs:[
    {id:"tonight", label:"Tonight", href:"/#tonight", title:"Tonight", sub:"today's games · every market"},
    {id:"board",   label:"Plays",   href:"/#plays",   title:"Plays",   sub:"this week's plays"},
    {id:"hist",    label:"Results", href:"/#hist",    title:"Results", sub:"season results"},
    {id:"td",      label:"TDs",     href:"/#td",      title:"TD scorers", sub:"touchdown scorers"},
    {id:"poll",    label:"Poll",    href:"/power",    title:"Power poll", sub:"neutral-field rankings"},
    {id:"pro",     label:"Board",   href:"/board",    title:"Board",   sub:"every signal, every game"}
  ],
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
  /* the numbers on a pick */
  num:{chance:"chance", fair:"fair", edge:"edge", model:"model", price:"price"},
  honest:"Edge shows where the line and the conditions disagree. It does not claim to beat the book.",
  parlayMaker:"Parlay maker", parlayTracker:"Parlay tracker",
  pageTitle:t=>`${TERMS.app} · ${t}`
};
/* the shared tab bar (index renders buttons, other pages render links) */
TERMS.navHtml=(on,asButtons)=>TERMS.tabs.map(t=>{
  const cls=t.id===on?"on":"";
  return asButtons&&t.href.startsWith("/#")
    ?`<button data-v="${t.id}"${cls?` class="${cls}"`:""}>${t.label}</button>`
    :`<a href="${t.href}"${cls?` class="${cls}"`:""}${t.id===on?' aria-current="page"':""}>${t.label}</a>`; }).join("");
g.TERMS=TERMS;
if(typeof module!=="undefined") module.exports=TERMS;
})(typeof window!=="undefined"?window:globalThis);
