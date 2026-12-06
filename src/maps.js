
/* ---------- maps (DESIGN.md section 12) ----------
   One picture draws one kind of thing. "books" = books only, grouped by the question (母題) most of their themes belong to;
   "lineage" = writers only, with the lines of influence between them. Both start as one bubble per group and a bubble opens
   into its members when clicked. Nothing is left out of the data: a closed bubble still counts everything inside it. */
/* 2026-12-05: he chose the timeline and the sunburst as the maps; the two bubble maps are no longer offered (their old addresses lead to the new ones) */
const MAPS={"map-lanes":"lanes","map-sun":"sun","map-lineage":"lanes","map-books":"sun"};
const MAPT={books:"mapBooks",lineage:"mapLineage",lanes:"mapLanes",sun:"mapSun"};
const mapOpen={books:new Set(),lineage:new Set()}, mapPos={books:new Map(),lineage:new Map()};
let mapSel=null, mapSim=null, mapCull=null;
function groupOfBook(b){ const c=new Map(); for(const e of out(b.id,"theme")) for(const m of out(e.target,"motif")) c.set(m.target,(c.get(m.target)||0)+1);
  let best="",n=0; for(const [k,v] of c) if(v>n||(v===n&&k<best)){ best=k; n=v; } return best||"g-none"; }
/* writers are grouped by period (their earliest book here, else birth year plus thirty), laid out in order of time, so influence runs one way */
const PERIODS=[[1700,"1700 以前","Before 1700"],[1800,"18 世紀","18th century"],[1850,"19 世紀前半","1800–1850"],[1900,"19 世紀後半","1850–1900"],[1945,"1900–1945","1900–1945"],[1980,"1945–1980","1945–1980"],[2000,"1980–2000","1980–2000"],[9999,"2000 以後","Since 2000"]];
function groupOfAuthor(a){ let y=Infinity; for(const b of booksOf(a.id)) if(b.year&&b.year<y) y=b.year;
  if(y===Infinity){ const m=/(-?\d{3,4})/.exec(a.years||""); if(m) y=+m[1]+30; }
  if(y===Infinity) return "p8"; for(let i=0;i<PERIODS.length;i++) if(y<PERIODS[i][0]) return "p"+i; return "p7"; }
/* influence between writers. A line on a book counts for the book's writers; cite and mention run from the citing side, so they are turned round */
function authorLines(){ const m=new Map(), who=id=>{ const n=N.get(id); return !n?[]:n.type==="author"?[id]:n.type==="book"?authorsOf(id).map(x=>x.id):[]; };
  for(const l of OUT.values()) for(const e of l){ if(!isLin(e.type)) continue; const up=e.type==="influence"?e.source:e.target, dn=e.type==="influence"?e.target:e.source;
    for(const a of who(up)) for(const b of who(dn)) if(a!==b) m.set(a+">"+b,{s:a,t:b}); }
  return [...m.values()]; }
function nearBooks(id){ const sc=new Map(); for(const e of out(id,"theme")){ const l=inn(e.target,"theme"); if(l.length<2) continue; const w=1/Math.log(1+l.length); for(const x of l) if(x.source!==id) sc.set(x.source,(sc.get(x.source)||0)+w); }
  return [...sc].sort((a,b)=>b[1]-a[1]).slice(0,12).map(x=>x[0]); }
