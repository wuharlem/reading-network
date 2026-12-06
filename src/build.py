# Builds the reading-network page from the base page (public layout): "private" adds the personal layer, both get the two maps.
# usage: python3 -I src/build.py <base.html> <out dir> personal|public [data url]
#   personal (alias: private) adds the "my books" layer: reading status, rating and load, kept in the browser's localStorage
#   data url defaults to "data.json" beside the page; pass a full URL to read the data from somewhere else
#   maps.js, maps2.js and paths.js must sit beside this file
#   environment (optional): SITE_URL, SITE_REPO, DATA_REPO, see below
import sys, re, json, os
base, out, mode = sys.argv[1:4]
assert mode in ("personal", "private", "public"), "mode must be personal or public"
DATA_URL = sys.argv[4] if len(sys.argv) > 4 else "data.json"
PRIV = mode != "public"
s = open(base, encoding='utf-8').read()

def rep(a, b, count=1):
    global s
    assert s.count(a) >= 1, 'missing: ' + a[:70]
    assert count == 0 or s.count(a) == count, 'count %d: %s' % (s.count(a), a[:70])
    s = s.replace(a, b)

def prep(a, b):
    if PRIV: rep(a, b)


# where the page lives and which repositories its footer points to (all optional, set by the deploy workflow):
#   SITE_URL  the public address of the page; with it the page gets og:url and og:image (<SITE_URL>og.png)
#   SITE_REPO, DATA_REPO  "owner/name" on GitHub; default to the original project's repositories
def gh(v, default):
    v = os.environ.get(v, '').strip() or default
    assert re.fullmatch(r'[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+', v), 'not an owner/name repository: ' + v
    return 'https://github.com/' + v
SITE_URL = os.environ.get('SITE_URL', '').strip()
assert not SITE_URL or re.fullmatch(r'https://[A-Za-z0-9._~/%-]+', SITE_URL), 'SITE_URL must be an https address'
if SITE_URL and not SITE_URL.endswith('/'): SITE_URL += '/'
rep('<!--SITE_META-->\n', '<meta property="og:url" content="%s">\n<meta property="og:image" content="%sog.png">\n' % (SITE_URL, SITE_URL) if SITE_URL else '')
rep('const REPO="https://github.com/wuharlem/reading-network", DATA_REPO="https://github.com/wuharlem/reading-network-data";',
    'const REPO=%s, DATA_REPO=%s;' % (json.dumps(gh('SITE_REPO', 'wuharlem/reading-network')), json.dumps(gh('DATA_REPO', 'wuharlem/reading-network-data'))))

