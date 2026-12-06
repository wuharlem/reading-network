# 怎麼改這個 repo Contributing

## 規則 Rules

1. **不直接推到 `main`**。每次修改都開一個 feature branch，再發 pull request。
2. **CI 全部通過才能合併**。`Tests` workflow 的 `unit` 和 `e2e` 兩個檢查有一個是紅的就不合併，先修好。不可以為了讓它變綠而跳過或刪掉測試。
3. **改程式要一起改測試**。新功能加測試，修 bug 先加一個會失敗的測試。
4. **不放個人資料**。閱讀狀態、評分、筆記、私人的 `data.json` 都不屬於這個 repo；`data/sample/` 只放公開層的資料。

Never push to `main`: open a feature branch and a pull request, and merge only when both `unit` and `e2e` checks are green. Change tests together with code. No personal data.

## 流程 Steps

```
git checkout -b fix-something
# 修改
python3 -m unittest discover -s tests     # 單元測試
npm ci && npx playwright test             # E2E（用本機的 Chrome，不連外網）
git commit -am "Fix ..." && git push -u origin fix-something
# 到 GitHub 開 pull request，等檢查通過再合併
```

合併到 `main` 之後，`Deploy to GitHub Pages` 會自動把網站更新到 https://wuharlem.github.io/reading-network/ 。

## 改哪裡 Where things live

- 版面、樣式、作者頁、書頁、主題頁：`src/base.html`
- 個人層（我的書）和組裝：`src/build.py`
- 地圖：`src/maps.js`、`src/maps2.js`；找路徑：`src/paths.js`
- 視覺上的修改先看 [docs/DESIGN.md](docs/DESIGN.md)，只用裡面定義的顏色、字體、間距。
- 資料格式變了，[docs/DATA.md](docs/DATA.md)、`tools/make_public_data.py`、`tests/test_data.py` 和資料 repo 的 `scripts/validate.py` 要一起改。

資料本身在 [reading-network-data](https://github.com/wuharlem/reading-network-data)，規則相同，見那邊的 CONTRIBUTING。