function mapPage(kind){
  const tabs=[["map-lanes",t("mapLanes")],["map-sun",t("mapSun")]], bubbles=kind==="books"||kind==="lineage";
  return '<div class="head"><a class="back" href="#top">'+t("home")+'</a><span class="kind">'+t("maps")+'</span><h1>'+t(MAPT[kind])+'</h1><p class="sub">'+t(MAPT[kind]+"Sub")+'</p></div>'+
    '<ul class="chips">'+tabs.map(x=>'<li><a class="chip" href="#'+x[0]+'"'+(MAPS[x[0]]===kind?' aria-current="page"':"")+'>'+esc(x[1])+'</a></li>').join("")+'</ul>'+
    '<section><div class="mapbar">'+(kind==="lanes"||kind==="sun"?'<div class="search mfind"><input id="map-q" type="search" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="map-q-list" aria-autocomplete="list" placeholder="'+esc(t(kind==="lanes"?"findLanes":"findSun"))+'" aria-label="'+esc(t(kind==="lanes"?"findLanes":"findSun"))+'"><ul id="map-q-list" role="listbox" hidden></ul></div>':"")+(bubbles?'<span class="seg"><button type="button" id="map-all">'+t("openAll")+'</button><button type="button" id="map-none">'+t("closeAll")+'</button></span>':"")+'<span class="cap" id="map-count"></span></div>'+
    '<div id="map" class="map" data-kind="'+kind+'"></div><div id="map-info" class="mapinfo" aria-live="polite"></div></section>'+
    (bubbles?'<section><h2>'+t("mapGroups")+'</h2><p class="hint">'+t("mapGroupsHint")+'</p><ul class="chips" id="map-groups"></ul></section>':kind==="sun"?'<section><h2>'+t("sunLevels")+'</h2><ul class="chips" id="map-groups"></ul></section>':"");
}
function drawMap(kind){
  const box=$("map"); if(!box) return;
  if(!window.d3){ box.innerHTML='<p class="hint pending">'+t("mapFail")+'</p>'; return; }
  if(mapSim) mapSim.stop();
  if(kind==="lanes") return drawLanes(); if(kind==="sun") return drawSun();
  const d3=window.d3, W=Math.max(300,box.clientWidth), H=Math.max(380,Math.min(720,window.innerHeight-170)), open=mapOpen[kind], pos=mapPos[kind];
  const lines=kind==="lineage"?authorLines():[], deg=new Map();
  for(const l of lines){ deg.set(l.s,(deg.get(l.s)||0)+1); deg.set(l.t,(deg.get(l.t)||0)+1); }
  const items=kind==="books"?allBooks():[...N.values()].filter(n=>n.type==="author"&&deg.has(n.id));
  const gof=kind==="books"?groupOfBook:groupOfAuthor, groups=new Map(), gid=new Map();
  for(const n of items){ const g=gof(n); gid.set(n.id,g); if(!groups.has(g)) groups.set(g,{id:g,items:[]}); groups.get(g).items.push(n); }
  const gname=g=>g.id==="g-none"?t("ungrouped"):g.id==="p8"?t("noYear"):/^p\d$/.test(g.id)?PERIODS[+g.id[1]][L==="en"?2:1]:name(N.get(g.id));
  const flow=kind==="lineage", wide=W>=700, step=flow?(wide?215:190):0, slot=g=>(+g.id.slice(1)-4)*step;
  /* a reader's own books come first whenever names compete for room; a writer counts as his when he has read one of their books */
  const own=n=>n.type==="book"?(stOf(n).status!=="待讀"?1:0):(booksOf(n.id).some(b=>stOf(b).status!=="待讀")?1:0);
  const weight=n=>kind==="books"?out(n.id,"theme").length:deg.get(n.id)||0;
  const nodes=[], at=new Map();
  for(const g of groups.values()){
    g.R=18+Math.sqrt(g.items.length)*6.5; g.open=open.has(g.id);
    const o=pos.get(g.id)||(flow?(wide?{x:slot(g),y:(Math.random()-.5)*60}:{x:(Math.random()-.5)*60,y:slot(g)}):{x:(Math.random()-.5)*W*.7,y:(Math.random()-.5)*H*.7});
    if(g.open) for(const n of g.items){ const p=pos.get(n.id), d={id:n.id,n,g,r:4+Math.min(4,weight(n)*.35),own:own(n),x:p?p.x:o.x+(Math.random()-.5)*g.R*2.4,y:p?p.y:o.y+(Math.random()-.5)*g.R*2.4}; nodes.push(d); at.set(n.id,d); }
    else{ const d={id:g.id,g,grp:true,r:g.R,x:o.x,y:o.y}; nodes.push(d); for(const n of g.items) at.set(n.id,d); g.node=d; }
  }
  /* links for the layout and for drawing: between two closed bubbles they are counted into one thick line */
  const lk=new Map();
  for(const l of lines){ const a=at.get(l.s), b=at.get(l.t); if(!a||!b||a===b) continue; const k=a.id+">"+b.id; let o=lk.get(k); if(!o) lk.set(k,o={source:a,target:b,n:0}); o.n++; }
  const links=[...lk.values()], pull=[];
  if(kind==="books") for(const x of N.values()){ if(x.type!=="theme") continue; const l=inn(x.id,"theme").map(e=>at.get(e.source)).filter(d=>d&&!d.grp); if(l.length<2||l.length>30) continue;
    for(let i=0;i<l.length;i++) for(let j=i+1;j<l.length;j++) if(l[i].g===l[j].g) pull.push({source:l[i],target:l[j]}); }
  const cluster=alpha=>{ const c=new Map(); for(const d of nodes){ if(d.grp) continue; let o=c.get(d.g.id); if(!o) c.set(d.g.id,o={x:0,y:0,n:0}); o.x+=d.x; o.y+=d.y; o.n++; }
    for(const d of nodes){ if(d.grp) continue; const o=c.get(d.g.id); d.vx+=(o.x/o.n-d.x)*.22*alpha; d.vy+=(o.y/o.n-d.y)*.22*alpha; }
    /* an opened group keeps its ground: everything that is not its own is pushed out of its circle */
    for(const [id,o] of c){ const cx=o.x/o.n, cy=o.y/o.n; let R=0; for(const d of nodes) if(!d.grp&&d.g.id===id) R=Math.max(R,Math.hypot(d.x-cx,d.y-cy)+d.r); 
      for(const d of nodes){ if(!d.grp&&d.g.id===id) continue; const dx=d.x-cx, dy=d.y-cy, len=Math.hypot(dx,dy)||1, gap=R+d.r+(d.grp?16:10)-len; if(gap>0){ d.vx+=dx/len*gap*.5*alpha; d.vy+=dy/len*gap*.5*alpha; } } }
    if(flow) for(const d of nodes){ const v=slot(d.g); if(wide){ d.vx+=(v-d.x)*.5*alpha; d.vy+=(0-d.y)*.02*alpha; } else { d.vy+=(v-d.y)*.5*alpha; d.vx+=(0-d.x)*.02*alpha; } } };
  mapSim=d3.forceSimulation(nodes).force("c",cluster)
    .force("link",d3.forceLink(kind==="books"?pull:links).distance(d=>d.source.grp||d.target.grp?140:34).strength(d=>d.source.grp&&d.target.grp?.02:kind==="books"?.05:.12))
    .force("charge",d3.forceManyBody().strength(d=>d.grp?-260:-26))
    .force("x",d3.forceX().strength(flow?0:.05)).force("y",d3.forceY().strength(flow?0:.07*W/H))
    .force("collide",d3.forceCollide().radius(d=>d.grp?Math.max(d.r,tw(gname(d.g),14)/2)+10:d.r+5).iterations(2)).stop();
  for(let i=0;i<260;i++) mapSim.tick();
  for(const d of nodes) pos.set(d.id,{x:d.x,y:d.y});
  const hulls=[...groups.values()].filter(g=>g.open).map(g=>{ const c=d3.packEnclose(g.items.map(n=>{ const d=at.get(n.id); return {x:d.x,y:d.y,r:d.r+8}; })); g.c=c; pos.set(g.id,{x:c.x,y:c.y}); return g; });

  box.innerHTML="";
  const svg=d3.select(box).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label",t(kind==="books"?"mapBooks":"mapLineage"));
  svg.append("defs").html('<marker id="m-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1L10 5L0 9z" fill="var(--muted)"/></marker><marker id="m-arr-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1L10 5L0 9z" fill="var(--accent)"/></marker>');
  const root=svg.append("g"), hullG=root.append("g"), linkG=root.append("g"), extraG=root.append("g"), nodeG=root.append("g");
  const hs=hullG.selectAll("g").data(hulls).join("g").attr("class","mhull").attr("transform",g=>"translate("+g.c.x+","+g.c.y+")");
  hs.append("circle").attr("r",g=>g.c.r);
  hs.append("text").attr("y",g=>-g.c.r).attr("dy","-.5em").text(g=>gname(g)+" · "+g.items.length+"  ×").on("click",(ev,g)=>{ ev.stopPropagation(); open.delete(g.id); mapSel=null; drawMap(kind); });
  const edge=(d,pad)=>{ const dx=d.target.x-d.source.x, dy=d.target.y-d.source.y, len=Math.hypot(dx,dy)||1, a=d.source.r+2, b=d.target.r+(pad||5); return [d.source.x+dx/len*a,d.source.y+dy/len*a,d.target.x-dx/len*b,d.target.y-dy/len*b]; };
  const arc=(d,pad)=>{ const p=edge(d,pad); if(!(d.source.grp&&d.target.grp)) return "M"+p[0]+" "+p[1]+"L"+p[2]+" "+p[3];
    const dx=p[2]-p[0], dy=p[3]-p[1], len=Math.hypot(dx,dy)||1, b=Math.min(160,len*.32); return "M"+p[0]+" "+p[1]+"Q"+((p[0]+p[2])/2+dy/len*b)+" "+((p[1]+p[3])/2-dx/len*b)+" "+p[2]+" "+p[3]; };
  const ls=linkG.selectAll("path").data(links).join("path").attr("class",d=>"mlink"+(d.source.grp&&d.target.grp?" agg":"")).attr("stroke-width",d=>Math.min(9,.8+Math.sqrt(d.n)*.9)).attr("d",d=>arc(d));
  const ns=nodeG.selectAll("g").data(nodes).join("g").attr("class",d=>d.grp?"mnode grp":"mnode item"+(d.own?" own":"")+(d.n.type==="book"&&stOf(d.n).status==="在讀"?" now":"")+(d.n.byClaude?" pk":"")).attr("transform",d=>"translate("+d.x+","+d.y+")");
  ns.append("circle").attr("r",d=>d.r);
  ns.filter(d=>d.grp).append("text").attr("class","gt").attr("text-anchor","middle").attr("dy","-.1em").text(d=>gname(d.g));
  ns.filter(d=>d.grp).append("text").attr("class","gc").attr("text-anchor","middle").attr("dy","1.5em").text(d=>d.g.items.length);
  ns.filter(d=>!d.grp).append("text").attr("class","it").text(d=>name(d.n));
  ns.append("title").text(d=>d.grp?gname(d.g)+" · "+d.g.items.length:name(d.n));

  /* names: placed one by one in order of standing, each only where it covers no name already placed */
  const rank=nodes.filter(d=>!d.grp).sort((a,b)=>b.own-a.own||weight(b.n)-weight(a.n));
  mapCull=()=>{ const z=d3.zoomTransform(svg.node()), placed=[], on=new Set(), hit=(a,b,c,e)=>{ for(const q of placed) if(a<q[2]&&c>q[0]&&b<q[3]&&e>q[1]) return true; return false; };
    for(const g of hulls){ const x=g.c.x*z.k+z.x, y=(g.c.y-g.c.r)*z.k+z.y-8, w=tw(gname(g),13)/2+30; placed.push([x-w,y-14,x+w,y+6]); }
    for(const d of nodes) if(d.grp){ const x=d.x*z.k+z.x, y=d.y*z.k+z.y, w=tw(gname(d.g),14)/2+4; placed.push([x-w,y-14,x+w,y+22]); }
    const foc=mapSel&&focus?focus:null;
    for(const d of (foc?rank.filter(x=>foc.has(x.id)).concat(rank.filter(x=>!foc.has(x.id))):rank)){ const x=d.x*z.k+z.x, y=d.y*z.k+z.y; if(x<-80||y<0||x>W||y>H) continue;
      const x0=x+d.r*Math.pow(z.k,.3)+3, y0=y-10, x1=x0+tw(name(d.n),12.5)+4, y1=y+6; if(hit(x0-3,y0-2,x1+3,y1+2)) continue; placed.push([x0,y0,x1,y1]); on.add(d.id); }
    ns.classed("lab",d=>on.has(d.id)); };
  let zt=0, focus=null;
  const zoom=d3.zoom().scaleExtent([.2,6]).on("zoom",ev=>{ root.attr("transform",ev.transform); root.style("--ms",(1/ev.transform.k).toFixed(3)).style("--ds",Math.pow(1/ev.transform.k,.7).toFixed(3)); clearTimeout(zt); zt=setTimeout(mapCull,90); });
  svg.call(zoom).on("dblclick.zoom",null);
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity; for(const d of nodes){ x0=Math.min(x0,d.x-d.r); x1=Math.max(x1,d.x+d.r); y0=Math.min(y0,d.y-d.r); y1=Math.max(y1,d.y+d.r); }
  for(const g of hulls){ x0=Math.min(x0,g.c.x-g.c.r); x1=Math.max(x1,g.c.x+g.c.r); y0=Math.min(y0,g.c.y-g.c.r-24); y1=Math.max(y1,g.c.y+g.c.r); }
  const k=Math.min(1.7,(W-48)/Math.max(1,x1-x0),(H-48)/Math.max(1,y1-y0));
  svg.call(zoom.transform,d3.zoomIdentity.translate(W/2-(x0+x1)/2*k,H/2-(y0+y1)/2*k).scale(k));

  /* focus: one member and what it touches. In the lineage map that is who shaped it and whom it shaped; in the book map the books sharing most themes */
  const info=$("map-info");
  function show(id){
    mapSel=id; extraG.selectAll("*").remove(); focus=null;
    const d=id&&at.get(id); if(!d||d.grp){ mapSel=null; ns.classed("dim",false).classed("on",false); ls.classed("dim",false).classed("hot",false); info.innerHTML='<p class="hint">'+t("mapHint")+'</p>'; mapCull(); return; }
    let up=[], dn=[];
    if(kind==="lineage"){ for(const l of lines){ if(l.t===id) up.push(l.s); if(l.s===id) dn.push(l.t); } }
    else dn=nearBooks(id);
    const near=new Set([id].concat(up,dn)), touched=new Set([...near].map(x=>at.get(x)).filter(Boolean));
    focus=near;
    ns.classed("dim",x=>!touched.has(x)).classed("on",x=>touched.has(x));
    ls.classed("dim",true).classed("hot",false);
    const seen=new Set(), draw=(a,b)=>{ if(!a||!b||a===b||seen.has(a.id+">"+b.id)) return; seen.add(a.id+">"+b.id); extraG.append("path").attr("class","mlink hot").attr("d",arc({source:a,target:b})).attr("marker-end",kind==="lineage"?"url(#m-arr-hot)":null); };
    for(const u of up) draw(at.get(u),d); for(const v of dn) draw(d,at.get(v));
    const n=d.n, chips=l=>'<ul class="chips">'+l.map(x=>'<li><a class="chip" href="#'+esc(x)+'">'+esc(name(N.get(x)))+'</a></li>').join("")+'</ul>';
    info.innerHTML='<p class="who">'+link(n)+' <span class="by">'+(n.type==="book"?authorsOf(n.id).map(link).join(L==="zh"?"、":", "):esc(life(n)))+'</span>'+marks(n)+'</p>'+
      (kind==="lineage"?(up.length?'<span class="cap">'+t("up")+' '+up.length+'</span>'+chips(up):"")+(dn.length?'<span class="cap">'+t("down")+' '+dn.length+'</span>'+chips(dn):""):(dn.length?'<span class="cap">'+t("near")+'</span>'+chips(dn):""));
    mapCull();
  }
  ns.on("click",(ev,d)=>{ ev.stopPropagation(); if(d.grp){ open.add(d.g.id); mapSel=null; drawMap(kind); } else show(mapSel===d.id?null:d.id); });
  svg.on("click",()=>show(null));
  $("map-count").textContent=t("mapCount")(items.length,groups.size,kind==="lineage"?lines.length:0);
  const gl=[...groups.values()].sort((a,b)=>b.items.length-a.items.length);
  $("map-groups").innerHTML=gl.map(g=>'<li><button type="button" class="chip gbtn" data-g="'+esc(g.id)+'" aria-pressed="'+g.open+'">'+esc(gname(g))+'<span class="count">'+g.items.length+'</span></button></li>').join("");
  $("map-groups").onclick=ev=>{ const b=ev.target.closest("button[data-g]"); if(!b) return; open.has(b.dataset.g)?open.delete(b.dataset.g):open.add(b.dataset.g); mapSel=null; drawMap(kind); };
  $("map-all").onclick=()=>{ for(const g of groups.keys()) open.add(g); mapSel=null; drawMap(kind); };
  $("map-none").onclick=()=>{ open.clear(); mapSel=null; drawMap(kind); };
  show(mapSel&&at.get(mapSel)&&!at.get(mapSel).grp?mapSel:null);
}