CSS = r'''
/* ---- personal layer (private page only; see DESIGN.md section 10) ---- */
.nav{display:flex;gap:18px;font-family:var(--mono);font-size:12px;letter-spacing:.08em}
.nav a{text-decoration:none;padding:6px 0;border-bottom:2px solid transparent}
.nav a[aria-current="page"]{border-bottom-color:var(--accent)}
.mark{font-family:var(--mono);font-size:12px;letter-spacing:.06em;color:var(--ink-soft);white-space:nowrap}
.mark.on{color:var(--accent)}
.mark.pick{border:1px dashed var(--muted);padding:1px 7px;color:var(--ink-soft)}
.seg{display:flex;flex-wrap:wrap;gap:6px}
.seg button{min-height:36px;padding:4px 14px;font-size:14px}
.seg button[aria-pressed="true"]{background:var(--ink);color:var(--bg)}
dd input{width:11em;max-width:100%;border-bottom:1px solid var(--muted);padding:4px 2px}
dd .why{display:block;font-size:14px;color:var(--ink-soft);max-width:40em}
.est{color:var(--muted)}
a.chip[aria-current="page"]{background:var(--ink);color:var(--bg)}
a.chip .count{color:inherit;margin-left:6px}
.col{display:flex;flex-direction:column;gap:var(--s1);min-width:0}
#store-note{max-width:1040px;margin:var(--s2) auto 0;padding:0 20px}
.ovrow{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;padding:3px 0}
.ovrow .cap{width:3.5em}
.ovrow .seg button{min-height:32px;padding:2px 12px}
.seg button.soft{border-style:dashed;color:var(--ink-soft)}
/* maps (DESIGN.md section 12) */
.mfind{flex:1 1 220px;max-width:340px;margin-left:0}
#map-q-list{position:absolute;z-index:5;top:calc(100% + 6px);left:0;right:0;margin:0;padding:0;list-style:none;background:var(--bg);border:1px solid var(--ink);box-shadow:6px 6px 0 color-mix(in oklch,var(--ink) 12%,transparent);max-height:50vh;overflow-y:auto}
#map-q-list li{display:flex;gap:12px;align-items:baseline;padding:10px 14px;cursor:pointer;border-bottom:1px solid var(--line)}
#map-q-list li:last-child{border-bottom:none}
#map-q-list li[aria-selected="true"],#map-q-list li:hover{background:var(--ink);color:var(--bg)}
#map-q-list li[aria-selected="true"] .k,#map-q-list li:hover .k,#map-q-list li[aria-selected="true"] .o,#map-q-list li:hover .o{color:inherit}
#map-q-list .k{flex:none;width:3.6em;font-family:var(--mono);font-size:11px;letter-spacing:.08em;color:var(--accent)}
#map-q-list .o{color:var(--ink-soft);font-size:14px}
#map-q-list .none{color:var(--ink-soft);cursor:default}
.mnode.found circle{stroke:var(--accent);stroke-width:3;transform:scale(calc(var(--ds,1)*1.6))}
.mnode.found .it{display:block;fill:var(--accent);font-weight:700}
.mapbar{display:flex;flex-wrap:wrap;align-items:center;gap:var(--s2);justify-content:space-between}
.map{border-top:1px solid var(--ink);border-bottom:1px solid var(--ink);overflow:hidden;touch-action:none}
.map svg{display:block;cursor:grab}
.mnode{cursor:pointer;transition:opacity .15s}
.mnode.grp circle{fill:var(--bg);stroke:var(--ink);stroke-width:1;vector-effect:non-scaling-stroke;transition:fill .15s}
.mnode.grp:hover circle{fill:var(--hover)}
.mnode .gt{font-family:var(--display);font-weight:700;font-size:calc(14px*var(--ms,1));fill:var(--ink);paint-order:stroke;stroke:var(--bg);stroke-width:calc(4px*var(--ms,1))}
.mnode .gc{font-family:var(--mono);font-size:calc(11px*var(--ms,1));fill:var(--accent)}
.mnode.item circle{fill:var(--line);stroke:var(--bg);stroke-width:1;vector-effect:non-scaling-stroke;transform:scale(var(--ds,1))}
.mnode.item.own circle{fill:var(--ink)}
.mnode.item.now circle{fill:var(--accent)}
.map[data-kind="lineage"] .mnode.item circle{fill:var(--muted)}
.map[data-kind="lineage"] .mnode.item.own circle{fill:var(--ink)}
.mnode .it{display:none;font-family:var(--body);font-size:calc(12.5px*var(--ms,1));fill:var(--ink-soft);paint-order:stroke;stroke:var(--bg);stroke-width:calc(3px*var(--ms,1));transform:translate(calc(8px*var(--ms,1)),calc(4px*var(--ms,1)))}
.mnode.own .it{fill:var(--ink);font-weight:500}
.mnode.lab .it{display:block}
.mnode.dim{opacity:.22}
.mnode.on.item circle{stroke:var(--accent);stroke-width:2}
.mnode.on.grp circle{stroke:var(--accent);stroke-width:2}
.mhull circle{fill:color-mix(in oklch,var(--ink) 3%,transparent);stroke:var(--line);stroke-width:1;vector-effect:non-scaling-stroke}
.mhull text{font-family:var(--mono);font-size:calc(12px*var(--ms,1));letter-spacing:.08em;fill:var(--accent);text-anchor:middle;cursor:pointer;paint-order:stroke;stroke:var(--bg);stroke-width:calc(4px*var(--ms,1))}
.mlink{stroke:var(--muted);stroke-opacity:.2;fill:none}
.mlink.agg{stroke-opacity:.3}
.mlink.dim{stroke-opacity:.08}
.mlink.hot{stroke:var(--accent);stroke-opacity:.9;stroke-width:1.5;vector-effect:non-scaling-stroke}
.mapinfo{display:flex;flex-direction:column;gap:var(--s1);min-height:72px;padding:var(--s2) 0;border-bottom:1px solid var(--line)}
.mapinfo .who{margin:0;display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline}
.mapinfo .who>a{font-family:var(--display);font-size:24px;font-weight:700;line-height:1.25}
.mapinfo .by{color:var(--ink-soft);font-size:14px}
button.chip.gbtn{min-height:0;padding:6px 14px;font-size:15px;border-color:var(--ink)}
button.chip.gbtn[aria-pressed="true"]{background:var(--ink);color:var(--bg)}
button.chip .count{color:inherit;margin-left:6px}
.lane-rule{stroke:var(--ink);stroke-width:1;vector-effect:non-scaling-stroke}
.lane-tick{stroke:var(--line);stroke-width:1;vector-effect:non-scaling-stroke}
.lane-cap{font-family:var(--mono);font-size:calc(11px*var(--ms,1));letter-spacing:.06em;fill:var(--muted)}
.lane-cap.hot{fill:var(--accent)}
.lane-name{font-family:var(--display);font-weight:700;font-size:calc(15px*var(--ms,1));fill:var(--ink)}
.map[data-kind="lanes"] .mnode.item circle{fill:var(--muted)}
.map[data-kind="lanes"] .mnode.item.own circle{fill:var(--ink)}
.mlink.hot.up{stroke:var(--ink)}
.mnode.on.up.item circle{stroke:var(--ink)}
.sw{display:inline-block;width:20px;border-top:2px solid var(--accent);vertical-align:middle;margin-right:6px}
.sw.up{border-top-color:var(--ink)}
.mlink.lane{stroke-opacity:.1;stroke-width:1;vector-effect:non-scaling-stroke}
.mlink.lane.dim{stroke-opacity:.03}
.sun{stroke:var(--bg);stroke-width:1;cursor:pointer;transition:fill .15s}
.sun.motif{fill:var(--bg);stroke:var(--ink)}
.sun.theme{fill:var(--hover);stroke:var(--line)}
.sun.motif:hover,.sun.theme:hover{fill:var(--line)}
.sun.book{fill:var(--line)}
.map.dense .sun.book{stroke-width:.35}
.sun.book.own{fill:var(--ink)}
.sun.book.now{fill:var(--accent)}
.sun.book:hover,.sun.book.sel,.sun.book.same{stroke:var(--accent);stroke-width:2}
.sun.more{fill:var(--bg);stroke:var(--line);stroke-dasharray:3 3}
.sun-read{fill:var(--ink);pointer-events:none}
.sun-lab text.more{fill:var(--muted)}
.sun-mid .gc.back{fill:var(--muted)}
.mapinfo .nm{font-family:var(--display);font-size:24px;font-weight:700;line-height:1.25}
.sun-mid circle{fill:var(--bg);stroke:var(--ink);stroke-width:1}
.sun-mid.can{cursor:pointer}
.sun-mid.can:hover circle{fill:var(--hover)}
.sun-mid .gt{font-family:var(--display);font-weight:700;font-size:15px;fill:var(--ink)}
.sun-mid .gc{font-family:var(--mono);font-size:11px;fill:var(--accent)}
.sun-lab text{pointer-events:none;font-family:var(--body);fill:var(--ink-soft)}
.sun-lab text.motif{font-family:var(--display);font-weight:700;fill:var(--ink)}
.sun-lab text.on{fill:var(--bg)}
.sun-lab text.bk{fill:var(--ink)}
/* paths (DESIGN.md section 15) */
.pathf{display:flex;flex-wrap:wrap;gap:var(--s1) var(--s2);align-items:flex-end;padding-top:var(--s2)}
.pathf label{flex:1 1 16em;display:flex;flex-direction:column;gap:4px}
.pathf button{flex:none}
.pathl{list-style:none;margin:0;padding:0}
.pathl .pn{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;padding:10px 0}
.pathl .pn .cap{width:4.5em;flex:none}
.pathl .pn>a{font-family:var(--display);font-size:21px;font-weight:700;line-height:1.3}
.pathl .pn .by{color:var(--ink-soft);font-size:14px}
.pathl .via{margin-left:calc(2.25em - 1px);border-left:2px solid var(--accent);padding:4px 0 4px calc(2.25em + 12px);display:flex;flex-direction:column;gap:2px;font-family:var(--mono);font-size:12px;letter-spacing:.06em;color:var(--accent)}
.pathl .via .n{font-family:var(--body);font-size:14px;letter-spacing:0;color:var(--ink-soft);max-width:40em}
h2 .arrow{font-style:normal;color:var(--accent)}
.fromhere{margin:0;font-family:var(--mono);font-size:12px;letter-spacing:.08em}
'''
rep('footer{max-width:1040px;', CSS + 'footer{max-width:1040px;')

