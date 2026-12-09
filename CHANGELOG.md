# 更新紀錄 Changelog

程式的版號照 [Semantic Versioning](https://semver.org/lang/zh-TW/)：改了資料格式或建置指令而且舊的不能用，升第一碼；加功能升第二碼；修 bug 升第三碼。
版號寫在 `package.json`。合併到 `main` 時，如果這個版號還沒發過，GitHub Actions 會自動打 tag、發 Release，內容就是下面那一節。資料有自己的版號，見 [reading-network-data](https://github.com/wuharlem/reading-network-data)。

## v1.1.1 (2026-12-09)

- 修正：譜系時間軸讀作者生卒年（`years`）時，公元前和不滿三位數的年份會讀錯。「約前384–前322」被當成公元 384 年，「約50–約135」被讀成卒年 135。現在讀的是出生年，認得「前」、BC、BCE 和負號；沒有出生年的（如「–1961」）歸到「年代不明」，不再拿卒年來算。
- 時間軸上公元前的年份顯示成「前354」（英文介面 354 BC），不再是負數。

## v1.1.0 (2026-12-08)

- 作者頁多了一段作者介紹（`bio`）、維基百科連結（`wiki`），和一行「在這裡的位置」：這裡有幾本書、承自誰、影響了誰，從網絡算出來。
- 書頁在書名下面多了一兩句簡介（`intro`）。
- 資料格式第 2 版加了選填欄位：書 `intro`、`introEn`，作者 `bio`、`bioEn`、`wiki`。舊資料不用改；沒有這些欄位的節點頁面跟以前一樣。英文介面有英文版就顯示英文，沒有就顯示中文。
- 個人模式：ISBN 後面多了兩個由 ISBN 算出來的連結（書店搜尋、WorldCat 找圖書館）。ISBN 仍然只在個人層。

## v1.0.0 (2026-12-06)

第一個穩定版。頁面功能跟 v0.2.0 一樣，沒有新增或拿掉東西；升到 1.0.0 的意思是下面這幾樣從現在起算是對外的約定，要改而且舊的不能用時會升第一碼：

- 資料格式第 2 版（`data/format.json`，說明在 `docs/DATA.md`）：值是中性代碼，不是中文字。第 1 版的檔頁面仍然讀得懂。
- 建置指令 `python3 -I src/build.py <輸出資料夾> personal|public [資料網址]` 和環境變數 `SITE_URL`、`SITE_REPO`、`DATA_REPO`、`BUILD_COMMIT`。
- 頁面網址的寫法（`#作者或書的 id`、`#map-lanes`、`#map-sun`、`#path:甲>乙`）。
- 個人模式存在瀏覽器或 Claude 資料庫裡的欄位。

## v0.2.0 (2026-12-06)

- 資料格式第 2 版：語言、國家、`how`、`aspect`、主題的 `level`，以及個人層的閱讀狀態和負擔，都從中文字改成中性代碼（`ja`、`JP`、`own-account`、`to-read`…），清單在 `data/format.json`，說明在 `docs/DATA.md`。國家後面的補充拆到新欄位 `countryNote`、`countryNoteEn`。
- 第 1 版的 `data.json` 和存在瀏覽器裡的舊個人紀錄，頁面照樣能讀（讀的時候轉成代碼），畫面上的字不變。
- 新工具 `tools/upgrade_data.py <第 1 版> <第 2 版>`：把資料檔轉成第 2 版；遇到不認得的字會列出來，不寫檔。`tools/make_public_data.py` 只收第 2 版的檔。
- 頁面沒有收的國家或語言代碼，用瀏覽器內建的名稱顯示。

## v0.1.1 (2026-12-06)

- 修正：影響線有迴圈時，首頁的最長影響鏈會因為資料檔裡作者的順序不同而少算，現在不會了。
- 新增邏輯測試 `tests/logic/`（`npm run test:logic`，需要 Node 22 以上）：找路徑、對讀線索、最長影響鏈、譜系圖的算法不用開瀏覽器就能測。

## v0.1.0 (2026-12-06)

第一個有版號的版本。

- 頁面：作者頁（譜系圖和每條影響線的來源）、書頁（主題、對讀線索）、主題頁、問題頁、搜尋、中英文介面。
- 地圖：譜系時間軸和主題旭日圖，圖上可以搜尋。找路徑：任兩個作者、書、主題或問題之間怎麼連起來。
- 兩種模式：`public`，和加上閱讀狀態、評分、負擔的 `personal`。
- 建置：`src/build.py` 把 `src/page.html`、`src/css/`、`src/js/` 接成一個 `index.html`。
- 資料格式第 1 版，寫在 `data/format.json`；`data.json` 可以帶 `format` 和 `version`，頁面遇到比自己新的格式會直接說，不會亂猜。
- 頁尾顯示程式版號、部署的 commit 和資料版號。
- 測試：Python 單元測試、Playwright E2E（含雲端儲存的替身）、Prettier、ESLint；審查要看什麼寫在 `REVIEW.md`。
