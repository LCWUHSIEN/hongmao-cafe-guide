# 烘貓咖啡｜入口過場原型

## 本機啟動

使用 Node.js 24 與 pnpm 11。

```sh
pnpm install
pnpm dev
```

- [導覽原型](http://localhost:5173/prototype/)
- [沖煮區 3D 與眨眼驗收](http://localhost:5173/prototype/?preview=brew-motion&blink=1)
- [開發者測試面板](http://localhost:5173/prototype/?dev)
- `pnpm build` 執行 TypeScript 檢查並建立 `dist/`。部署時保留 `dist/prototype/` 與 `dist/assets/` 的相對位置。
- `pnpm preview` 預覽正式建置。測試面板僅在開發伺服器且網址帶有 `?dev` 時顯示。

## 專案結構

```text
assets/
  scenes/           關門、開門、店內原圖
  character/        舊版角色圖與參考圖
    crayon-cat/      蠟筆角色原圖與過渡素材
prototype/
  index.html        獨立入口
src/
  assets.ts         圖片路徑、尺寸、腳底錨點、預載入
  main.tsx          React 場景、互動、素材復原、開發面板
  transition.ts     GSAP 時間軸、鏡頭參數與動畫清除
  style.css         直向場景、角色定位、對話與安全區
vite.config.ts      原型建置入口
tsconfig.json       TypeScript 設定
```

## 美術與過場

- 入口待機顯示原始關門圖。Three.js 推進到門內後，以該鏡位使用專案原有室內材質渲染的 `shop-interior-settled.png` 顯示對話背景。跳過也直接抵達這個視角。
- 原圖模式或 WebGL 無法使用時，先用合併版原圖開門，經門檻圖推進並短暫淡接至同一張室內背景。原始 `entrance-interior.png` 保留作為跨門檻時的素材。
- 原圖以 941 × 1672 等比例完整顯示。窄長手機或寬螢幕的餘邊由暖黑背景填滿。
- 入口黑貓從放下前掌依序抬到邀請姿勢，結束時停在抬掌圖。減少動態效果模式直接顯示抬掌圖。入口維持左下角近景、完整店門和自然裁切。
- 店內選擇「想探索適合自己的咖啡豆」後，同一座展示架淡接為近景。說明和提問共用一個泡泡，約 1.5 秒後呈現四個焙度選項。選完依序到酸質、香氣、口感，再走到展示架、沖煮區和窗邊推薦桌。選了還不確定不影響排序，沒有確認可用豆單時只顯示風味示意。

## 驗證結果

- Windows Edge 正式建置實測 390 × 844 手機直向模擬的完整 3D 過場、1440 × 900 桌面跳過動畫，以及 320 × 568 的原圖模式完整過場。
- 這三個案例都驗證了店門中央未被遮擋、對話保持三行、畫面無多餘捲動、室內選項回覆及重播。手機模擬也驗證眨眼切換了圖檔，前後位置與尺寸一致。
- 實體 iOS／Android 裝置仍待驗證。

## Three.js 過場擴充

React 管理互動與對話，`src/transition.ts` 透過 GSAP 驅動 `src/entrance-space.js` 的門扇與攝影機。

1. 確定店外與店內的共同座標、門洞寬高、地面基準、轉軸位置、眼高及鏡頭視角。
2. 提供可遮擋的門框、透明門扇、補齊的背景及對齊透視的室內分層素材。需要明顯視差或轉動視角時，提供有深度的平面分層或低面數店面模型。
3. 取得目標手機的 GPU 與紋理預算，實測 WebGL 能力及記憶體。保留現有圖片版，作為裝置無法繪製 WebGL 或啟用減少動態效果時的入口。