rep('''  <div class="search">
    <input id="q"''', '''  <nav class="nav" id="nav"></nav>
  <div class="search">
    <input id="q"''')
prep('<main id="main" tabindex="-1">', '<p class="hint pending" id="store-note" hidden></p>\n<main id="main" tabindex="-1">')
prep('<footer><p class="hint" id="foot">', '<footer id="footer"><p class="hint" id="foot">')

# words
ZH = '''mine:"我的書",findLanes:"在圖上找作者或書…",findSun:"在圖上找書、作者或主題…",findNone:q=>"這張圖上沒有「"+q+"」",graph:"全圖與分析",maps:"地圖",mapBooks:"主題地圖",mapLineage:"譜系圖",mapOld:"舊的完整網絡與分析",mapBooksSub:"只畫書。每個圈是一個問題，點開才攤出裡面的書；共用主題的書靠在一起。",mapLineageSub:"只畫作者和影響線。每個圈是一個年代，照時間排；圈之間的線越粗表示影響線越多，點開才攤出人。",noYear:"年代不明",sample:"樣張：",mapLanes:"譜系時間軸",mapSun:"主題旭日圖",mapLanesSub:"橫的是時間（作者在這裡最早一本書的出版年），直的是寫作語言，一條語言一道。弧線是影響。",mapSunSub:"由內到外是問題、主題、書。點一塊把它放到中心，點中心退回上一層。一本書有幾個主題就出現幾次。",otherLang:"其他語言",noLang:"語言不明",noTheme:"沒有主題",sunAll:"全部",lanesHint:"點一個點看他受誰影響、又影響了誰：黑線是影響他的人，紅線是他影響的人。可以縮放和拖曳。",sunHint:"內圈是問題，外圈是主題。外緣的黑邊是你讀過的比例。點一塊進去看裡面的書。",sunHint2:"黑色是你讀過的書，紅色是在讀。點一本書看它是誰；同一本書出現在幾個主題時，滑過會一起亮。",sunCount:(n,k)=>n+" 本書 · 你讀過 "+k+" 本",sunTally:(n,k)=>n+" 本書"+(k?"，你讀過 "+k+" 本":""),sunMore:n=>"其他 "+n+" 個主題",sunBack:"← 回上一層",sunLevels:"這一層有什麼",openAll:"全部展開",closeAll:"全部收合",mapHint:"點一個圈把它展開，點圈上方的名稱收回去。點一個點看它連到誰。可以拖曳和縮放。",mapGroups:"所有的圈",mapGroupsHint:"也可以從這裡展開或收合。",ungrouped:"還沒歸到問題的",mapFail:"畫圖用的函式庫沒有載入，請重新整理。",mapCount:(a,b,l)=>a+" 個 · "+b+" 個圈"+(l?" · "+l+" 條線":""),pick:"Claude 推薦",myRead:"我的閱讀",status:"狀態",rating:"評分",fin:"讀完日期",readLang:"我讀的語言",translator:"譯者",series:"系列",load:"我的負擔",diff:"書的難度",rec:"建議閱讀語言",est:"（估）",yours:"（你改的）",recent:"最近讀完",translated:"譯作",form:"形式",avg:"平均評分",all:"全部",noneHere:"這裡還沒有書。",before:"讀之前",editHint:"實線框是你自己選的，虛線框是 Claude 估的。點一下換成你的，再點一次同一格就取消。",localOnly:"閱讀狀態和評分只存在這個瀏覽器裡，換瀏覽器或清除網站資料就會不見。",localNote:"沒有連上雲端儲存：閱讀狀態和評分暫時讀不到，這裡改的只留在這個瀏覽器。",saveFail:"這次的修改沒有存進去，請再試一次。",graphTitle:"全圖與分析",
  '''
