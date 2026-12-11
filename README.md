# 閱讀網絡 Reading Network

**[English](#english)** · 網站 Live site：https://wuharlem.github.io/reading-network/

[![首頁：誰影響了誰，誰在回應誰](docs/img/home.png)](https://wuharlem.github.io/reading-network/)

誰影響了誰，誰在回應誰。一張用來源串起來的文學地圖：作者、書、主題，以及每一條都附出處的影響線。

- 作者頁、書頁、主題頁、母題（提問）頁，網址的 `#` 就是節點 id
- 譜系時間軸、主題旭日圖兩張地圖，圖上可搜尋
- 找路徑：任兩位作者或兩本書之間，沿著影響線怎麼走
- 中文和英文介面（影響線的說明文字目前只有中文）
- `personal` 模式多一層「我的書」：閱讀狀態、評分、負擔，只存在你的瀏覽器
- 靜態網頁，沒有後端

| 作者頁：上游、下游，每條線的說明和來源 | 譜系時間軸：點一位作者看他的線 | 主題旭日圖：問題、主題、書 |
|---|---|---|
| [![作者頁](docs/img/author.png)](https://wuharlem.github.io/reading-network/#a-kafka) | [![譜系時間軸](docs/img/timeline.png)](https://wuharlem.github.io/reading-network/#map-lanes) | [![主題旭日圖](docs/img/sunburst.png)](https://wuharlem.github.io/reading-network/#map-sun) |

程式和資料是分開的。這個 repo 只有程式和一份小範例；完整的公開資料在 [reading-network-data](https://github.com/wuharlem/reading-network-data)。

## 跑起來 Quick start

只需要 Python 3，沒有其他相依套件。

```
python3 -I src/build.py _site public
cp data/sample/data.json _site/
python3 -m http.server -d _site 8000
```

打開 http://localhost:8000 。

`build.py` 的參數：

```
python3 -I src/build.py <輸出資料夾> personal|public [資料網址]
```

- `public`：只有公開內容。
- `personal`：加上「我的書」。狀態和評分存在瀏覽器的 localStorage，不會傳到任何地方。
- 資料網址：預設讀頁面旁邊的 `data.json`。給完整網址就改從那裡讀，例如
  `https://raw.githubusercontent.com/wuharlem/reading-network-data/main/data.json`。

## 換成你自己的資料 Use your own data

1. Fork 這個 repo。
2. 照 [docs/DATA.md](docs/DATA.md) 的格式準備你的 `data.json`，放在你自己的 repo 或任何能公開讀到的網址。查證的做法見 [docs/METHOD.md](docs/METHOD.md)。
3. 在 repo 的 Settings → Pages 把 Source 設成 GitHub Actions。
4. 在 Settings → Secrets and variables → Actions → Variables 加 `DATA_URL`（你的 `data.json` 網址）。想要「我的書」那一層就再加 `MODE` = `personal`。
5. 推一次 `main`，或手動跑 Deploy to GitHub Pages 這個 workflow。

沒設 `DATA_URL` 時，部署出來的是 `data/sample` 的範例。

頁尾的「程式」連結會指向你的 fork，「資料」和「回報錯誤」預設也指向你的 fork；資料放在另一個 repo 的話，再加一個變數 `DATA_REPO`（寫成 `owner/name`）；頁尾的資料版號也是連到這個 repo 的 Release，所以設了 `DATA_URL` 就要一起設它。自己在本機建的時候，同樣的設定用環境變數 `SITE_REPO`、`DATA_REPO`、`SITE_URL`（網站的網址，分享預覽圖要用）傳給 `build.py`。

個人的閱讀狀態、評分、筆記不要放進公開的 `data.json`。如果你手上的資料混了個人欄位，先用 `tools/make_public_data.py` 切出公開層。

## 測試 Tests

```
python3 -m unittest discover -s tests/unit    # 單元測試：產生器、切公開層、範例資料格式（只需要 Python）
npm run test:logic                       # 邏輯測試：找路徑、對讀線索、譜系圖怎麼算（只需要 Node 22 以上，不用瀏覽器）
npm ci && npx playwright test            # E2E：用本機的 Chrome 跑建好的頁面，不連外網
npm run lint                             # 排版（Prettier）和 ESLint；npm run format 會自動排好
```

- `tests/unit/`：`build.py` 兩種模式與資料網址、`make_public_data.py` 會不會漏出個人欄位、`make_sample.py`、範例資料是否符合 [docs/DATA.md](docs/DATA.md)。
- `tests/logic/`：直接在 Node 裡跑 `src/js` 的原始檔，用幾個節點的小網絡檢查算出來的東西：找路徑的成本和順序、對讀線索的分數、最長的影響鏈、譜系圖每支列幾個名字。
- `tests/e2e/`：搜尋、作者頁、書頁、語言切換、兩張地圖、找路徑、資料載入失敗；個人模式的狀態、評分、讀完日期、負擔有沒有存進 localStorage，以及這些資料不會送出瀏覽器。

每次 push 和 PR 都會在 GitHub Actions 跑一次。修改請走 feature branch 和 pull request，檢查通過才合併，見 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 版號 Versions

- 程式的版號在 `package.json`，紀錄在 [CHANGELOG.md](CHANGELOG.md)。合併到 `main` 時如果版號是新的，會自動打 tag、發 GitHub Release。
- 資料有自己的版號（`data.json` 的 `version`），在資料 repo 發 Release。
- 網站頁尾會顯示三樣東西：程式版號、部署的 commit、資料版號。回報問題時附上這一行就知道是哪一版。

## 檔案 Layout

| 路徑 | 內容 |
|---|---|
| `src/page.html` | 頁面的骨架：`<head>`、頁首頁尾，樣式和程式各留一個位置 |
| `src/css/` | 樣式：`base.css` 版面和導覽列，`personal.css` 個人層的標記和選項，`maps.css`、`paths.css` |
| `src/js/core.js` | 資料、名稱、語言這些大家共用的基本函式 |
| `src/js/i18n.js`、`i18n-personal.js` | 所有介面文字，中英各一份，一行一個 |
| `src/js/pages.js`、`tree.js` | 首頁、作者頁、書頁、主題頁、問題頁；作者頁的譜系圖 |
| `src/js/maps.js`、`lanes.js`、`sunburst.js` | 地圖共用的部分、譜系時間軸、主題旭日圖 |
| `src/js/paths.js`、`search.js` | 找路徑；搜尋框 |
| `src/js/trail.js` | 上一頁：回到一頁時放回捲動位置和地圖的樣子 |
| `src/js/personal.js`、`personal-stub.js` | 個人層（我的書）；公開模式用來頂替它的空函式 |
| `src/js/app.js` | 路由、語言切換、載入資料 |
| `src/build.py` | 把上面這些照順序放進 `page.html`，產生一個 `index.html`；兩種模式只差在拿哪些檔 |
| `data/format.json` | 資料格式，程式讀的那一份（說明在 `docs/DATA.md`） |
| `src/static/` | 跟頁面一起部署的檔：分享連結時的預覽圖 `og.png` |
| `tools/` | 給你處理資料用的：`make_public_data.py` 從帶個人欄位的資料切出公開層，`make_sample.py` 從公開資料切一份小範例，`upgrade_data.py` 把第 1 版格式的資料檔轉成第 2 版 |
| `scripts/` | 開發和 CI 用的：`lint.js` 對組好的程式跑 ESLint，`release_notes.py` 從 `CHANGELOG.md` 取出某一版的說明 |
| `tests/unit/` | 單元測試（Python unittest） |
| `tests/logic/` | 邏輯測試（Node 內建的 test runner） |
| `tests/e2e/` | 端到端測試（Playwright） |
| `data/sample/` | 範例資料 |
| `docs/DATA.md` | 資料格式 |
| `docs/METHOD.md` | 資料怎麼查證 |
| `docs/DESIGN.md` | 視覺與互動的設計規範 |
| `docs/img/` | README 的截圖 |

頁面在瀏覽器裡會從 CDN 載入 d3 7.9.0 和 Google Fonts。

## English

Reading Network is a map of literature held together by sources: writers, books, themes, and lines of influence that each cite where they come from. It is a static page with no backend. The interface is in Chinese and English; the notes written for each line of influence are in Traditional Chinese only for now.

- A page for every writer, book, theme and motif (a question a group of books answers). The `#` in the address is the node id.
- Two maps, both searchable: lineage on a timeline, and a sunburst of questions, themes and books.
- A path finder between any two writers, books or themes.
- A `personal` mode that adds "My books": reading status, rating and load, kept only in your browser.

Code and data are separate. This repository holds the code and a small sample; the full public dataset is in [reading-network-data](https://github.com/wuharlem/reading-network-data).

### Quick start

Python 3 is all you need.

```
python3 -I src/build.py _site public
cp data/sample/data.json _site/
python3 -m http.server -d _site 8000
```

Open http://localhost:8000. The arguments are `<output folder> personal|public [data URL]`; without a data URL the page reads `data.json` beside it.

### Use your own data

1. Fork this repository.
2. Write your `data.json` in the format of [docs/DATA.md](docs/DATA.md) (the field tables there are bilingual enough to follow; [data/sample/data.json](data/sample/data.json) is a working example) and put it anywhere it can be read publicly.
3. In Settings → Pages, set Source to GitHub Actions.
4. In Settings → Secrets and variables → Actions → Variables, add `DATA_URL` (the address of your `data.json`). Add `MODE` = `personal` for the "My books" layer, and `DATA_REPO` = `owner/name` if your data lives in its own repository.
5. Push to `main`, or run the Deploy to GitHub Pages workflow by hand.

There is no import tool yet: the data file is written by hand or by your own script. Keep reading status, ratings and notes out of a public `data.json`; `tools/make_public_data.py` cuts the public layer out of a file that mixes both.

### Tests and contributing

```
python3 -m unittest discover -s tests/unit    # unit tests, Python only
npm run test:logic                       # how routes, reading-alongside clues and the lineage picture are worked out; Node 22 or later only
npm ci && npx playwright test            # end-to-end, local Chrome, no network
```

Changes go through a feature branch and a pull request, and merge only when the checks are green. See [CONTRIBUTING.md](CONTRIBUTING.md).

## 授權 License

程式是 [MIT](LICENSE)。`data/sample/` 的範例資料和 reading-network-data 的資料是 CC BY 4.0。
