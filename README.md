# 閱讀網絡 Reading Network

誰影響了誰，誰在回應誰。一張用來源串起來的文學地圖：作者、書、主題，以及每一條都附出處的影響線。

A map of literature held together by sources: writers, books, themes, and lines of influence that each cite where they come from. Static page, no backend, Chinese and English UI.

- 作者頁、書頁、主題頁、母題（提問）頁，網址的 `#` 就是節點 id
- 譜系時間軸、主題旭日圖兩張地圖，圖上可搜尋
- 找路徑：任兩位作者或兩本書之間，沿著影響線怎麼走
- `personal` 模式多一層「我的書」：閱讀狀態、評分、負擔，只存在你的瀏覽器

網站：https://wuharlem.github.io/reading-network/

程式和資料是分開的。這個 repo 只有程式和一份小範例；完整的公開資料在 [reading-network-data](https://github.com/wuharlem/reading-network-data)。

## 跑起來 Quick start

只需要 Python 3，沒有其他相依套件。

```
python3 -I src/build.py src/base.html _site public
cp data/sample/data.json _site/
python3 -m http.server -d _site 8000
```

打開 http://localhost:8000 。

`build.py` 的參數：

```
python3 -I src/build.py <base.html> <輸出資料夾> personal|public [資料網址]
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

個人的閱讀狀態、評分、筆記不要放進公開的 `data.json`。如果你手上的資料混了個人欄位，先用 `tools/make_public_data.py` 切出公開層。

## 測試 Tests

```
python3 -m unittest discover -s tests    # 單元測試：產生器、切公開層、範例資料格式（只需要 Python）
npm ci && npx playwright test            # E2E：用本機的 Chrome 跑建好的頁面，不連外網
```

- `tests/`：`build.py` 兩種模式與資料網址、`make_public_data.py` 會不會漏出個人欄位、`make_sample.py`、範例資料是否符合 [docs/DATA.md](docs/DATA.md)。
- `e2e/`：搜尋、作者頁、書頁、語言切換、兩張地圖、找路徑、資料載入失敗；個人模式的狀態、評分、讀完日期、負擔有沒有存進 localStorage，以及這些資料不會送出瀏覽器。

每次 push 和 PR 都會在 GitHub Actions 跑一次。修改請走 feature branch 和 pull request，檢查通過才合併，見 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 檔案 Layout

| 路徑 | 內容 |
|---|---|
| `src/base.html` | 頁面底稿（公開版的版面、樣式、作者頁、書頁、主題頁） |
| `src/build.py` | 從底稿產生 `index.html`，`personal` 模式在這裡加上個人層 |
| `src/maps.js`、`src/maps2.js` | 譜系時間軸與主題旭日圖 |
| `src/paths.js` | 找路徑 |
| `tools/make_public_data.py` | 從帶個人欄位的資料切出公開層 |
| `tools/make_sample.py` | 從公開資料切一份小範例 |
| `tests/` | 單元測試（Python unittest） |
| `e2e/` | 端到端測試（Playwright） |
| `data/sample/` | 範例資料 |
| `docs/DATA.md` | 資料格式 |
| `docs/METHOD.md` | 資料怎麼查證 |
| `docs/DESIGN.md` | 視覺與互動的設計規範 |

頁面在瀏覽器裡會從 CDN 載入 d3 7.9.0 和 Google Fonts。

## 授權 License

程式是 [MIT](LICENSE)。`data/sample/` 的範例資料和 reading-network-data 的資料是 CC BY 4.0。