EN = '''mine:"My books",findLanes:"Find a writer or book on this map…",findSun:"Find a book, writer or theme…",findNone:q=>'Not on this map: "'+q+'"',graph:"Graph and analysis",maps:"Maps",mapBooks:"Map of themes",mapLineage:"Map of lineage",mapOld:"The old full graph and analysis",mapBooksSub:"Books only. Each circle is a question; open one to see its books. Books sharing themes sit close.",mapLineageSub:"Writers and lines of influence only. Each circle is a period, in order of time; a thicker line between circles means more lines. Open one to see the people.",noYear:"Period unknown",sample:"Sample: ",mapLanes:"Lineage on a timeline",mapSun:"Sunburst of themes",mapLanesSub:"Across is time (the writer's earliest book here), down is the language they wrote in, one lane each. Arcs are influence.",mapSunSub:"From the centre out: question, theme, book. Click a wedge to centre it, click the centre to step back. A book appears once for each of its themes.",otherLang:"Other languages",noLang:"Language unknown",noTheme:"No theme",sunAll:"All",lanesHint:"Click a dot to see who shaped them (black lines) and whom they shaped (red lines). Zoom and drag.",sunHint:"Inner ring: questions. Outer ring: themes. The black edge is the share you have read. Click a wedge to see its books.",sunHint2:"Black is what you have read, red what you are reading. Click a book to see what it is; a book under several themes lights up together on hover.",sunCount:(n,k)=>n+" books · "+k+" read",sunTally:(n,k)=>n+" books"+(k?", "+k+" read":""),sunMore:n=>n+" more themes",sunBack:"← Back",sunLevels:"At this level",openAll:"Open all",closeAll:"Close all",mapHint:"Click a circle to open it, click its title to close it. Click a dot to see what it touches. Drag and zoom.",mapGroups:"All circles",mapGroupsHint:"You can open and close them from here too.",ungrouped:"Not under a question yet",mapFail:"The drawing library did not load. Please reload.",mapCount:(a,b,l)=>a+" items · "+b+" circles"+(l?" · "+l+" lines":""),pick:"Claude's pick",myRead:"My reading",status:"Status",rating:"Rating",fin:"Finished on",readLang:"Read in",translator:"Translator",series:"Series",load:"What it costs me",diff:"Difficulty",rec:"Suggested language",est:" (est.)",yours:" (yours)",recent:"Recently finished",translated:"Translations",form:"Form",avg:"Average rating",all:"All",noneHere:"No books here yet.",before:"Before reading",editHint:"A solid box is your own choice, a dashed one is Claude's estimate. Click to make it yours; click the same box again to clear it.",localOnly:"Reading status and ratings are kept in this browser only; they are lost if you switch browsers or clear site data.",localNote:"Not connected to cloud storage: reading status and ratings cannot be read for now, and changes stay in this browser.",saveFail:"That change was not saved. Please try again.",graphTitle:"Graph and analysis",
  '''
rep(' zh:{brand:"閱讀網絡",', ' zh:{brand:"閱讀網絡",' + ZH)
ZH2 = '''pathNav:"找路徑",pathH:"兩個點怎麼連起來",pathSub:"選兩位作者、兩本書、兩個主題或問題，看它們經由寫作、影響、主題怎麼接上。",pathFrom:"從",pathTo:"到",pathGo:"找出路徑",pathPick:"輸入作者、書、主題或問題",pathBad:"有一欄找不到對應的項目，請從下拉選單選。",pathNone:"這兩個之間沒有路。",pathSame:"起點和終點是同一個。",pathAlt:"另一條路",pathSteps:n=>n+" 步",pathFromHere:"從這裡找路徑 →",pathHint:"找的是最特別的那條路：很多書共用的主題或問題走起來比較貴，所以會優先走少見的連結。另一條路會避開已經走過的點。",relWrote:"寫了",relWrittenBy:"作者是",relShaped:"影響了",relShapedBy:"受這位影響",relCites:"引用",relCitedBy:"被這本引用",relMentions:"書中提到",relMentionedIn:"被這本提到",relTheme:"探討主題",relThemeOf:"這個主題也收了",relMotif:"歸於問題",relMotifOf:"底下的主題有",relSeries:"同系列",
  '''
