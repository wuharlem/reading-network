# 怎麼改這個 repo Contributing

## 規則 Rules

1. **不直接推到 `main`**。每次修改都開一個 feature branch，再發 pull request。
2. **CI 全部通過才能合併**。`Tests` workflow 的 `unit` 和 `e2e` 兩個檢查（`e2e` 裡面會先跑排版和 ESLint）有一個是紅的就不合併，先修好。不可以為了讓它變綠而跳過或刪掉測試。
3. **改程式要一起改測試**。新功能加測試，修 bug 先加一個會失敗的測試。
4. **會影響使用者的修改要升版號**。改 `package.json` 的 `version`（再跑一次 `npm install --package-lock-only`），並在 `CHANGELOG.md` 最上面加一節 `## v新版號`。合併後會自動發 Release。只改測試、文件、內部整理可以不升。
5. **每個 PR 合併前做一次 code review**，要看什麼寫在 [REVIEW.md](REVIEW.md)。
6. **不放個人資料**。閱讀狀態、評分、筆記、私人的 `data.json` 都不屬於這個 repo；`data/sample/` 只放公開層的資料。

Never push to `main`: open a feature branch and a pull request, and merge only when both `unit` and `e2e` checks are green. Change tests together with code. No personal data.

## 流程 Steps

```
git checkout -b fix-something
# 修改
python3 -m unittest discover -s tests/unit     # 單元測試
npm ci                                    # 第一次要裝 Prettier、ESLint、Playwright
npm run format && npm run lint            # 排版和 ESLint
npm run test:logic                        # 邏輯測試（只需要 Node 22 以上）
npx playwright test                       # E2E（用本機的 Chrome，不連外網）
git commit -am "Fix ..." && git push -u origin fix-something
# 到 GitHub 開 pull request，等檢查通過再合併
```

合併到 `main` 之後，`Deploy to GitHub Pages` 會自動把網站更新到 https://wuharlem.github.io/reading-network/ 。

## 改哪裡 Where things live

- 頁面骨架：`src/page.html`；樣式：`src/css/`
- 作者頁、書頁、主題頁：`src/js/pages.js`；作者頁的譜系圖：`src/js/tree.js`
- 介面文字：`src/js/i18n.js`（個人層的在 `i18n-personal.js`）。中英文要一起加，鍵的順序一樣；沒有地方用到的字測試會擋。
- 個人層（我的書）：`src/js/personal.js`。公開模式不載入它，改載入 `personal-stub.js` 裡同名的空函式，所以其他檔可以直接呼叫 `marks()`、`stOf()`；只有個人模式才該出現的東西用 `PRIVATE` 判斷。
- 放進頁面的字一律過 `esc()`，包含使用者自己打的字和資料裡的字。
- 地圖：`src/js/maps.js`（共用）、`lanes.js`、`sunburst.js`；找路徑：`src/js/paths.js`；搜尋框：`src/js/search.js`；上一頁：`src/js/trail.js`
- 測試：單元測試在 `tests/unit/`，E2E 在 `tests/e2e/`，只算東西、不碰畫面的函式（找路徑、對讀線索這類）在 `tests/logic/`，改了算法要跟著改那裡的預期值。
- `tools/` 放給使用者處理資料的工具，`scripts/` 放開發和 CI 用的腳本，新的檔照這個分。
- `src/static/` 放跟頁面一起部署的檔（現在只有 `og.png`）。複製它的是 `.github/workflows/pages.yml`，不是 `build.py`，加新檔要在那裡加一行。
- 組裝：`src/build.py`。它只把檔案照順序接起來，不改寫內容。加新的 JS 檔要記得寫進它的清單。
- 這些 JS 檔會被接成同一個函式，所以彼此看得到對方的名字，不用 import。ESLint 檢查的是接好之後的程式（`scripts/lint.js`），報錯時會指回原本的檔案和行號。
- 視覺上的修改先看 [docs/DESIGN.md](docs/DESIGN.md)，只用裡面定義的顏色、字體、間距。
- 資料格式變了，從 `data/format.json` 改起，再改 [docs/DATA.md](docs/DATA.md) 的說明；切公開層的工具、測試、頁面認得的格式編號都讀這個檔。資料 repo 放了一份它的複本，那邊的 CI 會檢查有沒有跟上。

資料本身在 [reading-network-data](https://github.com/wuharlem/reading-network-data)，規則相同，見那邊的 CONTRIBUTING。
