# 資料格式 Data format

頁面只讀一個檔：`data.json`，裡面是 `{"format": 2, "version": "2.0.0", "nodes": [...], "edges": [...]}`。沒有值的欄位直接省略。
The page reads one file, `data.json`, shaped `{"format": 2, "version": "2.0.0", "nodes": [...], "edges": [...]}`. Leave out any field that has no value.

這份文件是寫給人看的。程式讀的是 [`data/format.json`](../data/format.json)：切公開層的工具、測試、頁面、資料 repo 的檢查都照它，所以改格式要從那個檔改起，再回來改這份說明（測試會檢查兩邊有沒有對上）。

## 格式編號和資料版號 Format and version

- `format`：資料格式的編號，現在是 `2`。格式改到舊頁面讀不懂的時候才加一。頁面遇到比自己認得的還新的編號，會請讀者更新頁面，不會硬讀。沒寫就當成 `1`。
  - 第 1 版用中文詞當值（`法文`、`美國`、`自述`、`讀完`）。第 2 版起，程式要比對的值一律是代碼，畫面上的字由頁面照介面語言顯示。頁面仍然讀得懂第 1 版的檔（載入時換成代碼），要把檔案本身轉過來用 `python3 -I tools/upgrade_data.py <舊檔> <新檔>`；舊詞和代碼的對照在 [`data/format-1-values.json`](../data/format-1-values.json)。
- `version`：這份資料自己的版號（選填），寫成 `1.2.0` 這樣的三段。頁尾會顯示它，並連到資料 repo 的同名 Release。跟格式編號無關：加書、加線、修正錯字都只動 `version`。

## 節點 Nodes

每個節點都有 `id`（只能用英數和 `-`，同時是網址的 `#` 片段）、`type`、`label`（顯示名稱）、`original`（原文名稱，英文介面顯示這個）。

| type | id 前綴 | 其他欄位 |
|---|---|---|
| `book` 書 | `b-` | `year` 原作首次出版年（數字）、`lang` 原文語言代碼、`intro` 一兩句簡介、`introEn` 同一段的英文（選填）、`source` 來源網址陣列 |
| `author` 作者 | `a-` | `country` 國家代碼、`countryNote` 跟國家有關的補充（如 `生於德國`）、`countryNoteEn` 同一句的英文、`years` 生卒年（如 `1883–1924`）、`bio` 兩三句作者介紹、`bioEn` 同一段的英文（選填）、`wiki` 維基百科條目的網址（`https://<語言>.wikipedia.org/wiki/<條目>`，其他網址不會顯示）、`source` |
| `theme` 主題 | `t-` | |
| `motif` 母題 | `m-` | `question` 這個母題在問的問題；`questionEn` 同一個問題的英文（選填，英文介面顯示）；把相近的主題收在一起 |
| `field` 領域 | `f-` | `level`：`broad`（大類）或 `genre`（文類） |
| `award` 獎項 | `aw-` | |

每個節點至少要有一條連線。沒有任何連線的節點不該出現在公開資料裡，`tools/make_public_data.py` 會自動丟掉。

`intro` 和 `bio` 是自己寫的短文，不是貼來的：書封文案是出版社的，維基百科是 CC BY-SA，照抄進來都會跟這份資料的授權衝突。用自己的話寫，事實要查得到，查的頁面放進 `source`；`wiki` 給讀者一個往下讀的連結。書的簡介只寫到書封文案會說的程度，不寫情節轉折和結局。英文介面有 `introEn`、`bioEn` 就顯示英文，沒有就顯示中文。

`lang` 寫 ISO 639 的語言代碼，小寫兩到三個字母：`en`、`fr`、`zh`、`grc`（古希臘文）。

`country` 寫 ISO 3166 的兩個大寫字母：`US`、`FR`、`TW`。沒有 ISO 代碼的國家用 `x-` 開頭的自訂代碼，目前有 `x-ancient-greece`、`x-ancient-rome`、`x-austria-hungary`、`x-tibet`；蘇聯用 ISO 保留的 `SU`。「生於某地」「後來定居某地」這類補充不要塞進 `country`，寫在 `countryNote`，有英文就另外寫 `countryNoteEn`。