EN2 = '''pathNav:"Find a path",pathH:"How two things connect",pathSub:"Pick two writers, books, themes or questions and see how they join through writing, influence and themes.",pathFrom:"From",pathTo:"To",pathGo:"Find the path",pathPick:"Type a writer, book, theme or question",pathBad:"One field does not match anything here; pick from the list.",pathNone:"There is no path between these two.",pathSame:"Start and end are the same.",pathAlt:"Another path",pathSteps:n=>n+(n===1?" step":" steps"),pathFromHere:"Find a path from here →",pathHint:"This looks for the most particular route: a theme or question many books share costs more to pass through, so rare links come first. Each other path avoids the stops already used.",relWrote:"wrote",relWrittenBy:"written by",relShaped:"shaped",relShapedBy:"shaped by",relCites:"cites",relCitedBy:"cited by",relMentions:"mentions",relMentionedIn:"mentioned in",relTheme:"has the theme",relThemeOf:"a theme also of",relMotif:"belongs to the question",relMotifOf:"includes the theme",relSeries:"same series",
  '''
rep(' zh:{brand:"閱讀網絡",', ' zh:{brand:"閱讀網絡",' + ZH2)
rep(' en:{brand:"Reading Network",', ' en:{brand:"Reading Network",' + EN2)
rep(' en:{brand:"Reading Network",', ' en:{brand:"Reading Network",' + EN)
prep('localStorage.getItem("rn-public-lang"); L=s==="en"||s==="zh"?s:(/^zh/i.test(navigator.language||"")?"zh":"en"); }catch(e){ L=/^zh/i.test(navigator.language||"")?"zh":"en"; }',
    'localStorage.getItem("rn-lang"); L=s==="en"?"en":"zh"; }catch(e){ L="zh"; }')
prep('localStorage.setItem("rn-public-lang",L)', 'localStorage.setItem("rn-lang",L)')

