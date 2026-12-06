# 資料格式 Data format

頁面只讀一個檔：`data.json`，裡面是 `{"format": 1, "version": "1.0.0", "nodes": [...], "edges": [...]}`。沒有值的欄位直接省略。
The page reads one file, `data.json`, shaped `{"format": 1, "version": "1.0.0", "nodes": [...], "edges": [...]}`. Leave out any field that has no value.

這份文件是寫給人看的。程式讀的是 [`data/format.json`](../data/format.json)：切公開層的工具、測試、頁面、資料 repo 的檢查都照它，所以改格式要從那個檔改起，再回來改這份說明（測試會檢查兩邊有沒有對上）。

## 格式編號和資料版號 Format and version

- `format`：資料格式的編號，現在是 `1`。格式改到舊頁面讀不懂的時候才加一。頁面遇到比自己認得的還新的編號，會請讀者更新頁面，不會硬讀。沒寫就當成 `1`。
- `version`：這份資料自己的版號（選填），寫成 `1.2.0` 這樣的三段。頁尾會顯示它，並連到資料 repo 的同名 Release。跟格式編號無關：加書、加線、修正錯字都只動 `version`。

## 節點 Nodes

每個節點都有 `id`（只能用英數和 `-`，同時是網址的 `#` 片段）、`type`、`label`（顯示名稱）、`original`（原文名稱，英文介面顯示這個）。

| type | id 前綴 | 其他欄位 |
|---|---|---|
| `book` 書 | `b-` | `year` 原作首次出版年（數字）、`lang` 原文語言、`source` 來源網址陣列 |
| `author` 作者 | `a-` | `country` 國家、`years` 生卒年（如 `1883–1924`）、`source` |
| `theme` 主題 | `t-` | |
| `motif` 母題 | `m-` | `question` 這個母題在問的問題；`questionEn` 同一個問題的英文（選填，英文介面顯示）；把相近的主題收在一起 |
| `field` 領域 | `f-` | `level`：`大類` 或 `文類` |
| `award` 獎項 | `aw-` | |

每個節點至少要有一條連線。沒有任何連線的節點不該出現在公開資料裡，`tools/make_public_data.py` 會自動丟掉。

`country` 和 `lang` 用中文寫（如 `法國`、`法文`）。英文介面會照頁面內建的對照表顯示英文，表裡沒有的就照原樣顯示。

## 連線 Edges

每條連線有 `type`、`source`、`target`（都是節點 id）。

| type | source → target | 其他欄位 |
|---|---|---|
| `wrote` | 作者 → 書 | |
| `theme` | 書 → 主題 | |
| `motif` | 主題 → 母題 | |
| `field` | 書 → 領域 | |
| `award` | 書或作者 → 獎項 | `note`、`ref`（一個來源網址，或網址陣列） |
| `influence` | 影響別人的 → 受影響的 | `note` 說明、`how` 怎麼知道的（陣列，如 `["自述"]`）、`aspect` 影響在哪方面（陣列）、`ref` 來源網址陣列、`refNote` 來源的補充說明 |
| `cite`、`mention` | 被引用或被提到的 → 引用它的 | 同 `influence` |

`how` 只用這些詞：`師承`、`自述`、`評論`、`改寫`、`致敬`、`回應`、`同一作者`。`aspect` 只用：`文體`、`主題`、`形式`、`思想`、`題材`、`啟蒙`。

譜系線（`influence`、`cite`、`mention`）是這個網絡的重點：每一條都應該有 `ref` 來源，`note` 寫清楚繼承了什麼、怎麼轉化。

## 個人層 Personal layer

`personal` 模式的頁面還會讀下面這些選填欄位，公開資料不需要它們：

- 書：`isbn`、`readLang` 閱讀語言、`series` 系列、`diff` 難度估計、`loadEst` 負擔估計、`rec` 與 `recWhy` 建議、`byClaude` 與 `pickWhy`（別人推薦、不是自己加的書）。
- 連線：`translated`（譯者 → 書）、`form`（書 → 形式）。

閱讀狀態、評分、讀完日期、自己填的負擔與難度**不在 `data.json` 裡**。它們存在瀏覽器的 localStorage（鍵 `reading-network-overlay-v1`），不會離開你的裝置，也不會進任何 repo。

## 從私人資料切出公開資料

如果你自己的 `data.json` 帶了個人層欄位，用這支工具切出可以公開的那一層（只留上面兩張表列出的欄位）：

```
python3 -I tools/make_public_data.py <你的 data.json> <輸出的公開 data.json> [regex] [version]
```

`regex` 是要另外擋掉的字（例如你自己的名字），不需要就寫 `""`；`version` 是這次要發佈的資料版號。