頁面內建一張代碼對照表（`src/js/i18n.js` 的 `CTRY`、`LANG`），照介面語言顯示國名和語言名；表裡沒有的代碼由瀏覽器命名（`Intl.DisplayNames`），自訂的 `x-` 代碼要自己加進表裡，不然畫面會直接顯示代碼。

## 連線 Edges

每條連線有 `type`、`source`、`target`（都是節點 id）。

| type | source → target | 其他欄位 |
|---|---|---|
| `wrote` | 作者 → 書 | |
| `theme` | 書 → 主題 | |
| `motif` | 主題 → 母題 | |
| `field` | 書 → 領域 | |
| `award` | 書或作者 → 獎項 | `note`、`ref`（一個來源網址，或網址陣列） |
| `influence` | 影響別人的 → 受影響的 | `note` 說明、`how` 怎麼知道的（陣列，如 `["own-account"]`）、`aspect` 影響在哪方面（陣列）、`ref` 來源網址陣列、`refNote` 來源的補充說明 |
| `cite`、`mention` | 被引用或被提到的 → 引用它的 | 同 `influence` |

`how` 只用這些代碼：

| 代碼 | 意思 |
|---|---|
| `teacher` | 師承：直接的師生關係 |
| `own-account` | 自述：受影響的人自己說過 |
| `critics` | 評論：研究者或評論者的說法 |
| `rewriting` | 改寫：重寫了對方的作品 |
| `homage` | 致敬 |
| `response` | 回應：針對對方而寫 |
| `same-writer` | 同一作者 |

`aspect` 只用：`style` 文體、`theme` 主題、`form` 形式、`ideas` 思想、`subject` 題材、`first-spark` 啟蒙。

譜系線（`influence`、`cite`、`mention`）是這個網絡的重點：每一條都應該有 `ref` 來源，`note` 寫清楚繼承了什麼、怎麼轉化。

## 個人層 Personal layer

`personal` 模式的頁面還會讀下面這些選填欄位，公開資料不需要它們：

- 書：`isbn`、`readLang` 閱讀語言（語言代碼）、`series` 系列、`diff` 難度估計（`lang`、`form`、`pre` 各填 `low`、`mid`、`high`）、`loadEst` 負擔估計（`brain`、`emotion` 填 `low`、`mid`、`high`，`time` 填 `any` 零碎可或 `block` 要整塊）、`rec` 與 `recWhy` 建議（自由文字）、`byClaude` 與 `pickWhy`（別人推薦、不是自己加的書）。
- 連線：`translated`（譯者 → 書）、`form`（書 → 形式）。

閱讀狀態、評分、讀完日期、自己填的負擔與難度**不在 `data.json` 裡**。它們存在瀏覽器的 localStorage（鍵 `reading-network-overlay-v1`），不會離開你的裝置，也不會進任何 repo。存的也是代碼：`status` 是 `done` 讀完、`reading` 在讀、`paused` 擱置（待讀不存）；負擔和難度同上，另外 `notes` 填 `skip` 不用記或 `take` 要記。以前用中文詞存的紀錄照樣讀得到，下次改那本書的時候會改存成代碼。

## 從私人資料切出公開資料

如果你自己的 `data.json` 帶了個人層欄位，用這支工具切出可以公開的那一層（只留上面兩張表列出的欄位）：

```
python3 -I tools/make_public_data.py <你的 data.json> <輸出的公開 data.json> [regex] [version]
```

你的檔要先是第 2 版格式（最上層有 `"format": 2`）；還是第 1 版的話，先用 `tools/upgrade_data.py` 轉。

`regex` 是要另外擋掉的字（例如你自己的名字），不需要就寫 `""`；`version` 是這次要發佈的資料版號。