PERSONAL = r'''
const PRIVATE=true;
/* ---------- personal layer ----------
   data.json holds the bibliography plus Claude's estimates (loadEst, diff, rec, pickWhy). What the reader sets himself
   (status, rating, finished, brain/emotion/time/notes, dlang/dform/dpre) lives in the database, collection "state", one doc per node id:
   the same documents graph.html reads and writes. ST is that collection. */
let ST=new Map(), db=null, localMode=false;
const LSO="reading-network-overlay-v1";
const STATUS=["讀完","在讀","擱置","待讀"], ST_EN={"讀完":"Read","在讀":"Reading","擱置":"Paused","待讀":"To read"};
const tS=s=>L==="en"?ST_EN[s]||s:s;
const stOf=n=>Object.assign(n.type==="book"?{status:"待讀"}:{},ST.get(n.id)||{});
const LOADK=["brain","emotion","time","notes"], LOADN={brain:["腦力","Mind"],emotion:["情緒","Feeling"],time:["時段","Time"],notes:["筆記","Notes"]};
const DIFFK=["lang","form","pre"], DIFFN={lang:["語言","Language"],form:["形式","Form"],pre:["前置","Background"]};
const ln=x=>x[L==="en"?1:0];
const LOADO={brain:["低","中","高"],emotion:["低","中","高"],time:["零碎可","要整塊"],notes:["不用記","要記"]}, LV3=["低","中","高"];
function loadHtml(b,s){ const e=b.loadEst||{}; return LOADK.map(k=>s[k]?esc(ln(LOADN[k])+" "+s[k]):e[k]?'<span class="est">'+esc(ln(LOADN[k])+" "+e[k]+t("est"))+'</span>':"").filter(Boolean).join("・"); }
function diffHtml(b,s){ const d=b.diff||{}; return DIFFK.map(k=>s["d"+k]?esc(ln(DIFFN[k])+" "+s["d"+k]+t("yours")):d[k]?esc(ln(DIFFN[k])+" "+d[k]):"").filter(Boolean).join("・"); }
function marks(b,withDate){ if(b.type!=="book") return ""; const s=stOf(b); let h="";
  if(s.status!=="待讀"||s.rating) h+='<span class="mark'+(s.status==="在讀"?" on":"")+'">'+esc([s.status!=="待讀"?tS(s.status):"",s.rating?"★"+s.rating:"",withDate&&s.finished?s.finished:""].filter(Boolean).join(" "))+'</span>';
  if(b.byClaude) h+='<span class="mark pick">'+t("pick")+'</span>';
  return h; }
const allBooks=()=>[...N.values()].filter(n=>n.type==="book");
const finCmp=(x,y)=>String(stOf(y).finished||"").localeCompare(String(stOf(x).finished||""))||(stOf(y).rating||0)-(stOf(x).rating||0);
const SHELF=[["mine-reading","在讀"],["mine-paused","擱置"],["mine-done","讀完"],["mine-toread","待讀"],["picks",""]];
function shelfBooks(key){ const bs=allBooks();
  if(key==="picks") return bs.filter(b=>b.byClaude).sort((x,y)=>(x.year||9999)-(y.year||9999));
  const s=SHELF.find(x=>x[0]===key)[1], l=bs.filter(b=>stOf(b).status===s&&!(s==="待讀"&&b.byClaude));
  return s==="讀完"?l.sort(finCmp):l.sort((x,y)=>(x.year||9999)-(y.year||9999)); }
const shelfName=x=>x[1]?tS(x[1]):t("pick");
function shelfTabs(key){ return '<ul class="chips">'+SHELF.map(x=>'<li><a class="chip" href="#'+x[0]+'"'+(x[0]===key?' aria-current="page"':"")+'>'+esc(shelfName(x))+'<span class="count">'+shelfBooks(x[0]).length+'</span></a></li>').join("")+'</ul>'; }
function shelfPage(key){ const x=SHELF.find(v=>v[0]===key), bs=shelfBooks(key), rated=bs.filter(b=>stOf(b).rating);
  const avg=key==="mine-done"&&rated.length?t("avg")+" "+(rated.reduce((a,b)=>a+Number(stOf(b).rating),0)/rated.length).toFixed(2):"";
  return '<div class="head"><a class="back" href="#top">'+t("home")+'</a><span class="kind">'+t("mine")+'</span><h1>'+esc(shelfName(x))+'</h1>'+(avg?'<p class="sub">'+esc(avg)+'</p>':"")+'</div>'+shelfTabs(key)+
    '<section><h2>'+esc(shelfName(x))+' <span class="count">'+bs.length+'</span></h2>'+(bs.length?'<ul class="books">'+bs.map(b=>bookRow(b,"",true)).join("")+'</ul>':'<p class="hint">'+t("noneHere")+'</p>')+'</section>'; }
function myHome(){ const reading=shelfBooks("mine-reading"), done=shelfBooks("mine-done").slice(0,6);
  const col=(cap,l)=>'<div class="col"><span class="cap">'+esc(cap)+'</span>'+(l.length?'<ul class="books">'+l.map(b=>bookRow(b,"",true)).join("")+'</ul>':'<p class="hint">'+t("noneHere")+'</p>')+'</div>';
  return '<section><h2>'+t("mine")+'</h2>'+shelfTabs("")+'<div class="two">'+col(tS("在讀"),reading)+col(t("recent"),done)+'</div></section>'; }
function myBook(b){ const s=stOf(b), rows=[], sep=L==="zh"?"、":", ";
  rows.push([t("status"),'<span class="seg" role="group" aria-label="'+esc(t("status"))+'">'+STATUS.map(v=>'<button type="button" data-st="'+v+'" aria-pressed="'+(s.status===v)+'">'+esc(tS(v))+'</button>').join("")+'</span>']);
  rows.push([t("rating"),'<input id="my-rating" type="number" inputmode="decimal" min="1" max="5" step="0.5" aria-label="'+esc(t("rating"))+'" value="'+esc(s.rating||"")+'">']);
  if(s.status==="讀完") rows.push([t("fin"),'<input id="my-fin" type="text" placeholder="2026-12-05" aria-label="'+esc(t("fin"))+'" value="'+esc(s.finished||"")+'">']);
  if(b.readLang) rows.push([t("readLang"),esc(b.readLang)]);
  const tr=inn(b.id,"translated"); if(tr.length) rows.push([t("translator"),tr.map(e=>link(N.get(e.source))+(e.note?'<span class="est">（'+esc(e.note)+'）</span>':"")).join(sep)]);
  if(b.isbn) rows.push(["ISBN",esc(b.isbn)]);
  if(b.series) rows.push([t("series"),esc(b.series)]);
  const fm=out(b.id,"form").map(e=>name(N.get(e.target))); if(fm.length) rows.push([t("form"),esc(fm.join(sep))]);
  const pre=[], e=b.loadEst||{}, d0=b.diff||{};
  const row=(key,lab,opts,val,soft)=>'<div class="ovrow"><span class="cap">'+esc(lab)+'</span><span class="seg" role="group" aria-label="'+esc(lab)+'">'+opts.map(v=>'<button type="button" data-ov="'+key+'" data-v="'+v+'" class="'+(val===v&&soft?"soft":"")+'" aria-pressed="'+(val===v&&!soft)+'">'+esc(v)+'</button>').join("")+'</span></div>';
  pre.push([t("load"),LOADK.map(k=>row(k,ln(LOADN[k]),LOADO[k],s[k]||e[k],!s[k])).join("")]);
  pre.push([t("diff"),DIFFK.map(k=>row("d"+k,ln(DIFFN[k]),LV3,s["d"+k]||d0[k],!s["d"+k])).join("")]);
  if(b.rec) pre.push([t("rec"),esc(b.rec)+(b.recWhy?'<span class="why" lang="zh-Hant">'+esc(b.recWhy)+'</span>':"")]);
  const dl=r=>'<dl>'+r.map(x=>'<dt>'+esc(x[0])+'</dt><dd>'+x[1]+'</dd>').join("")+'</dl>';
  return '<section><h2>'+t("myRead")+'</h2>'+dl(rows)+'</section>'+(pre.length?'<section><h2>'+t("before")+'</h2>'+dl(pre)+'<p class="hint">'+t("editHint")+'</p></section>':""); }
function note(msg){ const n=$("store-note"); n.hidden=!msg; n.textContent=msg||""; }
function saveLocal(){ try{ let j=JSON.parse(localStorage.getItem(LSO)||"null")||{}; j.state=[...ST]; localStorage.setItem(LSO,JSON.stringify(j)); }catch(e){} }
/* the same cleaning graph.html does before it writes a state doc */
async function save(id,patch){
  const o=Object.assign({},ST.get(id)||{},patch);
  for(const k of Object.keys(o)) if(o[k]===undefined||o[k]===null||o[k]===""||o[k]===false) delete o[k];
  if(o.status==="待讀") delete o.status; if(o.status!=="讀完") delete o.finished;
  const has=Object.keys(o).length>0; if(has) ST.set(id,o); else ST.delete(id);
  first=true; render();
  if(db){ try{ const ref=db.collection("state").doc(id); if(has) await ref.set(o); else await ref.delete(); note(""); }catch(e){ note(t("saveFail")); } } else saveLocal();
}
function curBook(){ const n=N.get(decodeURIComponent((location.hash||"").slice(1))); return n&&n.type==="book"?n:null; }
$("main").addEventListener("click",ev=>{ const n=curBook(), o=ev.target.closest("button[data-ov]");
  if(o&&n){ const k=o.dataset.ov, v=o.dataset.v; save(n.id,{[k]:(ST.get(n.id)||{})[k]===v?"":v}).catch(()=>{}); const again=document.querySelector('button[data-ov="'+k+'"][data-v="'+v+'"]'); if(again) again.focus({preventScroll:true}); return; }
  const b=ev.target.closest("button[data-st]"); if(!b||!n) return; const v=b.dataset.st;
  save(n.id,{status:v}).catch(()=>{}); const again=document.querySelector('button[data-st="'+v+'"]'); if(again) again.focus({preventScroll:true}); });
$("main").addEventListener("change",ev=>{ const n=curBook(); if(!n) return;
  if(ev.target.id==="my-rating"){ const v=Number(ev.target.value); save(n.id,{rating:ev.target.value===""?"":(v>=1&&v<=5?Math.round(v*2)/2:stOf(n).rating||"")}); }
  if(ev.target.id==="my-fin"){ const v=ev.target.value.trim(); if(v===""||/^\d{4}(-\d{2}(-\d{2})?)?$/.test(v)) save(n.id,{finished:v}); else ev.target.value=stOf(n).finished||""; } });
function useLocal(why){ localMode=true; try{ const j=JSON.parse(localStorage.getItem(LSO)||"null"); if(j&&j.state) ST=new Map(j.state); }catch(e){} note(t(why||"localNote")); const sn=$("store-note"); if(sn) sn.classList.toggle("pending",!why); first=true; render(); }
async function bootState(){
  const c=window.claude; db=c&&c.use?await c.use("db").catch(()=>null):null;
  if(!db){ useLocal(c&&c.use?"":"localOnly"); return; }
  const timer=setTimeout(()=>note(t("localNote")),10000);
  db.collection("state").onSnapshot(snap=>{ clearTimeout(timer); note(""); ST=new Map(snap.docs.map(d=>[d.id,d.data()]));
    const a=document.activeElement; if(a&&a.tagName==="INPUT"&&$("main").contains(a)) return; /* do not rebuild the page under a field being typed in */
    first=true; render(); },()=>{ clearTimeout(timer); note(t("localNote")); });
}
'''
import os
_d = os.path.dirname(os.path.abspath(__file__))
MAPJS = open(_d + '/maps.js', encoding='utf-8').read() + open(_d + '/maps2.js', encoding='utf-8').read() + open(_d + '/paths.js', encoding='utf-8').read()
SHIM = r'''
/* the public page has no personal layer: these stand in for it so the maps can be shared with the private page */
const PRIVATE=false, SHELF=[], shelfPage=()=>"", stOf=()=>({status:"待讀"}), marks=()=>"", bootState=()=>{};
const allBooks=()=>[...N.values()].filter(n=>n.type==="book");
'''
rep('''const head=(kind,n,sub)=>''', (PERSONAL if PRIV else SHIM) + MAPJS + '''const head=(kind,n,sub)=>''')

