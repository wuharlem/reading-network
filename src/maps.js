
/* ---------- maps (DESIGN.md section 12) ----------
   Two pictures, each drawing one kind of thing: "lanes" = writers on a timeline with the lines of influence between them,
   "sun" = a sunburst of question > theme > book. Both are drawn in maps2.js; this file holds what they share.
   The addresses of two earlier maps (map-lineage, map-books) still lead to the ones that replaced them. */
const MAPS={"map-lanes":"lanes","map-sun":"sun","map-lineage":"lanes","map-books":"sun"};
const MAPT={lanes:"mapLanes",sun:"mapSun"};
let mapSel=null;
/* influence between writers. A line on a book counts for the book's writers; cite and mention run from the citing side, so they are turned round */
function authorLines(){ const m=new Map(), who=id=>{ const n=N.get(id); return !n?[]:n.type==="author"?[id]:n.type==="book"?authorsOf(id).map(x=>x.id):[]; };
  for(const l of OUT.values()) for(const e of l){ if(!isLin(e.type)) continue; const up=e.type==="influence"?e.source:e.target, dn=e.type==="influence"?e.target:e.source;
    for(const a of who(up)) for(const b of who(dn)) if(a!==b) m.set(a+">"+b,{s:a,t:b}); }
  return [...m.values()]; }
function mapPage(kind){
  const tabs=[["map-lanes",t("mapLanes")],["map-sun",t("mapSun")]], find=t(kind==="lanes"?"findLanes":"findSun");
  return '<div class="head"><a class="back" href="#top">'+t("home")+'</a><span class="kind">'+t("maps")+'</span><h1>'+t(MAPT[kind])+'</h1><p class="sub">'+t(MAPT[kind]+"Sub")+'</p></div>'+
    '<ul class="chips">'+tabs.map(x=>'<li><a class="chip" href="#'+x[0]+'"'+(MAPS[x[0]]===kind?' aria-current="page"':"")+'>'+esc(x[1])+'</a></li>').join("")+'</ul>'+
    '<section><div class="mapbar"><div class="search mfind"><input id="map-q" type="search" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="map-q-list" aria-autocomplete="list" placeholder="'+esc(find)+'" aria-label="'+esc(find)+'"><ul id="map-q-list" role="listbox" hidden></ul></div><span class="cap" id="map-count"></span></div>'+
    '<div id="map" class="map" data-kind="'+kind+'"></div><div id="map-info" class="mapinfo" aria-live="polite"></div></section>'+
    (kind==="sun"?'<section><h2>'+t("sunLevels")+'</h2><ul class="chips" id="map-groups"></ul></section>':"");
}
function drawMap(kind){
  const box=$("map"); if(!box) return;
  if(!window.d3){ box.innerHTML='<p class="hint pending">'+t("mapFail")+'</p>'; return; }
  return kind==="lanes"?drawLanes():drawSun();
}
