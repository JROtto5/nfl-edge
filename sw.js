/* The Edge Board — service worker.
   Strategy is deliberately split:
   - APP SHELL: pages, scripts and CSS network-first (3 s) with the cache as the offline
     fallback, so page and scripts always match; icons and fonts cache-first.
   - LIVE DATA (ESPN API): NETWORK ONLY, never cached. Serving a stale odds line or
     an old weather reading would be worse than showing nothing — a bettor acting on
     a cached number is exactly the failure this whole tool exists to prevent.
*/
const SHELL="edge-shell-v30";
const SHELL_FILES=["/","/board","/verdict.js","/app.js","/card.js","/ui.css","/parlay.js","/words.js","/intro","/power","/picks","/manifest.webmanifest","/icon-192.png","/icon-512.png","/fonts/inter-tight-latin.woff2","/fonts/jetbrains-mono-latin.woff2"];

self.addEventListener("install",e=>{
  e.waitUntil(caches.open(SHELL).then(c=>c.addAll(SHELL_FILES.map(u=>new Request(u,{cache:"reload"})))).catch(()=>{}));
  self.skipWaiting();
});
self.addEventListener("activate",e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==SHELL).map(k=>caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("push",e=>{
  let d={}; try{ d=e.data?e.data.json():{}; }catch(err){ d={body:e.data&&e.data.text()}; }
  e.waitUntil(self.registration.showNotification(d.title||"The Edge Board",{body:d.body||"",icon:"/icon-192.png",badge:"/icon-192.png",tag:d.tag||"edge",renotify:true,data:{url:d.url||"/#alerts"}}));
});
self.addEventListener("notificationclick",e=>{
  e.notification.close(); const url=(e.notification.data&&e.notification.data.url)||"/#alerts";
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{
    const c=cs.find(x=>"focus" in x); if(c){ c.navigate&&c.navigate(url); return c.focus(); } return self.clients.openWindow(url);
  }));
});
self.addEventListener("fetch",e=>{
  const req=e.request;
  if(req.method!=="GET") return;
  const url=new URL(req.url);

  // our own API is live data too — never touched by the cache
  if(url.origin===location.origin&&url.pathname.startsWith("/api/")) return;
  // never cache live sports data — stale odds are actively harmful
  if(url.hostname.endsWith("espn.com")||url.hostname.includes("espncdn")){
    // A failed feed must FAIL. This used to answer HTTP 200 {"events":[]} whenever the
    // upstream fetch rejected, which is a lie the app cannot see through: an empty
    // events array is a perfectly valid "no games" answer. That is exactly how the
    // college slate went missing for a week — ESPN started rejecting the date-range
    // query, this handed back a fabricated empty week, and the code believed it.
    // Return a real error instead so the caller throws and can say so out loud.
    e.respondWith(fetch(req).catch(err=>new Response(
      JSON.stringify({error:"espn unreachable from the browser",reason:String(err&&err.message||err)}),
      {status:503,headers:{"Content-Type":"application/json"}})));
    return;
  }
  // fonts: cache-first (they never change and shouldn't block first paint)
  if(url.hostname.includes("fonts.g")){
    e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(r=>{
      const copy=r.clone(); caches.open(SHELL).then(c=>c.put(req,copy)); return r;
    }).catch(()=>hit)));
    return;
  }
  // the page itself: NETWORK FIRST (3s), cache only as the offline fallback. Serving
  // the cached page first meant a new deploy showed up one open late on phones.
  if(url.origin===location.origin&&(req.mode==="navigate"||url.pathname==="/"||url.pathname.endsWith(".html")||url.pathname==="/intro")){
    e.respondWith((async()=>{
      const cached=caches.match(req); let net=true;
      try{
        const ctrl=new AbortController(); const t=setTimeout(()=>ctrl.abort(),3000);
        const r=await fetch(req,{signal:ctrl.signal}); clearTimeout(t);
        if(r&&r.ok){ const copy=r.clone(); caches.open(SHELL).then(c=>c.put(req,copy)); return r; }
        if(r&&(r.type==="opaqueredirect"||r.status>=300&&r.status<400)) return r;   // /poll, /pro: let the redirect happen
      }catch(err){ net=false; }
      // offline: the page, else its short-link alias, else Plays (which says it's offline), never the browser's error page
      const alias={"/poll":"/power","/pro":"/board","/board.html":"/board","/power.html":"/power","/picks.html":"/picks"}[url.pathname];
      return (await cached)||(!net&&alias&&await caches.match(alias))||(!net&&req.mode==="navigate"&&await caches.match("/"))||fetch(req);
    })());
    return;
  }
  // Icons and fonts never change: cache-first.
  // Scripts, CSS and the manifest: NETWORK FIRST (3 s), cache only as the offline fallback.
  // They used to be served from the cache first. After a deploy, a phone then ran the NEW page
  // (network-first) with the OLD cached scripts. app.js and words.js clashed ("Identifier 'TT'
  // has already been declared", "WORDS is not defined") and the app sat on "loading", which on
  // an iPhone home-screen app that resumes instead of reloading looks permanently broken.
  // Page and scripts now always come from the same deploy while online.
  if(url.origin===location.origin){
    const stable=/\.(png|woff2|ico|svg)$/.test(url.pathname);
    const keep=r=>{ if(r&&r.ok&&!r.redirected){ const copy=r.clone(); caches.open(SHELL).then(c=>c.put(req,copy)); } return r; };
    if(stable){ e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(keep))); return; }
    e.respondWith((async()=>{
      const cached=caches.match(req);
      try{
        const ctrl=new AbortController(); const t=setTimeout(()=>ctrl.abort(),3000);
        const r=await fetch(req,{signal:ctrl.signal,cache:"no-cache"}); clearTimeout(t);
        if(r&&r.ok) return keep(r);
      }catch(err){}
      return (await cached)||fetch(req);
    })());
  }
});