# book rows carry the personal marks
prep('''function bookRow(b,extra){
  const au=authorsOf(b.id);
  return '<li>'+link(b)+'<span class="by">'+[au.map(link).join(L==="zh"?"、":", "),b.year?esc(b.year):""].filter(Boolean).join(" · ")+'</span>'+(extra||"")+'</li>';''',
'''function bookRow(b,extra,withDate){
  const au=authorsOf(b.id);
  return '<li>'+link(b)+'<span class="by">'+[au.map(link).join(L==="zh"?"、":", "),b.year?esc(b.year):""].filter(Boolean).join(" · ")+'</span>'+marks(b,withDate)+(extra||"")+'</li>';''')
prep('''bs.map(b=>'<li>'+link(b)+'<span class="by">'+esc([alt(b),b.year].filter(Boolean).join(" · "))+'</span></li>').join("")''',
    '''bs.map(b=>'<li>'+link(b)+'<span class="by">'+esc([alt(b),b.year].filter(Boolean).join(" · "))+'</span>'+marks(b)+'</li>').join("")''')
# author page: Claude pick tag, translations
prep('''  return head("author",a,esc([alt(a),life(a)].filter(Boolean).join(" · ")))+''',
    '''  const tr=out(a.id,"translated").map(e=>N.get(e.target));
  return head("author",a,esc([alt(a),life(a)].filter(Boolean).join(" · "))+(a.byClaude?' <span class="mark pick">'+t("pick")+'</span>':""))+''')
