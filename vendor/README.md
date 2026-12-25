# vendor：遊戲要用的外部函式庫（放進專案，沒網路也開得起來）

| 檔案 | 版本 | 來源 | 授權 |
|---|---|---|---|
| `three-r128.min.js` | Three.js r128 | cdnjs（sha512 跟官方登記的一樣） | MIT，Three.js Authors |
| `peerjs-1.5.4.min.js` | PeerJS 1.5.4 | jsDelivr／npm（sha256 跟官方登記的一樣） | MIT，Michelle Bu、Eric Zhang |

檔名帶版本。換版本＝換檔名，並一起改 `index.html`、`sw.js` 的 `FILES`（`tests/qr.mjs` 會檢查三邊對得起來）。
