
/* ---------- two more samples to compare with the maps (DESIGN.md section 13) ---------- */
function langOfAuthor(a){ const c=new Map(); for(const b of booksOf(a.id)) if(b.lang) c.set(b.lang,(c.get(b.lang)||0)+1); let best="",n=0; for(const [k,v] of c) if(v>n){ best=k; n=v; } return best; }
function yearOfAuthor(a){ let y=Infinity; for(const b of booksOf(a.id)) if(b.year&&b.year<y) y=b.year; if(y===Infinity){ const m=/(-?\d{3,4})/.exec(a.years||""); if(m) y=+m[1]+30; } return y===Infinity?null:y; }
const ownAuthor=a=>booksOf(a.id).some(b=>stOf(b).status!=="待讀")?1:0;
/* search inside a map (added 2026-12-06): type a writer or a book, pick one, and the map moves to it and lights it up.
   opts.items(q) returns [{id, k (kind label), name, o (second line)}]; opts.pick(id) does the moving. */
function mapFind(opts){
  const q=$("map-q"), list=$("map-q-list"); if(!q) return; let hits=[], hi=0;
  const draw=()=>{ const v=q.value.trim().toLowerCase(); if(!v){ list.hidden=true; q.setAttribute("aria-expanded","false"); hits=[]; return; }
    hits=opts.items(v).slice(0,10); hi=Math.min(hi,Math.max(hits.length-1,0));
    list.innerHTML=hits.length?hits.map((h,i)=>'<li role="option" id="mq-o'+i+'" data-id="'+esc(h.id)+'" aria-selected="'+(i===hi)+'"><span class="k">'+esc(h.k)+'</span><span>'+esc(h.name)+'</span>'+(h.o?'<span class="o">'+esc(h.o)+'</span>':"")+'</li>').join(""):'<li class="none" role="option" aria-disabled="true">'+esc(t("findNone")(q.value.trim()))+'</li>';
    list.hidden=false; q.setAttribute("aria-expanded","true"); q.setAttribute("aria-activedescendant",hits.length?"mq-o"+hi:""); };
  const go=id=>{ q.value=""; draw(); q.blur(); opts.pick(id); };
  q.oninput=()=>{ hi=0; draw(); }; q.onfocus=draw;
  q.onkeydown=ev=>{ if(ev.key==="ArrowDown"||ev.key==="ArrowUp"){ ev.preventDefault(); if(hits.length){ hi=(hi+(ev.key==="ArrowDown"?1:hits.length-1))%hits.length; draw(); } }
    else if(ev.key==="Enter"){ ev.preventDefault(); if(hits[hi]) go(hits[hi].id); } else if(ev.key==="Escape"){ q.value=""; draw(); } };
  list.onmousedown=ev=>ev.preventDefault(); list.onclick=ev=>{ const li=ev.target.closest("li[data-id]"); if(li) go(li.dataset.id); };
  q.onblur=()=>setTimeout(()=>{ list.hidden=true; q.setAttribute("aria-expanded","false"); },120);
}
const fnorm=s=>String(s||"").toLowerCase();
const fscore=(n,v)=>{ const a=fnorm(name(n)), b=fnorm(n.label), o=fnorm(n.original); return a===v||b===v||o===v?0:a.startsWith(v)||b.startsWith(v)||o.startsWith(v)?1:a.includes(v)||b.includes(v)||o.includes(v)?2:9; };
/* bring a point of the map into view: scroll the page so it sits in the middle of the window */
function mapReveal(el){ if(!el) return; const r=el.getBoundingClientRect(); if(r.top<80||r.bottom>innerHeight-40) scrollBy({top:r.top-innerHeight/2,behavior:matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"}); }
/* lanes: writers with lines only; across = time (the writer's earliest book here), down = the language they wrote in */
function drawLanes(){
  const box=$("map"), d3=window.d3, W=Math.max(300,box.clientWidth), wide=W>=700;
  const lines=authorLines(), deg=new Map(); for(const l of lines){ deg.set(l.s,(deg.get(l.s)||0)+1); deg.set(l.t,(deg.get(l.t)||0)+1); }
  const rows=[...N.values()].filter(n=>n.type==="author"&&deg.has(n.id)).map(n=>({id:n.id,n,lang:langOfAuthor(n)||"?",year:yearOfAuthor(n),own:ownAuthor(n),r:3+Math.min(4,deg.get(n.id)*.3)}));
  const cnt=new Map(); for(const d of rows) cnt.set(d.lang,(cnt.get(d.lang)||0)+1);
  const top=[...cnt].filter(x=>x[0]!=="?").sort((a,b)=>b[1]-a[1]).slice(0,7).map(x=>x[0]), lanes=top.map(k=>({k,label:lg(k),n:0}));
  const other={k:"*",label:t("otherLang"),n:0}, unk={k:"?",label:t("noLang"),n:0}; lanes.push(other); if(cnt.has("?")) lanes.push(unk);
  for(const d of rows){ d.lane=d.lang==="?"?unk:lanes.find(l=>l.k===d.lang)||other; d.lane.n++; }
  const ML=wide?92:64, MR=wide?96:58, PW=W-ML-MR, TOP=34;
  const x=d3.scaleLinear().domain([-800,1700,1800,1900,1950,2000,2026]).range([0,.05,.16,.38,.6,.86,1].map(v=>ML+v*PW)).clamp(true);
  let y=TOP; const live=lanes.filter(l=>l.n); for(const l of live){ l.h=Math.max(44,Math.sqrt(l.n)*(wide?13:17)); l.y=y; y+=l.h; }
  const H=y+10, noYear=rows.filter(d=>d.year==null).length;
  for(const d of rows){ d.tx=d.year==null?ML+PW+MR/2:x(d.year); d.ty=d.lane.y+d.lane.h/2; d.x=d.tx; d.y=d.ty+(Math.random()-.5)*d.lane.h*.6; }
  const sim=d3.forceSimulation(rows).force("x",d3.forceX(d=>d.tx).strength(d=>d.year==null?.15:.9)).force("y",d3.forceY(d=>d.ty).strength(.06)).force("c",d3.forceCollide(d=>d.r+1.2)).stop();
  for(let i=0;i<220;i++){ sim.tick(); for(const d of rows){ d.y=Math.max(d.lane.y+d.r+2,Math.min(d.lane.y+d.lane.h-d.r-2,d.y)); if(d.year==null) d.x=Math.max(ML+PW+d.r+4,Math.min(W-d.r-2,d.x)); } }
  const at=new Map(rows.map(d=>[d.id,d]));
  box.innerHTML="";
  const svg=d3.select(box).append("svg").attr("width",W).attr("height",H).attr("role","img").attr("aria-label",t("mapLanes"));
  svg.append("defs").html('<marker id="m-arr-hot" class="m-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1L10 5L0 9z" fill="var(--accent)"/></marker><marker id="m-arr-up" class="m-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1L10 5L0 9z" fill="var(--ink)"/></marker>');
  const root=svg.append("g"), back=root.append("g"), linkG=root.append("g"), extraG=root.append("g"), nodeG=root.append("g");
  for(const yr of [1700,1800,1900,1950,2000]){ back.append("line").attr("class","lane-tick").attr("x1",x(yr)).attr("x2",x(yr)).attr("y1",TOP-6).attr("y2",H-10); back.append("text").attr("class","lane-cap").attr("x",x(yr)).attr("y",TOP-12).attr("text-anchor","middle").text(yr); }
  back.append("line").attr("class","lane-rule").attr("x1",ML+PW).attr("x2",ML+PW).attr("y1",TOP-6).attr("y2",H-10);
  back.append("text").attr("class","lane-cap hot").attr("x",ML+PW+MR/2).attr("y",TOP-12).attr("text-anchor","middle").text(t("noYear")+" "+noYear);
  for(const l of live){ back.append("line").attr("class","lane-rule").attr("x1",0).attr("x2",W).attr("y1",l.y).attr("y2",l.y);
    back.append("text").attr("class","lane-name").attr("x",0).attr("y",l.y+18).text(l.label); back.append("text").attr("class","lane-cap hot").attr("x",0).attr("y",l.y+34).text(l.n); }
  const arc=(a,b)=>{ const dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy)||1, bow=Math.min(70,len*.22), s=dx>=0?1:-1; return "M"+a.x+" "+a.y+"Q"+((a.x+b.x)/2+dy/len*bow*s)+" "+((a.y+b.y)/2-dx/len*bow*s)+" "+b.x+" "+b.y; };
  const ls=linkG.selectAll("path").data(lines.filter(l=>at.has(l.s)&&at.has(l.t))).join("path").attr("class","mlink lane").attr("d",l=>arc(at.get(l.s),at.get(l.t)));
  const ns=nodeG.selectAll("g").data(rows).join("g").attr("class",d=>"mnode item"+(d.own?" own":"")).attr("transform",d=>"translate("+d.x+","+d.y+")");
  ns.append("circle").attr("r",d=>d.r); ns.append("text").attr("class","it").text(d=>name(d.n)); ns.append("title").text(d=>name(d.n)+(d.year!=null?" · "+d.year:""));
  const rank=rows.slice().sort((a,b)=>b.own-a.own||deg.get(b.id)-deg.get(a.id)); let focus=null, zt=0;
  const cull=()=>{ const z=d3.zoomTransform(svg.node()), placed=[], on=new Set(), hit=(a,b,c,e)=>{ for(const q of placed) if(a<q[2]&&c>q[0]&&b<q[3]&&e>q[1]) return true; return false; };
    for(const d of (focus?rank.filter(v=>focus.has(v.id)).concat(rank.filter(v=>!focus.has(v.id))):rank)){ const px=d.x*z.k+z.x, py=d.y*z.k+z.y; if(px<0||py<0||px>W||py>H) continue;
      const x0=px+d.r+3, y0=py-10, x1=x0+tw(name(d.n),12.5)+4, y1=py+6; if(hit(x0-3,y0-2,x1+3,y1+2)) continue; placed.push([x0,y0,x1,y1]); on.add(d.id); }
    ns.classed("lab",d=>on.has(d.id)); };
  const zoom=d3.zoom().scaleExtent([1,8]).translateExtent([[0,0],[W,H]]).on("zoom",ev=>{ root.attr("transform",ev.transform); svg.selectAll(".m-arr").attr("markerWidth",(8/ev.transform.k).toFixed(2)).attr("markerHeight",(8/ev.transform.k).toFixed(2)); root.style("--ms",(1/ev.transform.k).toFixed(3)).style("--ds",Math.pow(1/ev.transform.k,.7).toFixed(3)); clearTimeout(zt); zt=setTimeout(cull,90); });
  svg.call(zoom).on("dblclick.zoom",null);
  const info=$("map-info");
  const show=id=>{ extraG.selectAll("*").remove(); focus=null; ns.classed("found",false); mapSel=id; const d=id&&at.get(id);
    if(!d){ mapSel=null; ns.classed("dim",false).classed("on",false).classed("up",false); ls.classed("dim",false); info.innerHTML='<p class="hint">'+t("lanesHint")+'</p>'; cull(); return; }
    const up=[], dn=[]; for(const l of lines){ if(l.t===id&&at.has(l.s)) up.push(l.s); if(l.s===id&&at.has(l.t)) dn.push(l.t); }
    focus=new Set([id].concat(up,dn)); const upS=new Set(up.filter(u=>!dn.includes(u))); ns.classed("dim",v=>!focus.has(v.id)).classed("on",v=>focus.has(v.id)).classed("up",v=>upS.has(v.id)); ls.classed("dim",true);
    for(const u of up) extraG.append("path").attr("class","mlink hot up").attr("d",arc(at.get(u),d)).attr("marker-end","url(#m-arr-up)");
    for(const v of dn) extraG.append("path").attr("class","mlink hot").attr("d",arc(d,at.get(v))).attr("marker-end","url(#m-arr-hot)");
    const chips=l=>'<ul class="chips">'+l.map(v=>'<li><a class="chip" href="#'+esc(v)+'">'+esc(name(N.get(v)))+'</a></li>').join("")+'</ul>';
    info.innerHTML='<p class="who">'+link(d.n)+' <span class="by">'+esc([life(d.n),d.lang!=="?"?lg(d.lang):"",d.year!=null?d.year:""].filter(Boolean).join(" · "))+'</span></p>'+(up.length?'<span class="cap"><i class="sw up" aria-hidden="true"></i>'+t("up")+' '+up.length+'</span>'+chips(up):"")+(dn.length?'<span class="cap"><i class="sw dn" aria-hidden="true"></i>'+t("down")+' '+dn.length+'</span>'+chips(dn):"");
    cull(); };
  ns.on("click",(ev,d)=>{ ev.stopPropagation(); show(mapSel===d.id?null:d.id); }); svg.on("click",()=>show(null));
  mapFind({ items:v=>{ const out=[]; for(const d of rows){ let s=fscore(d.n,v), o=alt(d.n)||""; if(s===9){ for(const bk of booksOf(d.id)){ const t2=fscore(bk,v); if(t2<s){ s=t2+1; o=name(bk); } } } if(s<9) out.push([s,d.own,{id:d.id,k:t("author"),name:name(d.n),o}]); }
      return out.sort((x,y)=>x[0]-y[0]||y[1]-x[1]).map(x=>x[2]); },
    pick:id=>{ const d=at.get(id); if(!d) return; show(id); const z=d3.zoomTransform(svg.node()), k=Math.max(z.k,2.5);
      svg.call(zoom.transform,d3.zoomIdentity.translate(W/2-d.x*k,H/2-d.y*k).scale(k)); cull();
      ns.classed("found",v=>v.id===id); mapReveal(ns.filter(v=>v.id===id).node()); } });
  $("map-count").textContent=t("mapCount")(rows.length,0,ls.size()).replace(" · 0 個圈","").replace(" · 0 circles","");
  show(mapSel&&at.has(mapSel)?mapSel:null);
}
/* sunburst: question (母題) > theme > book. A theme sits under the first question it belongs to; a book appears under each of its themes.
   At the top only two rings are drawn (questions, themes) and themes with one or two books are folded into one wedge per question;
   books appear once a question or a theme is at the centre. The black edge on a wedge is the share of its books the reader has read.
   Click a wedge to make it the centre, click the centre to step back out. */
let sunAt="root";
function drawSun(){
  const box=$("map"), d3=window.d3, W=Math.max(300,box.clientWidth), S=Math.min(W,Math.max(360,Math.min(760,window.innerHeight-150))), R=S/2-6;
  const ms=new Map(), tree={id:"root",children:[]};
  const mnode=id=>{ let m=ms.get(id); if(!m){ m={id,kind:"motif",children:[]}; ms.set(id,m); tree.children.push(m); } return m; };
  for(const x of N.values()){ if(x.type!=="theme") continue; const bs=inn(x.id,"theme").map(e=>N.get(e.source)).filter(b=>b&&b.type==="book"); if(!bs.length) continue;
    const e=out(x.id,"motif")[0]; mnode(e?e.target:"g-none").children.push({id:x.id,kind:"theme",children:bs.map(b=>({id:b.id,kind:"book"}))}); }
  const bare=allBooks().filter(b=>!out(b.id,"theme").length); if(bare.length) mnode("g-none").children.push({id:"t-none",kind:"theme",children:bare.map(b=>({id:b.id,kind:"book"}))});
  const atTop=sunAt==="root"||!tree.children.some(m=>m.id===sunAt||m.children.some(x=>x.id===sunAt));
  if(atTop){ sunAt="root"; for(const m of tree.children){ const small=m.children.filter(x=>x.children.length<=2); if(small.length>=3){ m.children=m.children.filter(x=>x.children.length>2).concat([{id:m.id,kind:"more",n:small.length,children:small.flatMap(x=>x.children)}]); } } }
  const full=d3.hierarchy(tree).sum(d=>d.children?0:1).sort((a,b)=>(a.data.kind==="more")-(b.data.kind==="more")||b.value-a.value);
  const cur=atTop?full:full.descendants().find(d=>d.data.id===sunAt&&(d.data.kind==="motif"||d.data.kind==="theme"));
  const sub=cur.copy().sum(d=>d.children?0:1).sort((a,b)=>(a.data.kind==="more")-(b.data.kind==="more")||b.value-a.value); d3.partition().size([2*Math.PI,1])(sub);
  const depthMax=atTop?2:sub.height, band=[.2].concat(depthMax===2?[.55,1]:[1]), r0=d=>band[d.depth-1]*R, r1=d=>band[d.depth]*R;
  const shown=sub.descendants().filter(d=>d.depth&&d.depth<=depthMax);
  const label=d=>d.data.kind==="more"?t("sunMore")(d.data.n):d.data.id==="root"?t("sunAll"):d.data.id==="g-none"?t("ungrouped"):d.data.id==="t-none"?t("noTheme"):name(N.get(d.data.id));
  const read=b=>stOf(N.get(b)).status!=="待讀";
  const tally=d=>{ const all=new Set(d.leaves().map(v=>v.data.id)); let k=0; for(const b of all) if(read(b)) k++; return {n:all.size,k}; };
  box.innerHTML=""; box.classList.remove("dense");
  const svg=d3.select(box).append("svg").attr("width",W).attr("height",S).attr("role","img").attr("aria-label",t("mapSun"));
  const g=svg.append("g").attr("transform","translate("+W/2+","+S/2+")");
  const arc=d3.arc().startAngle(d=>d.x0).endAngle(d=>d.x1).innerRadius(r0).outerRadius(r1).padAngle(d=>Math.min((d.x1-d.x0)/2,.005)).padRadius(R/2);
  const info=$("map-info");
  const cls=d=>{ if(d.data.kind!=="book") return "sun "+(d.data.kind==="more"?"theme more":d.data.kind); const s=stOf(N.get(d.data.id)).status; return "sun book"+(s==="在讀"?" now":s!=="待讀"?" own":"")+(mapSel===d.data.id?" sel":""); };
  const ws=g.selectAll("path.sun").data(shown).join("path").attr("class",cls).attr("d",arc);
  ws.append("title").text(label);
  /* the share already read, as a heavy edge on the outside of each wedge that is not itself a book */
  const edge=d3.arc().innerRadius(d=>r1(d)-4).outerRadius(d=>r1(d)).startAngle(d=>d.x0).endAngle(d=>d.x0+(d.x1-d.x0)*d.share);
  g.selectAll("path.sun-read").data(shown.filter(d=>d.data.kind!=="book"&&d.depth===depthMax||(!atTop&&d.data.kind==="theme")).map(d=>{ const c=tally(d); d.share=c.n?c.k/c.n:0; return d; }).filter(d=>d.share>0)).join("path").attr("class","sun-read").attr("d",edge);
  const go=d=>{ if(d.data.kind==="book"){ mapSel=mapSel===d.data.id?null:d.data.id; ws.attr("class",cls); pick(); } else { sunAt=d.data.id; mapSel=null; drawSun(); } };
  ws.on("click",(ev,d)=>{ ev.stopPropagation(); go(d); })
    .on("pointerenter",(ev,d)=>{ if(ev.pointerType!=="mouse") return; if(d.data.kind==="book"){ const id=d.data.id; ws.classed("same",v=>v.data.kind==="book"&&v.data.id===id); peek(N.get(id)); } else { const c=tally(d); info.innerHTML='<p class="who"><span class="nm">'+esc(label(d))+'</span> <span class="by">'+esc(t("sunTally")(c.n,c.k))+'</span></p>'; } })
    .on("pointerleave",()=>{ ws.classed("same",false); pick(); });
  const up=cur.parent?(cur.parent.data.id):null;
  const c=g.append("g").attr("class","sun-mid"+(up?" can":"")).on("click",()=>{ if(up){ sunAt=up; mapSel=null; drawSun(); } });
  c.append("circle").attr("r",band[0]*R-3);
  const ct=tally(sub);
  c.append("text").attr("class","gt").attr("text-anchor","middle").attr("dy","-.3em").text(clip(label(sub),Math.max(4,Math.floor(band[0]*R*2/15))));
  c.append("text").attr("class","gc").attr("text-anchor","middle").attr("dy","1.3em").text(t("nBooks")(ct.n));
  if(up) c.append("text").attr("class","gc back").attr("text-anchor","middle").attr("dy","3em").text(t("sunBack"));
  /* names run outward along the wedge, only where the wedge is tall enough to hold a line of text; the outer ring may use its full depth */
  const lab=g.append("g").attr("class","sun-lab");
  for(const d of shown){ const mid=(r0(d)+r1(d))/2, tall=(d.x1-d.x0)*mid, room=r1(d)-r0(d)-14; if(tall<14||room<24) continue;
    const a=(d.x0+d.x1)/2*180/Math.PI-90, flip=a>90, bk=d.data.kind==="book", fs=d.data.kind==="motif"?13.5:12.5, s=clip(label(d),room/fs), on=bk&&/ own| now/.test(cls(d));
    lab.append("text").attr("class",bk?(on?"on":"bk"):d.data.kind==="more"?"more":d.data.kind).attr("transform","rotate("+a+") translate("+mid+",0) rotate("+(flip?180:0)+")").attr("text-anchor","middle").attr("dy",".35em").style("font-size",fs+"px").text(s); }
  const card=b=>'<p class="who">'+link(b)+' <span class="by">'+authorsOf(b.id).map(link).join(L==="zh"?"、":", ")+'</span>'+marks(b)+'</p><ul class="chips">'+out(b.id,"theme").map(e=>'<li><a class="chip" href="#'+esc(e.target)+'">'+esc(name(N.get(e.target)))+'</a></li>').join("")+'</ul>';
  function peek(b){ info.innerHTML=card(b); }
  function pick(){ const b=mapSel&&N.get(mapSel); info.innerHTML=b&&b.type==="book"?card(b):'<p class="hint">'+t(atTop?"sunHint":"sunHint2")+'</p>'; }
  pick();
  mapFind({ items:v=>{ const out=[], seen=new Set();
      for(const x of N.values()){ if(x.type==="motif"||x.type==="theme"){ if(!full.descendants().some(d=>d.data.id===x.id&&d.data.kind===x.type)) continue; const s=fscore(x,v); if(s<9) out.push([s+.5,{id:x.id,k:t(x.type),name:name(x),o:""}]); } }
      for(const b of allBooks()){ let s=fscore(b,v), o=authorsOf(b.id).map(name).join(L==="zh"?"、":", "); if(s===9) for(const a of authorsOf(b.id)){ const t2=fscore(a,v); if(t2+1<s) s=t2+1; } if(s<9&&!seen.has(b.id)){ seen.add(b.id); out.push([s,{id:b.id,k:t("book"),name:name(b),o}]); } }
      return out.sort((x,y)=>x[0]-y[0]).map(x=>x[1]); },
    pick:id=>{ const n=N.get(id); if(!n) return;
      if(n.type==="book"){ const e=out(id,"theme").find(e=>full.descendants().some(d=>d.data.id===e.target&&d.data.kind==="theme")); sunAt=e?e.target:"t-none"; mapSel=id; }
      else { sunAt=id; mapSel=null; }
      drawSun(); mapReveal(document.querySelector("#map path.sun.sel")||$("map")); } });
  $("map-count").textContent=t("sunCount")(ct.n,ct.k);
  /* the same levels as a list, so the picture can be walked with the keyboard */
  const kids=(sub.children||[]).filter(d=>d.data.kind!=="book");
  const nav=$("map-groups"); if(nav){ nav.innerHTML=(up?'<li><button type="button" class="chip gbtn" data-s="'+esc(up)+'">'+t("sunBack")+'</button></li>':"")+kids.map(d=>'<li><button type="button" class="chip gbtn" data-s="'+esc(d.data.id)+'">'+esc(label(d))+'<span class="count">'+tally(d).n+'</span></button></li>').join("");
    nav.onclick=ev=>{ const b=ev.target.closest("button[data-s]"); if(!b) return; sunAt=b.dataset.s; mapSel=null; drawSun(); }; }
}