prep('''(bs.length?'<ul class="books">'+bs.map(b=>'<li>'+link(b)''', '''(bs.length||tr.length?'<ul class="books">'+bs.map(b=>'<li>'+link(b)''')
prep(''':'<p class="hint">'+t("noBooks")+'</p>')+'</section>';
}
function bookPage(b){''', ''':'<p class="hint">'+t("noBooks")+'</p>')+'</section>'+
    (tr.length?'<section><h2>'+t("translated")+' <span class="count">'+tr.length+'</span></h2><ul class="books">'+tr.map(b=>bookRow(b)).join("")+'</ul></section>':"");
}
function bookPage(b){''')
# an author who only translates has no "books here" list to show
prep('''    '<section><h2>'+t("hisBooks")+' <span class="count">'+bs.length+'</span></h2>'+(bs.length||tr.length?''',
    '''    (!bs.length&&tr.length?"":'<section><h2>'+t("hisBooks")+' <span class="count">'+bs.length+'</span></h2>'+(bs.length?''')
prep(''':'<p class="hint">'+t("noBooks")+'</p>')+'</section>'+
    (tr.length''', ''':'<p class="hint">'+t("noBooks")+'</p>')+'</section>')+
    (tr.length''')
# book page: pick note and the personal block right under the facts
prep('''  if(rows.length) h+='<dl>'+rows.map(r=>'<dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd>').join("")+'</dl>';''',
    '''  if(b.byClaude) h+='<p class="hint"><span class="mark pick">'+t("pick")+'</span>'+(b.pickWhy?' <span lang="zh-Hant">'+esc(b.pickWhy)+'</span>':"")+'</p>';
  if(rows.length) h+='<dl>'+rows.map(r=>'<dt>'+r[0]+'</dt><dd>'+esc(r[1])+'</dd>').join("")+'</dl>';
  h+=myBook(b);''')
# start page: my shelf right after the opening
prep('''</ol></div>':"")+'</div>'+
    '<section><h2>'+t("startAuthor")''', '''</ol></div>':"")+'</div>'+myHome()+
    '<section><h2>'+t("startAuthor")''')

# routing: shelves and maps
rep('''  $("lang-btn").parentNode.insertBefore(SB,$("lang-btn")); /* back to the header before the page is rebuilt */''',
'''  $("lang-btn").parentNode.insertBefore(SB,$("lang-btn")); /* back to the header before the page is rebuilt */
  const shelf=SHELF.some(x=>x[0]===id);
  $("nav").innerHTML=(PRIVATE?'<a href="#mine-reading"'+(shelf?' aria-current="page"':"")+'>'+t("mine")+'</a>':"")+'<a href="#map-lanes"'+(MAPS[id]?' aria-current="page"':"")+'>'+t("maps")+'</a><a href="#path"'+(/^path(:|$)/.test(id)?' aria-current="page"':"")+'>'+t("pathNav")+'</a>';''')
rep('''main.innerHTML=!id||id==="top"?home():!n?''', '''main.innerHTML=!id||id==="top"?home():shelf?shelfPage(id):MAPS[id]?mapPage(MAPS[id]):/^path(:|$)/.test(id)?pathPage(id.slice(5)):!n?''')
rep('''  const slot=$("hero-search"); if(slot) slot.replaceWith(SB);''', '''  const slot=$("hero-search"); if(slot) slot.replaceWith(SB);
  if(MAPS[id]) drawMap(MAPS[id]);
  if(n&&(n.type==="author"||n.type==="book")){ const hd=main.querySelector(".head"); if(hd) hd.insertAdjacentHTML("beforeend",'<p class="fromhere"><a href="#path:'+encodeURIComponent(n.id)+'%3E">'+t("pathFromHere")+'</a></p>'); }''')
rep('<style>', '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>\n<style>')
rep('''  render();
}).catch(()=>{ $("boot").textContent=t("loadFail"); });''', '''  render(); bootState();
}).catch(()=>{ $("boot").textContent=t("loadFail"); });''')

open(out + '/index.html', 'w', encoding='utf-8').write(s)

if not PRIV:
    rep('sunHint:"內圈是問題，外圈是主題。外緣的黑邊是你讀過的比例。點一塊進去看裡面的書。"', 'sunHint:"內圈是問題，外圈是主題。點一塊進去看裡面的書。"')
    rep('sunHint2:"黑色是你讀過的書，紅色是在讀。點一本書看它是誰；同一本書出現在幾個主題時，滑過會一起亮。"', 'sunHint2:"點一本書看它是誰；同一本書出現在幾個主題時，滑過會一起亮。"')
    rep('sunCount:(n,k)=>n+" 本書 · 你讀過 "+k+" 本"', 'sunCount:(n,k)=>n+" 本書"')
    rep('sunHint:"Inner ring: questions. Outer ring: themes. The black edge is the share you have read. Click a wedge to see its books."', 'sunHint:"Inner ring: questions. Outer ring: themes. Click a wedge to see its books."')
    rep('sunHint2:"Black is what you have read, red what you are reading. Click a book to see what it is; a book under several themes lights up together on hover."', 'sunHint2:"Click a book to see what it is; a book under several themes lights up together on hover."')
    rep('sunCount:(n,k)=>n+" books · "+k+" read"', 'sunCount:(n,k)=>n+" books"')
if DATA_URL != "data.json":
    rep('fetch("data.json"', 'fetch(' + json.dumps(DATA_URL))
open(out + '/index.html', 'w', encoding='utf-8').write(s)
print('ok', mode, len(s))
