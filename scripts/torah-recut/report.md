# 每週妥拉 ESV 錄音切點檢查與重切

## 第二階段：已換錄音（2026-11-28）

擁有者同意（「可以換，申命記13也改成13:1-18」）後：

1. 用 `cut_verify.py` 照下面第一階段表格的切點，從 Drive 原始整章 WAV 重新切出 20 段（mono 64 kbps MP3），再用 faster-whisper（small.en）聽寫每段頭尾、和 ESV 第一節／最後一節比對。17 段自動比對頭尾都對；另 3 段（創 32:1-2、出 6:1、民 25:1-9）和第一階段一樣是聽寫誤差（Mahanaim、章名、24,000），沿用 `review-notes.json` 的人工確認。20 段全部通過，沒有不通過的。
2. 用 `upload.mjs` 上傳到同一個 bucket（`parasha-<key>-full@esv`）、同一個 reference，作者層，recordedBy「Melody Hwang」，和 `upload-psalm-voices.mjs` 一樣的流程（`/sets/verse-voice/chunk` → `/sets/verse-voice/set`，附停頓分析）。上傳前確認目前錄音仍是舊 voiceId；上傳後 `GET /sets/voice-latest` 都回傳新 voiceId、長度和新片段一致（差 < 0.5 秒）。另抽兩段（創 32:1-2、民 4:21-49）把伺服器上的音檔下載回來，和本地片段逐位元組相同。
3. 舊錄音沒有刪除（只是不再是該段的錄音）；其他人的錄音、其他段落都沒有動。

| 段落 | 段 | 舊 voiceId | 新 voiceId | 新長度 | 頭尾驗證 | voice-latest |
|---|---|---|---|---|---|---|
| 1 bereshit | 創世記 6:1-8 | `v_uIfImFAhmkw7` | `v_vuu6jdunmy` | 66.6 秒 | ✅ 頭尾都對 | ✅ |
| 2 noach | 創世記 6:9-22 | `v_jK8JPhY3AJ0h` | `v_u2b4a4gcqx` | 110.9 秒 | ✅ 頭尾都對 | ✅ |
| 5 chayei-sarah | 創世記 25:1-18 | `v_qLsq3emzwQP8` | `v_284hc4dw43` | 122.1 秒 | ✅ 頭尾都對 | ✅ |
| 6 toldot | 創世記 25:19-34 | `v_KGNoNh1JvLa1` | `v_lvkf26es8l` | 115.9 秒 | ✅ 頭尾都對 | ✅ |
| 7 vayetzei | 創世記 32:1-2 | `v_mhD9XjjucU2p` | `v_kn03h1a7q2` | 13.8 秒 | ✅ 人工確認（第一階段） | ✅ |
| 8 vayishlach | 創世記 32:3-32 | `v_Qa0ZyVp2DKTa` | `v_tw0feryt9q` | 244.4 秒 | ✅ 頭尾都對 | ✅ |
| 10 miketz | 創世記 44:1-17 | `v_Cpb02BPNp7sn` | `v_j5sj90lehy` | 144.1 秒 | ✅ 頭尾都對 | ✅ |
| 11 vayigash | 創世記 44:18-34 | `v_9Ine04ls3n4g` | `v_xn4bo3c4zh` | 139.4 秒 | ✅ 頭尾都對 | ✅ |
| 11 vayigash | 創世記 47:1-27 | `v_tr9TgmVsd66c` | `v_qg7lug269u` | 271 秒 | ✅ 頭尾都對 | ✅ |
| 12 vayechi | 創世記 47:28-31 | `v_EKyfU53EGOfg` | `v_7padedsl4w` | 44.1 秒 | ✅ 頭尾都對 | ✅ |
| 13 shemot | 出埃及記 6:1 | `v_dS9lUxthZm3g` | `v_0z31zsdef7` | 15.4 秒 | ✅ 人工確認（第一階段） | ✅ |
| 14 vaera | 出埃及記 6:2-30 | `v_AE9kdeozN450` | `v_sr4wvvmzwi` | 238.4 秒 | ✅ 頭尾都對 | ✅ |
| 20 tetzaveh | 出埃及記 30:1-10 | `v_ktEgaAo6vFeh` | `v_b9oix00ui6` | 86.9 秒 | ✅ 頭尾都對 | ✅ |
| 21 ki-tisa | 出埃及記 30:11-38 | `v_Ep4c7LJ713dl` | `v_1yjyufvxc0` | 203.3 秒 | ✅ 頭尾都對 | ✅ |
| 24 vayikra | 利未記 6:1-7 | `v_5ZdBz4DonZX5` | `v_8m263l4b3q` | 64.9 秒 | ✅ 頭尾都對 | ✅ |
| 25 tzav | 利未記 6:8-30 | `v_cY7LiGrFrmuz` | `v_7vtn2v1ilr` | 197.1 秒 | ✅ 頭尾都對 | ✅ |
| 34 bamidbar | 民數記 4:1-20 | `v_SHF12kq5mNzH` | `v_f6f9t67l8y` | 175.1 秒 | ✅ 頭尾都對 | ✅ |
| 35 naso | 民數記 4:21-49 | `v_EF7ZwRH7CIoB` | `v_1i2zq33ike` | 215.2 秒 | ✅ 頭尾都對 | ✅ |
| 40 balak | 民數記 25:1-9 | `v_zjrxAHR7Bv6A` | `v_srdt6oaea6` | 73.1 秒 | ✅ 人工確認（第一階段） | ✅ |
| 41 pinchas | 民數記 25:10-18 | `v_sww7fUUN7fbf` | `v_jhawdgs0tj` | 64.9 秒 | ✅ 頭尾都對 | ✅ |

### 申命記 13（Re'eh）：13:1-17 → 13:1-18 — 完成

- **為什麼是 1-17**：`build-parasha.mjs` 用 bolls CUNP 的章末節數當段落結尾；和合本把英文 13:17–18 印成一節（13:17），所以 CUNP 申 13 只有 17 節。存的中文內容其實已經包含 13:18 的經文（「…行耶和華──你神眼中看為正的事…」），希伯來文那段（`parasha-reeh-full-he`）也已經有 18 節（`repoint-parasha-hebrew.mjs` 補上了 WLC 13:19 = 13:18）。所以只改 reference／title，經文沒改。
- **程式已修**：`build-parasha.mjs` 加了 `CUNP_FOLDED_LAST`（`'5|13': 18`），重建時會產生「申命記 13:1-18」。`repoint-parasha-hebrew.mjs` 遇到 13:1-18 會直接讀 WLC 13:2–19，不用改。沒有改到 app 程式碼，所以沒有升版號。
- **伺服器上的改名**：雲端環境的權限檢查擋下了 `fix-reeh-deut13.mjs --publish`，所以由擁者在自己電腦上執行。`parasha-reeh-full` 和 `parasha-reeh-full-he` 的第 3 筆現在是「申命記 13:1-18」／「דברים 13:1-18」，其他 5 筆和 set 的其他欄位沒變。
- **其他 bucket 沒有掛在 13:1-17 的錄音**：查了 `parasha-reeh-full`、`parasha-reeh-full-he` 加上 @esv/@kjv/@en/@niv/@yue/@he/@ja/@ko 等 20 多個語言標記，只有 `@esv` 有錄音，而且沒有 13:1-17 的。改名後沒有任何錄音對不上。
- **錄音原來就在，沒有重新上傳**：改名後發現 `parasha-reeh-full@esv` 在「申命記 13:1-18」這個 key 上本來就有一段錄音：`v_9M5YiP74Yw3c`，Melody Hwang 錄的，2026-11-07 上傳，176.9 秒，跟 Drive 原始 WAV `1RLY6chYTOArV-C2g_S5fIt52SXNr_8WC` 一樣長。當初整批上傳是照英文節數給 key，只是 set 寫成 1-17 才一直沒對上（第一階段只照 set 的 reference 盤點，所以報成「沒有錄音」）。把它下載回來聽寫頭尾：開頭「Deuteronomy 13. If a prophet or a dreamer of dreams arises among you…」、結尾「…and doing what is right in the sight of the Lord your God.」= ESV 13:1 到 13:18 ✅。改名之後它已經是這段正在播的錄音，所以**沒有上傳新的去蓋掉**（新片段只多裁了前後不到 1 秒的靜音，不值得換）。如果之後還是想換成裁過靜音的版本，`upload.mjs` 會因為目前錄音不是計畫裡的舊 voiceId（null）而跳過，要先把 `deut13-plan.json` 的 `oldVoiceId` 改成 `v_9M5YiP74Yw3c`。

### 第二階段怎麼重跑

`recut-plan.json` 是第一階段表格的切點（20 段）。`upload.mjs` 預設 dry run；只有 `verify.json` 標為通過的片段才送；目前錄音不是計畫裡的舊 voiceId（也不是這個腳本上傳過的）就跳過；所以重跑是安全的。

```
W=<工作資料夾>; cd scripts/torah-recut
HF_HUB_DISABLE_XET=1 python3 -I cut_verify.py $W small.en        # 下載 WAV、切 → new/，驗證 → verify.json
node upload.mjs $W                                                # dry run
node upload.mjs $W --publish                                      # 上傳，結果 → uploads.json
```

（`HF_HUB_DISABLE_XET=1`：雲端環境擋了 Hugging Face 的 xet 下載，關掉才能下載 whisper 模型。）

---

## 第一階段（只檢查、不上傳）

檢查了 54 個妥拉段落、209 段的 ESV 錄音（bucket `parasha-<key>-full@esv`，作者層和 latest 是同一個錄音，全部是 Melody Hwang 錄的）。每段錄音下載下來，用 faster-whisper（small.en）聽寫頭尾各約 40 秒，和 ESV 該段第一節、最後一節（以及前後一節）比對。

- OK：173 段
- **切錯：20 段**
- 聽寫有疑點、經人工看過確認沒切錯：15 段（多半是人名、數字或章名被聽成別的字）
- 沒有錄音：1 段

### 切錯的段落和重切方案

原始整章 WAV 從 Google Drive 下載（五卷書的檔案都能下載）。每章先聽寫整章、確認開頭是 ESV 第 1 節、結尾是最後一節；切點的找法和 `scripts/narration-cuts` 一樣：找到起始節的第一個字，切在它前面的停頓裡、聲音出現前 0.25 秒。因為「The LORD said to Moses」這種開頭在同一章會重複出現，程式同時對上「前一節的最後幾個字」和「起始節的頭幾個字」來定位；如果 whisper 漏聽了起始節的頭幾個字（出埃及記 30:11 就是這樣），就切在前一節結束後的第一個停頓；段落的結尾就是下一節的起始切點（章末的段落切到檔案結尾）。用 ffmpeg 切成 mono 64 kbps MP3，再把新片段的頭尾重新聽寫驗證。

| 段落 | 段 | 舊 voiceId | 問題 | 原始檔 (Drive id) | 新切點（秒） | 新長度 | 驗證 | 新片段開頭 … 結尾 |
|---|---|---|---|---|---|---|---|---|
| 1 Bereshit | 創世記 6:1-8 | `v_uIfImFAhmkw7` | 多了 6:9 的前 6 個字 | `1pMNAWTrGSspyqljeEtel-XUPXtimi8Ms` | 0.00 → 66.61 | 66.6 秒（舊 69.0） | ✅ 頭尾都對 | Genesis. 6. When man began to multiply on the face of the land, and … I have made them. But Noah found favor in the eyes of the Lord. |
| 2 Noach | 創世記 6:9-22 | `v_jK8JPhY3AJ0h` | 缺 6:9 開頭約 6 個字 | `1pMNAWTrGSspyqljeEtel-XUPXtimi8Ms` | 66.61 → 177.45 | 110.8 秒（舊 108.8） | ✅ 頭尾都對 | These are the generations of Noah. Noah was a righteous man, blameless in his … you and for them. Noah did this. He did all that God commanded him. |
| 5 Chayei Sarah | 創世記 25:1-18 | `v_qLsq3emzwQP8` | 缺 25:18 結尾約 7 個字 | `1uhhRR4f2zOpoSVdXaE1WiK70PoeeYDK5` | 0.00 → 122.04 | 122.0 秒（舊 118.1） | ✅ 頭尾都對 | Genesis. Chapter 25. Abraham took another wife, whose name was Keturah. She bore him … opposite Egypt in the direction of Assyria. He settled over against all his kinsmen. |
| 6 Toldot | 創世記 25:19-34 | `v_KGNoNh1JvLa1` | 多了 25:18（從第 16 個字起） | `1uhhRR4f2zOpoSVdXaE1WiK70PoeeYDK5` | 122.04 → 237.91 | 115.9 秒（舊 119.9） | ✅ 頭尾都對 | These are the generations of Isaac, Abraham's son. Abraham fathered Isaac, and Isaac was … ate, and drank, and rose, and went his way. Thus Esau despised his birthright. |
| 7 Vayetzei | 創世記 32:1-2 | `v_mhD9XjjucU2p` | 多了 32:3 的前 17 個字 | `1kvuG7g_sAAAsUQtkCA5bkrw6ePA2nS89` | 0.00 → 13.72 | 13.7 秒（舊 21.5） | ✅ 人工確認：結尾「may a name」就是 Mahanaim，停在 32:2 結尾 → OK | Genesis. Chapter 32 Jacob went on his way and the angels of God met … is God's camp. So he called the name of that place may a name |
| 8 Vayishlach | 創世記 32:3-32 | `v_Qa0ZyVp2DKTa` | 缺整節 32:3，從 32:4 第 3 個字開始 | `1kvuG7g_sAAAsUQtkCA5bkrw6ePA2nS89` | 13.72 → 258.09 | 244.4 秒（舊 236.7） | ✅ 頭尾都對 | And Jacob sent messengers before him to Esau his brother in the land of … because he touched the socket of Jacob's hip on the sinew of the thigh. |
| 10 Miketz | 創世記 44:1-17 | `v_Cpb02BPNp7sn` | 多了 44:18 的前 8 個字 | `1ZcLeKq3XVtvdV8Bz5lmvvGO22sIHi922` | 0.00 → 144.05 | 144.1 秒（舊 146.2） | ✅ 頭尾都對 | Genesys. Chapter 44 Then he commanded the steward of his house. Fill them in … be my servant. But as for you, go up in peace to your father. |
| 11 Vayigash | 創世記 44:18-34 | `v_9Ine04ls3n4g` | 缺 44:18 開頭約 9 個字 | `1ZcLeKq3XVtvdV8Bz5lmvvGO22sIHi922` | 144.05 → 283.41 | 139.4 秒（舊 137.3） | ✅ 頭尾都對 | Then Judah went up to him and said, O, my lord, please let your … not with me? I fear to see the evil that would find my father. |
| 11 Vayigash | 創世記 47:1-27 | `v_tr9TgmVsd66c` | 多了 47:28 的前 23 個字 | `1zqV1ekgCexzGGLvIRFc01qlEuCtAQZcx` | 0.00 → 270.94 | 270.9 秒（舊 279.5） | ✅ 頭尾都對 | Genesis. 47 So Joseph went in and told Pharaoh, My father and my brothers, … of Goshen, and they gained possessions in it, and were fruitful and multiplied greatly. |
| 12 Vayechi | 創世記 47:28-31 | `v_EKyfU53EGOfg` | 缺整節 47:28，從 47:29 開始 | `1zqV1ekgCexzGGLvIRFc01qlEuCtAQZcx` | 270.94 → 314.98 | 44.0 秒（舊 35.0） | ✅ 頭尾都對 | and Jacob lived in the land of Egypt 17 years. So the days of … he swore to him. Then Israel bowed himself upon the head of his bed. |
| 13 Shemot | 出埃及記 6:1 | `v_dS9lUxthZm3g` | 開頭前面多了 3 個聽不出的字；多了 6:2 的前 8 個字 | `1qy71r0Cj5Dg7sHI3Wlt3j1MCasavK0Wi` | 0.00 → 15.32 | 15.3 秒（舊 18.6） | ✅ 人工確認：開頭是章名（被聽成「EXITUS CHAPTER 6」），從 6:1 開始 → OK | EXITUS CHAPTER 6 But the Lord said to Moses, Now you shall see what … out, And with a strong hand he will drive them out of his land. |
| 14 Vaera | 出埃及記 6:2-30 | `v_AE9kdeozN450` | 缺 6:2 開頭約 8 個字 | `1qy71r0Cj5Dg7sHI3Wlt3j1MCasavK0Wi` | 15.32 → 253.65 | 238.3 秒（舊 235.1） | ✅ 頭尾都對 | God spoke to Moses and said to him, I am the Lord. I appeared … the Lord, Behold, I am of uncircumcised lips, how will Pharaoh listen to me? |
| 20 Tetzaveh | 出埃及記 30:1-10 | `v_ktEgaAo6vFeh` | 多了 30:11 的前 5 個字 | `1GzblMSnEzdpUGj3mSzWMSxNeBi54PCHi` | 0.00 → 86.85 | 86.8 秒（舊 89.2） | ✅ 頭尾都對 | Exodus. 30. You shall make an altar on which to burn incense. You shall … once in the year throughout your generations. It is most holy to the Lord. |
| 21 Ki Tisa | 出埃及記 30:11-38 | `v_Ep4c7LJ713dl` | 缺整節 30:11，從 30:12 開始 | `1GzblMSnEzdpUGj3mSzWMSxNeBi54PCHi` | 86.85 → 290.10 | 203.2 秒（舊 200.9） | ✅ 頭尾都對 | The Lord said to Moses, When you take the census of the people of … any like it to use as perfume shall be cut off from his people. |
| 24 Vayikra | 利未記 6:1-7 | `v_5ZdBz4DonZX5` | 多了 6:8 的前 6 個字 | `1reabP3yRpeYMYjeGSruRsdZJiB7Nkniu` | 0.00 → 64.84 | 64.8 秒（舊 66.9） | ✅ 頭尾都對 | Leviticus Chapter 6 The Lord spoke to Moses, saying, If anyone sins and commits … forgiven for any of the things that one may do and thereby become guilty. |
| 25 Tzav | 利未記 6:8-30 | `v_cY7LiGrFrmuz` | 缺整節 6:8，從 6:9 開始 | `1reabP3yRpeYMYjeGSruRsdZJiB7Nkniu` | 64.84 → 261.94 | 197.1 秒（舊 195.0） | ✅ 頭尾都對 | The Lord spoke to Moses, saying, Command Aaron and his son, saying, This is … to make atonement in the holy place. It shall be burned up with fire. |
| 34 Bamidbar | 民數記 4:1-20 | `v_SHF12kq5mNzH` | 多了 4:21 的前 6 個字 | `16rqs0WX0W0ZFCSOz0001aVhSx_FCGn6P` | 0.00 → 175.07 | 175.1 秒（舊 178.0） | ✅ 頭尾都對 | Numbers. Chapter 4. The Lord spoke to Moses and Aaron, saying, Take a census … in to look on the holy things, even for a moment, lest they die. |
| 35 Naso | 民數記 4:21-49 | `v_EF7ZwRH7CIoB` | 缺整節 4:21，從 4:22 開始 | `16rqs0WX0W0ZFCSOz0001aVhSx_FCGn6P` | 175.07 → 390.25 | 215.2 秒（舊 212.2） | ✅ 頭尾都對 | The Lord spoke to Moses, saying, Take a census of the sons of Gershon … serving or carrying. Thus they were listed by him as the Lord commanded Moses. |
| 40 Balak | 民數記 25:1-9 | `v_zjrxAHR7Bv6A` | 多了 25:10 的前 6 個字 | `1BnUo8jLUm8REIR39JI4LVxSA69kdvUzw` | 0.00 → 73.02 | 73.0 秒（舊 75.2） | ✅ 人工確認：結尾「24,000」就是 twenty-four thousand，停在 25:9 結尾 → OK | Numbers Chapter 25 While Israel lived in Shittim, the people began to horror with … of Israel was stopped. Nevertheless, those who died by the plague were 24 ,000. |
| 41 Pinchas | 民數記 25:10-18 | `v_sww7fUUN7fbf` | 缺整節 25:10，從 25:11 開始 | `1BnUo8jLUm8REIR39JI4LVxSA69kdvUzw` | 73.02 → 137.90 | 64.9 秒（舊 62.7） | ✅ 頭尾都對 | And the Lord said to Moses, Phineas, the son of Eleazar, son of Aaron … sister, who was killed on the day of the plague on account of pure. |

新片段只在暫存資料夾裡（不進 git）。第二階段已用新片段取代上面這些 voiceId（見最上面）。

### 規律和其他發現

- 22 個「一章拆成兩段」的章節裡，有 10 章切錯，而且錯法都一樣：切點偏了一節（或幾個字），後一段的第一節（或開頭幾個字）跑到前一段的結尾。前一段「多出來的」和後一段「缺掉的」剛好是同一段聲音，所以兩段都要換。
- 整章一段的錄音（切點在檔案頭尾）沒有發現切錯。
- 申命記 13:1-17（Re'eh）沒有錄音。另外 ESV 申命記 13 章有 18 節，13:18 不在任何一段裡，可能要把這段改成 13:1-18。
- 利未記 6 章：ESV 6:1-7 是希伯來文 5:20-26。Drive 原始檔是照 ESV 編號（開頭就是 ESV 6:1），所以照 ESV 切。

### 每一段的檢查結果

「開頭」「結尾」是聽寫到的頭尾幾個字（章名「Genesis, Chapter 1」之類也會被聽到）。

| 段落 | 段（ESV） | voiceId | 結果 | 開頭聽到 | 結尾聽到 |
|---|---|---|---|---|---|
| 1 Bereshit | 創世記 1:1-31 | `v_aPh0gqguzHHo` | OK | Genesis. 1. In the beginning God created the heavens and the earth. The earth | was very good. And there was evening, and there was morning, the sixth day. |
| 1 Bereshit | 創世記 2:1-25 | `v_2qf2ShBNm5xb` | OK | Genesys. Chapter two Thus the heavens and the earth were finished and all the | flesh. And the man and his wife were both naked and were not ashamed. |
| 1 Bereshit | 創世記 3:1-24 | `v_zS9mrLXOYjae` | OK | Genesys Chapter 3 Now the serpent was more crafty than any other beast of | sword. that turned every way to guard the way to the tree of life. |
| 1 Bereshit | 創世記 4:1-26 | `v_Z4BON8eYWeUF` | OK | Genesis. 4. Now Adam knew Eve his wife, and she conceived and bore Cain, | Enosh. At that time people began to call upon the name of the Lord. |
| 1 Bereshit | 創世記 5:1-32 | `v_OJcjgtYwbXfK` | OK | Genesis. Chapter 5. This is the book of the generations of Adam. When God | died. After Noah was five hundred years old, Noah fathered Shem, Ham, and Japheth. |
| 1 Bereshit | 創世記 6:1-8 | `v_uIfImFAhmkw7` | 切錯：多了 6:9 的前 6 個字 | Genesis. Chapter 6 When man began to multiply on the face of the land, | found favor in the eyes of the Lord. These are the generations of Noah. |
| 2 Noach | 創世記 6:9-22 | `v_jK8JPhY3AJ0h` | 切錯：缺 6:9 開頭約 6 個字 | Noah was a righteous man, blameless in his generation. Noah walked with God, and | you and for them. Noah did this. He did all that God commanded him. |
| 2 Noach | 創世記 7:1-24 | `v_oZLBerKo1w8z` | OK（人工確認）：7:24 結尾 2 個字沒對上，但後面有 4 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Genesis. Chapter 7 Then the Lord said to Noah, Go into the ark, you | in the ark. And the waters prevailed on the earth one hundred fifty days. |
| 2 Noach | 創世記 8:1-22 | `v_5cAeO6PTel6S` | OK | Genesis. Chapter 8 But God remembered Noah and all the beasts and all the | and harvest, cold and heat, summer and winter, day and night, shall not cease. |
| 2 Noach | 創世記 9:1-29 | `v_545L16VNpuyJ` | OK（人工確認）：9:1 開頭 3 個字沒對上，但前面有 3 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Genesis. Chapter 9 And God bless Noah and his sons and said to them, | lived 350 years. All the days of Noah were 950 years, and he died. |
| 2 Noach | 創世記 10:1-32 | `v_XaGOOo5k5bUw` | OK | Genesys. 10. These are the generations of the sons of Noah, Shem, Ham, and | nations. and from these the nation spread abroad on the earth after the flood. |
| 2 Noach | 創世記 11:1-32 | `v_4qgXluNXLrbm` | OK | Genesis. 11. Now the whole earth had one language and the same words, and | The days of Tyra were two hundred five years, and Tyra died in Haran. |
| 3 Lech-Lecha | 創世記 12:1-20 | `v_z0p1XyfrA3uC` | OK | Genesis. Chapter 12 Now the Lord said to Abram Go from your country and | him. and they sent him away with his wife in all that he had. |
| 3 Lech-Lecha | 創世記 13:1-18 | `v_NVlAExqsWp1m` | OK | Genesis. 13. So Abram went up from Egypt, he and his wife and all | Mamre, which were at Hebron, and there he built an altar to the Lord. |
| 3 Lech-Lecha | 創世記 14:1-24 | `v_bYtlGTt959gM` | OK | Genesis. Chapter 14. In the days of Amrifel, King of Shinar, Ariok, King of | the men who went with me. Let Einar, Eshkol, and Mamri take their share. |
| 3 Lech-Lecha | 創世記 15:1-21 | `v_674mXxE1AVuq` | OK | Genesis. Chapter 15 After these things the word of the Lord came to Abram | Hittites, the Parazites, the Raffaeum. the Amorites, the Canaanites, the Girgashites, and the Jebusites. |
| 3 Lech-Lecha | 創世記 16:1-16 | `v_dDAuuI6jA4gI` | OK | Genesis. 16. Now Sarai, Abram's wife, had borne him no children. She had a | Hagar bore Ishmael. Abram was 86 years old when Hagar bore Ishmael to Abram. |
| 3 Lech-Lecha | 創世記 17:1-27 | `v_Yp0JFe7H0Kv1` | OK | Genesis. Chapter 17 When Abram was ninety -nine years old, the Lord appeared to | the house and those bought with money from a foreigner, were circumcised with him. |
| 4 Vayera | 創世記 18:1-33 | `v_jkq1TFTJPIWz` | OK | Genesis Chapter 18 And the Lord appeared to him by the oaks of Mamre, | way when he had finished speaking to Abraham, and Abraham returned to his place. |
| 4 Vayera | 創世記 19:1-38 | `v_B9czRsQEyRdV` | OK | Genesis, Chapter 19. The two angels came to Sodom in the evening, and Lot | his name Ben Ami. He is the father of the Ammonites to this day. |
| 4 Vayera | 創世記 20:1-18 | `v_ow54f9rRhAkw` | OK | Genesis. Chapter 20. From there Abraham journeyed toward the territory of the Negeb, and | closed all the wombs of the house of Abimelech, because of Sarah, Abraham's wife. |
| 4 Vayera | 創世記 21:1-34 | `v_fn5Yfk5wokpn` | OK | Genesis. Chapter 21 The Lord visited Sarah as he had said and the Lord | the Everlasting God. and Abraham sojourned many days in the land of the Philistines. |
| 4 Vayera | 創世記 22:1-24 | `v_merUwaMclh3B` | OK（人工確認）：22:24 結尾 7 個字沒對上，但後面有 6 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Genesis. Chapter 22 After these things, God tested Abraham and said to him, Abraham. | Abraham's brother. Moreover, his concubine, whose name was Reuma, Bortiba, Gahim, Tehash, and Maekah. |
| 5 Chayei Sarah | 創世記 23:1-20 | `v_vzWNs9xeSIPb` | OK（人工確認）：23:1 開頭 3 個字沒對上，但前面有 6 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Genesis. Chapter 23. Sarah lived one hundred twenty -seven years. These were the years | were made over to Abraham as property for a burying place by the Hittites. |
| 5 Chayei Sarah | 創世記 24:1-67 | `v_1gl9RS3xPnlU` | OK | Genesis. Chapter 24 Now Abraham was old, well advanced in years, and the Lord | his wife and he loved her. So Isaac was comforted after his mother's death. |
| 5 Chayei Sarah | 創世記 25:1-18 | `v_qLsq3emzwQP8` | 切錯：缺 25:18 結尾約 7 個字 | Genesys. Chapter 25, Abraham took another wife, whose name was Keturah. She bore him | settled from Havala to Shur, which is opposite Egypt in the direction of Assyria. |
| 6 Toldot | 創世記 25:19-34 | `v_KGNoNh1JvLa1` | 切錯：多了 25:18（從第 16 個字起） | He settled over against all his kinsmen. These are the generations of Isaac, Abraham's | ate, and drank, and rose, and went his way. Thus Esau despised his birthright. |
| 6 Toldot | 創世記 26:1-35 | `v_Q3BlTtWA6qph` | OK | Genesis. Chapter 26. Now there was a famine in the land, besides the former | daughter of Elon the Hittite, and they made life bitter for Isaac and Rebecca. |
| 6 Toldot | 創世記 27:1-46 | `v_Hc0t2VpEeMJR` | OK | Genesis. Chapter 27. When Isaac was old, and his eyes were dim so that | of the woman of the land, what good will my life be to me? |
| 6 Toldot | 創世記 28:1-9 | `v_AuQFrb6gZqHs` | OK | Genesis, Chapter 28. Then Isaac called Jacob and blessed him and directed him. You | wives he had, Mihailath, the daughter of Ishmael, Abraham's son, the sister of Nebaoth. |
| 7 Vayetzei | 創世記 28:10-22 | `v_aIoNcSj8Cspv` | OK | Jacob left Beersheba and went toward Haran, and he came to a certain place | of all that you give me, I will give a full tenth to you. |
| 7 Vayetzei | 創世記 29:1-35 | `v_HnvHqH4Y6Ppn` | OK | Genesis. Chapter 29. Then Jacob went on his journey and came to the land | will praise the Lord. Therefore she called his name Judah. Then she ceased bearing. |
| 7 Vayetzei | 創世記 30:1-43 | `v_Q8CvrJ4dzZ1A` | OK | Genesis. Chapter 30. When Rachel saw that she bore Jacob no children, she envied | servants, and had large flocks, female servants, and male servants, and camels and donkeys. |
| 7 Vayetzei | 創世記 31:1-55 | `v_qvQsPe8PgQ3N` | OK | Genesis. Chapter 31 Now Jacob heard that the sons of Laban were saying Jacob | grandchildren and his daughters and blessed them. Then they've been departed and returned home. |
| 7 Vayetzei | 創世記 32:1-2 | `v_mhD9XjjucU2p` | 切錯：多了 32:3 的前 17 個字 | Genesis. Chapter 32, Jacob went on his way and the angels of God met | messengers before him to Esau his brother in the land of Seir, the country |
| 8 Vayishlach | 創世記 32:3-32 | `v_Qa0ZyVp2DKTa` | 切錯：缺整節 32:3，從 32:4 第 3 個字開始 | Thus you shall say to my Lord Esau, Thus says your servant Jacob. I | because he touched the socket of Jacob's hip on the sinew of the thigh. |
| 8 Vayishlach | 創世記 33:1-20 | `v_F1ZmY45lcsG7` | OK（人工確認）：33:20 結尾 2 個字沒對上，但後面有 2 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Genesis. Chapter 33. And Jacob lifted up his eyes and looked, and behold Esau | pitched his tent. There he erected an altar and called it El Elohih Israel. |
| 8 Vayishlach | 創世記 34:1-31 | `v_r2kqKlsA2iyx` | OK | Genesys. Chapter 34 Now Dinah, the daughter of Leah, whom she had borne to | and my household." But they said, Should he treat our sister like a prostitute? |
| 8 Vayishlach | 創世記 35:1-29 | `v_siKhqCHb6YMX` | OK | Genesis. Chapter 35. God said to Jacob, Arise, go up to Bethel and dwell | people, old and full of days, and his sons Esau and Jacob buried him. |
| 8 Vayishlach | 創世記 36:1-43 | `v_dTBnRyDtYQhS` | OK | Genesis. Chapter 36 These are the generations of Esau, that is Edom. Esau took | father of Edom, according to their dwelling places in the land of their possession. |
| 9 Vayeshev | 創世記 37:1-36 | `v_0Sjt4Sn3cqtM` | OK | Genesis Chapter 37 Jacob lived in the land of his father's sojournings, in the | him in Egypt to Potiphar, an officer of Pharaoh, the captain of the guard. |
| 9 Vayeshev | 創世記 38:1-30 | `v_8lw8H7Pszqz3` | OK | Genesis. Chapter 38 It happened at that time that Judah went down from his | out with a scarlet thread on his hand, and his name was called Zira. |
| 9 Vayeshev | 創世記 39:1-23 | `v_IBXKCbuHMeTZ` | OK | Genesis. Now Joseph had been brought down to Egypt, and Potiphar, an officer of | the Lord was with him. And whatever he did, the Lord made it succeed. |
| 9 Vayeshev | 創世記 40:1-23 | `v_Q41smMftvR01` | OK | Genesis. Chapter 40 Some time after this, the cup -bearer of the king of | interpreted to them. Yet the chief cupbearer did not remember Joseph, but forgot him. |
| 10 Miketz | 創世記 41:1-57 | `v_Aza9XWrBw43B` | OK | Genesys. Chapter 41. After two whole years, Pharaoh dreamed that he was standing by | to Joseph to buy grain, because the famine was severe over all the earth. |
| 10 Miketz | 創世記 42:1-38 | `v_ZWPJLLJ2Ai8X` | OK（人工確認）：結尾後面多了 3 個字；人工確認：結尾「Thanks for watching!」是 whisper 的幻聽，錄音本身在 42:38 結束 → OK | Genesis. Chapter 42 When Jacob learned that there was grain for sale in Egypt, | you would bring down my gray hairs with sorrow to Sheol. Thanks for watching! |
| 10 Miketz | 創世記 43:1-34 | `v_bJNRQ7szAUjk` | OK | Genesis. Chapter 43 Now the famine was severe in the land, and when they | as much as any of theirs, and they drank and were merry with him. |
| 10 Miketz | 創世記 44:1-17 | `v_Cpb02BPNp7sn` | 切錯：多了 44:18 的前 8 個字 | Genesis. Chapter 44 Then he commanded the steward of his house. Fill them in | up in peace to your father. Then Judah went up to him and said, |
| 11 Vayigash | 創世記 44:18-34 | `v_9Ine04ls3n4g` | 切錯：缺 44:18 開頭約 9 個字 | O my lord, please let your servant speak a word in my lord's ears, | not with me? I fear to see the evil that would find my father. |
| 11 Vayigash | 創世記 45:1-28 | `v_wMu41zRaaldw` | OK | Genesis. Chapter 45. Then Joseph could not control himself before all those who stood | my son is still alive. I will go and see him before I die |
| 11 Vayigash | 創世記 46:1-34 | `v_BhIQddRAkNYE` | OK | Genesis. Chapter 46 So Israel took his journey with all that he had and | in the land of Goshen, for every shepherd is an abomination to the Egyptians. |
| 11 Vayigash | 創世記 47:1-27 | `v_tr9TgmVsd66c` | 切錯：多了 47:28 的前 23 個字 | Genesis. Chapter 47 So Joseph went in and told Pharaoh, My father and my | years. So the days of Jacob, the years of his life, were 147 years. |
| 12 Vayechi | 創世記 47:28-31 | `v_EKyfU53EGOfg` | 切錯：缺整節 47:28，從 47:29 開始 | and when the time drew near that Israel must die. He called his son | he swore to him then Israel bowed himself upon the head of his bed |
| 12 Vayechi | 創世記 48:1-22 | `v_qzsNFmVM5eLK` | OK | Genesis. 48. After this Joseph was told, Behold, your father is ill. So he | took from the hand of the Amorites, with my sword and with my bow. |
| 12 Vayechi | 創世記 49:1-33 | `v_kkht91IwzCX1` | OK | Genesis. Chapter 49 Then Jacob called his sons and said, Gather yourselves together, that | feet into the bed. and breathed his last and was gathered to his people. |
| 12 Vayechi | 創世記 50:1-26 | `v_XYzFLxyuHYhD` | OK | Genesis. Chapter 50 Then Joseph fell on his father's face and wept over him | years old. They embalmed him, and he was put in a coffin in Egypt. |
| 13 Shemot | 出埃及記 1:1-22 | `v_MEnT7ycJy8YR` | OK（人工確認）：開頭前面多了 3 個聽不出的字；人工確認：開頭是章名（被聽成「EXITUS CHAPTER I」），經文從 1:1 開始 → OK | EXITUS CHAPTER I These are the names of the sons of Israel who came | Hebrews, you shall cast into the Nile, but he shall let every daughter live. |
| 13 Shemot | 出埃及記 2:1-25 | `v_fVYanIylcBCv` | OK | Exodus Chapter 2 Now a man from the house of Levi went and took | with Isaac, and with Jacob. God saw the people of Israel, and God knew. |
| 13 Shemot | 出埃及記 3:1-22 | `v_HUJxb7RlipvX` | OK | Exodus Chapter 3. Now Moses was keeping the flock of his father -in -law | them on your sons and on your daughters. So you shall plunder the Egyptians. |
| 13 Shemot | 出埃及記 4:1-31 | `v_nQ0QxvWEfrrA` | OK | Exodus, Chapter 4 Then Moses answered, But behold, they will not believe me or | Israel, and that he had seen their affliction. They bowed their heads and worshipped. |
| 13 Shemot | 出埃及記 5:1-23 | `v_obZUwv3BFOWJ` | OK | Exodus, Chapter 5. afterward Moses and Aaron went and said to Pharaoh, Thus says | done evil to this people, and you have not delivered your people at all. |
| 13 Shemot | 出埃及記 6:1 | `v_dS9lUxthZm3g` | 切錯：開頭前面多了 3 個聽不出的字；多了 6:2 的前 8 個字 | EXITUS CHAPTER 6 But the Lord said to Moses, Now you shall see what | drive them out of his land. God spoke to Moses and said to him, |
| 14 Vaera | 出埃及記 6:2-30 | `v_AE9kdeozN450` | 切錯：缺 6:2 開頭約 8 個字 | I am the Lord. I appeared to Abraham, to Isaac, and to Jacob as | the Lord, Behold, I am of uncircumcised lips, how will Pharaoh listen to me? |
| 14 Vaera | 出埃及記 7:1-25 | `v_Q3DFBI4eHCtl` | OK | Exodus, Chapter 7 the Lord said to Moses, See, I have made you like | of the Nile. Seven full days passed after the Lord had struck the Nile. |
| 14 Vaera | 出埃及記 8:1-32 | `v_Im7jfhGvFHEa` | OK | Exodus Chapter 8 Then the Lord said to Moses Go into Pharaoh and say | Pharaoh hardened his heart this time also, and did not let the people go. |
| 14 Vaera | 出埃及記 9:1-35 | `v_sddPqmwdxeYX` | OK | Exodus 9 Then the Lord said to Moses go into Pharaoh and say to | let the people of Israel go, just as the Lord had spoken through Moses. |
| 15 Bo | 出埃及記 10:1-29 | `v_uDHxWqzeJHnU` | OK | Exodus 10 Then the Lord said to Moses, Go into Pharaoh, for I have | shall die." Moses said, as you say, I will not see your face again. |
| 15 Bo | 出埃及記 11:1-10 | `v_gB2vnsSGCGSU` | OK | Exodus Chapter 11. The Lord said to Moses, Yet one plague more I will | and he did not let the people of Israel go out of his land. |
| 15 Bo | 出埃及記 12:1-51 | `v_Ie4NpRaiN70V` | OK | Exodus Chapter 12 The Lord said to Moses and Aaron in the land of | brought the people of Israel out of the land of Egypt by their hosts. |
| 15 Bo | 出埃及記 13:1-16 | `v_06qRZROCtmAx` | OK | Exodus, Chapter 13 The Lord said to Moses, Consecrate to me all the firstborn, | your eyes, for by a strong hand the Lord brought us out of Egypt. |
| 16 Beshalach | 出埃及記 13:17-22 | `v_3nhLuR0QyOzn` | OK | When Pharaoh let the people go, God did not lead them by way of | and the pillar of fire by night did not depart from before the people. |
| 16 Beshalach | 出埃及記 14:1-31 | `v_KjQQY82fqGDo` | OK | Exodus. Chapter 14 Then the Lord said to Moses Tell the people of Israel | feared the Lord, and they believed in the Lord and in his servant Moses. |
| 16 Beshalach | 出埃及記 15:1-27 | `v_Yh5MwXgCclcD` | OK | Exodus Then Moses and the people of Israel sang this song to the Lord, | springs of water and seventy palm trees, and they encamped there by the water. |
| 16 Beshalach | 出埃及記 16:1-36 | `v_Pas40Uo1roj8` | OK（人工確認）：16:36 結尾 2 個字沒對上，但後面有 1 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Exodus Chapter 16. They set out from Elam, and all the congregation of the | border of the land of Canaan. And Omer is the tenth part of Anifa. |
| 16 Beshalach | 出埃及記 17:1-16 | `v_uXWxYqrV0dKC` | OK | Exodus 17 All the congregation of the people of Israel moved on from the | of the Lord. The Lord will have war with Amalek from generation to generation. |
| 17 Yitro | 出埃及記 18:1-27 | `v_gueQnOLSMQDp` | OK | Exodus. Chapter 18 Jethro, the priest of Midian, Moses' father -in -law, heard of | let his father -in -law depart and he went away to his own country. |
| 17 Yitro | 出埃及記 19:1-25 | `v_I0voijTBIFDX` | OK | Exodus. Chapter 19 on The third new moon after the people of Israel had | break out against them." So Moses went down to the people and told them. |
| 17 Yitro | 出埃及記 20:1-26 | `v_mqTPpduKc6Wu` | OK | Exodus. Chapter 20 and God spoke all these words saying I am the Lord | up by steps to my altar, that your nakedness be not exposed on it. |
| 18 Mishpatim | 出埃及記 21:1-36 | `v_bfZyOLXtxLkY` | OK | Exodus. Chapter 21 Now these are the rules that you shall set before them. | in, he shall repay ox for ox, and the dead beast shall be his. |
| 18 Mishpatim | 出埃及記 22:1-31 | `v_WcwiE1Yj3aZh` | OK | Exodus, Chapter 22 If a man steals an ox or a sheep, and kills | is torn by beasts in the field, you shall throw it to the dogs. |
| 18 Mishpatim | 出埃及記 23:1-33 | `v_F05fjEAUQibJ` | OK | Exodus. Chapter 23. You shall not spread a false report. You shall not join | For if you serve their gods, it will surely be a snare to you. |
| 18 Mishpatim | 出埃及記 24:1-18 | `v_mJ6LW6FjRl8L` | OK（人工確認）：24:18 結尾 5 個字沒對上，但後面有 5 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Exodus. Chapter 24 Then he said to Moses Come up to the Lord you | on the mountain. and Moses was on the mountain 40 days and 40 nights. |
| 19 Terumah | 出埃及記 25:1-40 | `v_xmN1v95CIBdu` | OK | Exodus. Chapter 25 The Lord said to Moses Speak to the people of Israel | them after the pattern for them which is being shown you on the mountain. |
| 19 Terumah | 出埃及記 26:1-37 | `v_Xxyiv9SWP3Wp` | OK（人工確認）：26:1 開頭 2 個字沒對上，但前面有 2 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Exodus. Chapter 26. Moreover, ye shall make the tabernacle with ten curtains of fine | shall be of gold, and ye shall cast five bases of bronze for them. |
| 19 Terumah | 出埃及記 27:1-19 | `v_R91X3kusgolb` | OK | Exodus. Chapter 27. You shall make the altar of Acacia Wood, five cubits long | all its pegs and all the pegs of the court shall be of bronze. |
| 20 Tetzaveh | 出埃及記 27:20-21 | `v_WGUKOpZLDOQE` | OK | You shall command the people of Israel that they bring to you pure beaten | a statute forever to be observed throughout the generations by the people of Israel. |
| 20 Tetzaveh | 出埃及記 28:1-43 | `v_pXH2XvYjbXDD` | OK | Exodus, Chapter 28 Then bring near to you Aaron your brother and his sons | This shall be a statute forever for him and for his offspring after him. |
| 20 Tetzaveh | 出埃及記 29:1-46 | `v_NBSVTxuq0nMv` | OK | Exodus. 29. Now this is what ye shall do to them to consecrate them, | of Egypt, that I might dwell among them. I am the Lord their God. |
| 20 Tetzaveh | 出埃及記 30:1-10 | `v_ktEgaAo6vFeh` | 切錯：多了 30:11 的前 5 個字 | Exodus. 30. You shall make an altar on which to burn incense. You shall | your generations. It is most holy to the Lord. The Lord said to Moses |
| 21 Ki Tisa | 出埃及記 30:11-38 | `v_Ep4c7LJ713dl` | 切錯：缺整節 30:11，從 30:12 開始 | when you take the census of the people of Israel. Then each shall give | any like it to use as perfume shall be cut off from his people. |
| 21 Ki Tisa | 出埃及記 31:1-18 | `v_x87PRKhYxzMS` | OK | Exodus. chapter 31 The Lord said to Moses See I have called by name | two tablets of the testimony, tablets of stone, written with the finger of God. |
| 21 Ki Tisa | 出埃及記 32:1-35 | `v_MAhd2knp03BE` | OK | Exodus, Chapter 32 When the people saw that Moses delayed to come down from | plague on the people, because they made the calf the one that Aaron made. |
| 21 Ki Tisa | 出埃及記 33:1-23 | `v_1jvFLXsuu89r` | OK | Exodus. Chapter 33. The Lord said to Moses, Depart, go up from here, you | hand, and you shall see my back, but my face shall not be seen. |
| 21 Ki Tisa | 出埃及記 34:1-35 | `v_CQCKc996BXlv` | OK | Exodus, Chapter 34. the Lord said to Moses cut for yourself two tablets of | the veil over his face again until he went in to speak with him. |
| 22 Vayakhel | 出埃及記 35:1-35 | `v_ceSj1a1CNjqs` | OK | Exodus. 35. Moses assembled all the congregation of the people of Israel, and said | twined linen, or by a weaver. by any sort of workman or skilled designer. |
| 22 Vayakhel | 出埃及記 36:1-38 | `v_HWWvGdi8BNq6` | OK（人工確認）：36:1 開頭 3 個字沒對上，但前面有 3 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Exodus chapter 36 Bezalel and Holyab and every craftsman in whom the Lord has | and their fillets were of gold, but their five bases were of bronze. You |
| 22 Vayakhel | 出埃及記 37:1-29 | `v_bGhmGcJwNjDg` | OK | Exodus, Chapter 37 Bezalel made the arc of acacia wood, two cubits and a | holy anointing oil also and the pure fragrant incense blended as by the perfumer. |
| 22 Vayakhel | 出埃及記 38:1-20 | `v_emRnlokak3iD` | OK | Exodus. Chapter 38 He made the altar of burnt offering of Acacia wood. Five | the pegs for the tabernacle and for the court all around were of bronze. |
| 23 Pekudei | 出埃及記 38:21-31 | `v_gZuO6F7XjUlc` | OK | These are the records of the tabernacle. the tabernacle of the testimony, as they | court all the pegs of the tabernacle, and all the pegs around the court. |
| 23 Pekudei | 出埃及記 39:1-43 | `v_r8XKP9W7zKnv` | OK | Exodus, Chapter 39 From the blue and purple and scarlet yarns, they made finely | As the Lord had commanded, so had they done it. Then Moses blessed them. |
| 23 Pekudei | 出埃及記 40:1-38 | `v_AZQGy89oI0CS` | OK | Exodus, Chapter 40. The Lord spoke to Moses, saying, On the first day of | night, in the sight of all the house of Israel. throughout all their journeys. |
| 24 Vayikra | 利未記 1:1-17 | `v_eWfQrftRMwD7` | OK | Leviticus Chapter 1 The Lord called Moses and spoke to him from the tent | is a burnt offering, a food offering with a pleasing aroma to the Lord. |
| 24 Vayikra | 利未記 2:1-16 | `v_cKt5MRXn7TYY` | OK | The viticus 2. When anyone brings a grain offering as an offering to the | oil with all of its frankincense. It is a food offering to the Lord. |
| 24 Vayikra | 利未記 3:1-17 | `v_s8Qv1OlSklQd` | OK | Leviticus Chapter 3. If his offering is a sacrifice of peace offering, if he | your generations in all your dwelling places. that you eat neither fat nor blood. |
| 24 Vayikra | 利未記 4:1-35 | `v_HYQIfNCU6E6S` | OK | Leviticus Chapter four and the Lord spoke to Moses saying Speak to the people | for him for the sin which he has committed, and he shall be forgiven. |
| 24 Vayikra | 利未記 5:1-19 | `v_RzLoG58E2AwH` | OK | Leviticus Chapter 5. If anyone sins in that he hears a public adoration to | forgiven. It is a guilt offering. He has indeed incurred guilt before the Lord. |
| 24 Vayikra | 利未記 6:1-7 | `v_5ZdBz4DonZX5` | 切錯：多了 6:8 的前 6 個字 | Leviticus Chapter 6 The Lord spoke to Moses, saying, If anyone sins and commits | that one may do and thereby become guilty." The Lord spoke to Moses, saying, |
| 25 Tzav | 利未記 6:8-30 | `v_cY7LiGrFrmuz` | 切錯：缺整節 6:8，從 6:9 開始 | Command Aaron and his son saying This is the law of the burnt offering. | to make atonement in the holy place. It shall be burned up with fire. |
| 25 Tzav | 利未記 7:1-38 | `v_pFRCzXtNeEPk` | OK | Leviticus Chapter 7 This is the law of the guilt offering. It is most | of Israel to bring their offerings to the Lord in the wilderness of Sinai. |
| 25 Tzav | 利未記 8:1-36 | `v_m33z6OhuRvzZ` | OK | Leviticus. 8. The Lord spoke to Moses, saying, Take Aaron and his sons with | Aaron and his sons did all the things that the Lord commanded by Moses. |
| 26 Shemini | 利未記 9:1-24 | `v_W1uGCqztkKje` | OK | Leviticus. Chapter 9 On the eighth day Moses called Aaron and his sons and | and when all the people saw it, they shouted and fell on their faces. |
| 26 Shemini | 利未記 10:1-20 | `v_qSZIb9EyYZ4o` | OK（人工確認）：開頭前面多了 4 個聽不出的字；人工確認：開頭是章名（被聽成「The Vedic Hiss 10」），經文從 10:1 開始 → OK | The Vedic Hiss 10 Now Nadab and Abihu, the sons of Aaron, each took | offering today, would the Lord have approved? And when Moses heard that, he approved. |
| 26 Shemini | 利未記 11:1-47 | `v_z4I8QW0Xgq6j` | OK | Leviticus 11. And the Lord spoke to Moses and Aaron, saying to them, Speak | creature that may be eaten and the living creature that may not be eaten. |
| 27 Tazria | 利未記 12:1-8 | `v_aaTb11uqktSU` | OK | Leviticus 12. The Lord spoke to Moses, saying, Speak to the people of Israel, | offering. and the priest shall make atonement for her, and she shall be clean. |
| 27 Tazria | 利未記 13:1-59 | `v_Muc7W6OSyffT` | OK（人工確認）：開頭前面多了 3 個聽不出的字；人工確認：開頭是章名（被聽成「Davidicus Chapter 13」），經文從 13:1 開始 → OK | Davidicus Chapter 13 The Lord spoke to Moses and Aaron saying When the person | in any article made of skin to determine whether it is clean or unclean. |
| 28 Metzora | 利未記 14:1-57 | `v_AL5jR5DbjnRu` | OK（人工確認）：14:57 結尾 2 個字沒對上，但後面有 2 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Leviticus Chapter 14 The Lord spoke to Moses saying this shall be the law | is unclean and when it is clean. This is the law for lepros disease. |
| 28 Metzora | 利未記 15:1-33 | `v_JcnVaiUJY6DM` | OK | Leviticus Chapter 15 The Lord spoke to Moses and Aaron saying Speak to the | a discharge, and for the man who lies with a woman who is unclean. |
| 29 Acharei Mot | 利未記 16:1-34 | `v_jnUKHqw1ARpB` | OK | Leviticus. 16. The Lord spoke to Moses after the death of the two sons | year because of all their sins. And Aaron did as the Lord commanded Moses. |
| 29 Acharei Mot | 利未記 17:1-16 | `v_xEBNYDCrEfUD` | OK | Leviticus. 17 And the Lord spoke to Moses, saying, Speak to Aaron and his | he does not wash them or bathe his flesh, he shall bear his iniquity. |
| 29 Acharei Mot | 利未記 18:1-30 | `v_iPdKWWGA4SO2` | OK | Leviticus 18 And the Lord spoke to Moses, saying, Speak to the people of | and never to make yourselves unclean by them. I am the Lord your God. |
| 30 Kedoshim | 利未記 19:1-37 | `v_8bLpht2nNC5u` | OK | Leviticus 19. And the Lord spoke to Moses, saying, Speak to all the congregation | all my statutes and all my rules, and do them. I am the Lord. |
| 30 Kedoshim | 利未記 20:1-27 | `v_0d6HstWkSioD` | OK | Leviticus Chapter 20, The Lord spoke to Moses saying, Say to the people of | to death. They shall be stoned with stones, their blood shall be upon them. |
| 31 Emor | 利未記 21:1-24 | `v_8Zekjz4TWbJr` | OK | Leviticus Chapter 21. And the Lord said to Moses, Speak to the priests, the | spoke to Aaron and to his sons and to all the people of Israel. |
| 31 Emor | 利未記 22:1-33 | `v_AaZcnmAJ7jxS` | OK | Leviticus Chapter 22 And the Lord spoke to Moses, saying, Speak to Aaron and | out of the land of Egypt to be your God. I am the Lord. |
| 31 Emor | 利未記 23:1-44 | `v_s31yEM4ekLJK` | OK | Leviticus Chapter 23 The Lord spoke to Moses, saying, Speak to the people of | Thus Moses declared to the people of Israel the appointed feasts of the Lord. |
| 31 Emor | 利未記 24:1-23 | `v_MX6ZNnpXaOTM` | OK | Leviticus Chapter 24 The Lord spoke to Moses saying, Command the people of Israel | him with stones. Thus the people of Israel did as the Lord commanded Moses. |
| 32 Behar | 利未記 25:1-55 | `v_978qhlNn737x` | OK | Leviticus Chapter 25 The Lord spoke to Moses on Mount Sinai saying, Speak to | I brought out of the land of Egypt. I am the Lord your God. |
| 32 Behar | 利未記 26:1-2 | `v_Ix4BdddfX5cY` | OK | Leviticus Chapter 26. You shall not make idols for yourselves, or erect an image | God. You shall keep my Sabbaths and reverence my sanctuary. I am the Lord. |
| 33 Bechukotai | 利未記 26:3-46 | `v_4YfSTde6TC4l` | OK | If you walk in my statutes and observe my commandments and do them, then | Lord made between himself and the people of Israel through Moses on Mount Sinai. |
| 33 Bechukotai | 利未記 27:1-34 | `v_rs3h6JpL2azA` | OK | Leviticus. Chapter 27 The Lord spoke to Moses saying Speak to the people of | commandments that the Lord commanded Moses for the people of Israel on Mount Sinai. |
| 34 Bamidbar | 民數記 1:1-54 | `v_YsjZsuhi1lOl` | OK | numbers Chapter one The Lord spoke to Moses in the wilderness of Sinai in | the people of Israel. They did according to all that the Lord commanded Moses. |
| 34 Bamidbar | 民數記 2:1-34 | `v_mSM6bmfr1il1` | OK（人工確認）：2:34 結尾 2 個字沒對上，但後面有 2 個聽寫字（多半是人名/數字聽錯）；人工確認：首/尾經文正確，只是人名或數字被聽寫成別的字（例如「one hundred fifty」對「150」）→ OK | Numbers. Chapter 2 The Lord spoke to Moses and Aaron saying, The people of | so they set out. each one in his clan according to his father's house. |
| 34 Bamidbar | 民數記 3:1-51 | `v_0JcLAQTDrfu4` | OK | Numbers. Chapter 3. These are the generations of Aaron and Moses at the time | his sons, according to the word of the Lord. as the Lord commanded Moses. |
| 34 Bamidbar | 民數記 4:1-20 | `v_SHF12kq5mNzH` | 切錯：多了 4:21 的前 6 個字 | Numbers Chapter 4. The Lord spoke to Moses and Aaron, saying, Take a census | things, even for a moment, lest they die." The Lord spoke to Moses, saying, |
| 35 Naso | 民數記 4:21-49 | `v_EF7ZwRH7CIoB` | 切錯：缺整節 4:21，從 4:22 開始 | Take a census of the sons of Gershon also. by their father's houses, and | serving or carrying. Thus they were listed by him as the Lord commanded Moses. |
| 35 Naso | 民數記 5:1-31 | `v_skuzQzHVEAAi` | OK | Numbers chapter 5 The Lord spoke to Moses, saying, Command the people of Israel | The man shall be free from iniquity, but the woman shall bear her iniquity. |
| 35 Naso | 民數記 6:1-27 | `v_I1zaTLTp8auI` | OK | Numbers, Chapter 6 And the Lord spoke to Moses, saying, Speak to the people | they put my name upon the people of Israel, and I will bless them. |
| 35 Naso | 民數記 7:1-89 | `v_yWkdbpFdrcJ4` | OK | Numbers 7. On the day when Moses had finished setting up the tabernacle, and | arc of the testimony, from between the two cherubim, and it spoke to him. |
| 36 Behaalotecha | 民數記 8:1-26 | `v_uadDPp4goPAe` | OK | numbers. Chapter 8 Now the Lord spoke to Moses, saying, Speak to Aaron, and | do no service. Thus shall you do to the Levites in assigning their duties. |
| 36 Behaalotecha | 民數記 9:1-23 | `v_FdZSdBIdnHMY` | OK | Numbers. Chapter 9 And the Lord spoke to Moses in the wilderness of Sinai | kept the charge of the Lord at the command of the Lord by Moses. |
| 36 Behaalotecha | 民數記 10:1-36 | `v_tDjk6TIwysAm` | OK | Numbers chapter 10 The Lord spoke to Moses, saying, Make two silver trumpets, of | it rested, he said, return, O Lord, to the ten thousand thousands of Israel. |
| 36 Behaalotecha | 民數記 11:1-35 | `v_ZUa3uy7u4pnk` | OK | Numbers. 11. And the people complained in the hearing of the Lord about their | craving. From Kibroth -Hateva, the people journeyed to Hazoroth, and they remained at Hazoroth. |
| 36 Behaalotecha | 民數記 12:1-16 | `v_RzDeo2x9Wdaq` | OK | Numbers. Chapter 12 Miriam and Aaron spoke against Moses because of the Kushite woman | that, the people set out from Hazaroth and camped in the wilderness of Paren. |
| 37 Shelach | 民數記 13:1-33 | `v_g3v5PXRG8Yew` | OK | Numbers, Chapter 13 The Lord spoke to Moses saying, Send men to spy out | Nephilim, and we seem to ourselves like grasshoppers. And so we seemed to them. |
| 37 Shelach | 民數記 14:1-45 | `v_cCCN3jf59vYz` | OK | numbers Chapter 14. Then all the congregation raised a loud cry, and the people | that hill country came down and defeated them and pursued them even to Horma. |
| 37 Shelach | 民數記 15:1-41 | `v_w9cTodfiqAoc` | OK | numbers. Chapter 15 the Lord spoke to Moses saying Speak to the people of | the land of Egypt to be your God. I am the Lord your God. |
| 38 Korach | 民數記 16:1-50 | `v_r2Q0G1iWW8O5` | OK | numbers 16. Now Korah, the son of Izar, son of Kohath, son of Levi, | Moses at the entrance of the Tent of Meeting, when the plague was stopped. |
| 38 Korach | 民數記 17:1-13 | `v_lKEGyw8hk0GS` | OK | numbers Chapter 17 The Lord spoke to Moses saying Speak to the people of | near to the tabernacle of the Lord, shall die. Are we all to perish? |
| 38 Korach | 民數記 18:1-32 | `v_sNLAXKCqOqfL` | OK | Numbers 18. So the Lord said to Aaron, You and your sons and your | shall not profane the holy things of the people of Israel, lest you die. |
| 39 Chukat | 民數記 19:1-22 | `v_tAwucR1ma7ts` | OK | Numbers chapter 19 Now the Lord spoke to Moses and to Aaron, saying, This | touches shall be unclean, and anyone who touches it shall be unclean until evening. |
| 39 Chukat | 民數記 20:1-29 | `v_oyAOVlTYBnhB` | OK | Numbers Chapter 20 And the people of Israel, the whole congregation came into the | that Aaron had perished, all the house of Israel wept for Aaron thirty days. |
| 39 Chukat | 民數記 21:1-35 | `v_5UMYKnqfxQcq` | OK | Numbers Chapter 21 When the Canaanite, the king of Arad, who lived in the | all his people, until he had no survivor left, and they possessed his land. |
| 39 Chukat | 民數記 22:1 | `v_vvFxQVEvyGwi` | OK | Numbers. 22. Then the people of Israel set out, encamped in the plains of | Israel set out, encamped in the plains of Moab beyond the Jordan at Jericho. |
| 40 Balak | 民數記 22:2-41 | `v_7unHjqNZsw2T` | OK | and Balak, the son of Zippor, saw all that Israel had done to the | up to Baymuth Bail, and from there he saw a fraction of the people. |
| 40 Balak | 民數記 23:1-30 | `v_Si3CCdviSeKX` | OK | Numbers. CHAPTER 23 And Balaam said to Balaak, Build for me here seven altars, | as Balak had said, and offered a bowl and a ram on each altar. |
| 40 Balak | 民數記 24:1-25 | `v_QNneUuyulW8Q` | OK | Numbers. Chapter 24. When Balaam saw that it pleased the Lord to bless Israel, | Balaam rose and went back to his place, and Balak also went his way. |
| 40 Balak | 民數記 25:1-9 | `v_zjrxAHR7Bv6A` | 切錯：多了 25:10 的前 6 個字 | Numbers. Chapter 25. While Israel lived in Shittim, the people began to whore with | died by the plague were twenty -four thousand. And the Lord said to Moses, |
| 41 Pinchas | 民數記 25:10-18 | `v_sww7fUUN7fbf` | 切錯：缺整節 25:10，從 25:11 開始 | Phineas, the son of Eliezer, son of Aaron, the priest. has turned back my | sister, who was killed on the day of the plague on account of Peor. |
| 41 Pinchas | 民數記 26:1-65 | `v_BQzGnKVDe9oc` | OK | Numbers Chapter 26. After the plague, the Lord said to Moses and to Eleazar, | was left, except Caleb the son of Jafanna and Joshua the son of Nun. |
| 41 Pinchas | 民數記 27:1-23 | `v_aC9UOrIdJFAY` | OK | Numbers Chapter 27 Then drew near the daughters of Solophahad, the son of Heifer, | laid his hands on him and commissioned him as the Lord directed through Moses. |
| 41 Pinchas | 民數記 28:1-31 | `v_4lH9ZrvdYrte` | OK | numbers. Chapter 28 the Lord spoke to Moses saying Command the people of Israel | you shall offer them and their drink offering. See that they are without blemish. |
| 41 Pinchas | 民數記 29:1-40 | `v_UVhsPUAGZpQk` | OK | numbers Chapter 29. On the first day of the seventh month you shall have | Moses told the people of Israel everything, just as the Lord had commanded Moses. |
| 42 Matot | 民數記 30:1-16 | `v_vs2CdvrRb195` | OK | Numbers. 30. Moses spoke to the heads of the tribes of the people of | father and his daughter. while she is in her youth within her father's house. |
| 42 Matot | 民數記 31:1-54 | `v_94tCwkgLGLZQ` | OK | Numbers Chapter 31, the Lord spoke to Moses saying, Avenge the people of Israel | tent of meeting. as a memorial for the people of Israel before the Lord. |
| 42 Matot | 民數記 32:1-42 | `v_GTYKcKcBEVH1` | OK | Numbers Chapter 32. Now the people of Reuben and the people of Gad had | and captured Kenneth in its villages, and called it Nobah after his own name. |
| 43 Masei | 民數記 33:1-56 | `v_rfdH4jODQjWZ` | OK | Numbers Chapter 33. These are the stages of the people of Israel, when they | dwell, and I will do to you as I thought to do to them. |
| 43 Masei | 民數記 34:1-29 | `v_t6hTAhUSm3fQ` | OK | Numbers Chapter 34 the Lord spoke to Moses saying Command the people of Israel | to divide the inheritance for the people of Israel in the land of Canaan. |
| 43 Masei | 民數記 35:1-34 | `v_oSVwDPieBoET` | OK | Numbers. 35. The Lord spoke to Moses in the plains of Moab by the | dwell, for I the Lord dwell in the midst of the people of Israel. |
| 43 Masei | 民數記 36:1-13 | `v_G342lyAsvmph` | OK | Numbers 36. The heads of the father's houses, of the clan of the people | the people of Israel in the plains of Moab by the Jordan at Jericho. |
| 44 Devarim | 申命記 1:1-46 | `v_N6WXJN3dutst` | OK | Deuteronomy. Chapter 1 These are the words that Moses spoke to all Israel beyond | you. So you remained at Kaddish many days, the days that you remained there. |
| 44 Devarim | 申命記 2:1-37 | `v_XwjZKFvTC5JQ` | OK | Deuteronomy 2 Then we turned and journeyed into the wilderness in the direction of | the cities of the hill country, whatever the Lord our God had forbidden us. |
| 44 Devarim | 申命記 3:1-22 | `v_tUoREas8PKrl` | OK | Deuteronomy Chapter 3 Then we turned and went up by the way to Beshin, | not fear them. for it is the Lord your God who fights for you. |
| 45 Vaetchanan | 申命記 3:23-29 | `v_oX5RkRYm7gft` | OK | and I pleaded with the Lord at that time, saying, O Lord God, you | land that he shall see So, we remained in the valley opposite Beth Peor. |
| 45 Vaetchanan | 申命記 4:1-49 | `v_Zd8MyZUOOeOa` | OK | Deuteronomy Chapter 4 And now, O Israel, listen to the statutes and the rules | Jordan as far as the sea of the Araba under the slopes of Pisgah. |
| 45 Vaetchanan | 申命記 5:1-33 | `v_JQ47nxfNkwDV` | OK | Deuteronomy, Chapter 5 And Moses summoned all Israel and said to them, Hear, O | you, and that you may live long in the land that you shall possess. |
| 45 Vaetchanan | 申命記 6:1-25 | `v_kn4Ofzwu5Cps` | OK | Deuteronomy Chapter 6 Now this is the commandment, the statutes and the rules, that | do all this commandment before the Lord our God as He has commanded us. |
| 45 Vaetchanan | 申命記 7:1-11 | `v_I6axFtNXL57p` | OK | Deuteronomy Chapter 7 When the Lord your God brings you into the land that | do the commandment in the statutes and the rules that I command you today. |
| 46 Eikev | 申命記 7:12-26 | `v_VkoSE2fCFhJH` | OK | And because you listen to these rules and keep and do them, the Lord | it. You shall utterly detest and abhor it, for it is devoted to destruction." |
| 46 Eikev | 申命記 8:1-20 | `v_uYptJNvOryW2` | OK | Deuteronomy. Chapter 8. The whole commandment that I command you today you shall be | you perish, because you would not obey the voice of the Lord your God. |
| 46 Eikev | 申命記 9:1-29 | `v_8W1zB6cMjMtJ` | OK | Deuteronomy, Chapter 9 Here, O Israel, you are to cross over the Jordan today | heritage, whom you brought out by your great power and by your outstretched arm. |
| 46 Eikev | 申命記 10:1-22 | `v_Ff8XWujv4en4` | OK | Deuteronomy. Chapter 10 At that time the Lord said to me, Cut for yourself | the Lord your God has made you as numerous as the stars of heaven. |
| 46 Eikev | 申命記 11:1-25 | `v_ndOZsR6fqvpf` | OK | Deuteronomy Chapter 11 You shall therefore love the Lord your God and keep His | of you on all the land that you shall tread, as he promised you. |
| 47 Re'eh | 申命記 11:26-32 | `v_OnvYrCYzRQYL` | OK | See, I am sitting before you today, a blessing and a curse. The blessing, | do all the statues and the rules that I am sitting before you today. |
| 47 Re'eh | 申命記 12:1-32 | `v_f93QhNJpDsKd` | OK | Deuteronomy chapter 12 These are the statues and rules that you shall be careful | be careful to do. You shall not add to it or take from it." |
| 47 Re'eh | 申命記 13:1-17 | `—` | 沒有錄音 |  |  |
| 47 Re'eh | 申命記 14:1-29 | `v_YPJoLv3SmiBN` | OK | Deuteronomy Chapter 14 You are the sons of the Lord your God. You shall | may bless you. you and all the work of your hands that you do. |
| 47 Re'eh | 申命記 15:1-23 | `v_Qs7Uv7JeRobg` | OK | Deuteronomy Chapter 15 At the end of every seven years you shall grant a | not eat its blood, you shall pour it out on the ground like water. |
| 47 Re'eh | 申命記 16:1-17 | `v_oDzRGgosHJmd` | OK | Deuteronomy Chapter 16. Observe the month of Abib and keep the Passover to the | according to the blessing of the Lord your God that he has given you. |
| 48 Shoftim | 申命記 16:18-22 | `v_oj1JOmpCs9is` | OK | You shall appoint judges and officers in all your towns that the Lord your | and You shall not set up a pillar which the Lord your God hates |
| 48 Shoftim | 申命記 17:1-20 | `v_4CJkh5EotKk4` | OK | Deuteronomy 17. You shall not sacrifice to the Lord your God an ox or | that he may continue long in his kingdom, he and his children in Israel. |
| 48 Shoftim | 申命記 18:1-22 | `v_VrHsT2NRenOE` | OK | Deuteronomy Chapter 18. The Levitical priests, all the tribe of Levi, shall have no | spoken. The Prophet has spoken it presumptuously. You need not be afraid of him. |
| 48 Shoftim | 申命記 19:1-21 | `v_A7xAK1bq40Dc` | OK | Deuteronomy, Chapter 19 When the Lord your God cuts off the nations whose land | for life, eye for eye, tooth for tooth, hand for hand, foot for foot. |
| 48 Shoftim | 申命記 20:1-20 | `v_SCT5UmUvh1HO` | OK | Deuteronomy. Chapter 20 When you go out to war against your enemies and see | build siege works against the city that makes war with you until it falls. |
| 48 Shoftim | 申命記 21:1-9 | `v_LVApa9NCakG8` | OK | Deuteronomy Chapter 21 If in the land that the Lord your God is giving | your midst when you do what is right in the sight of the Lord. |
| 49 Ki Teitzei | 申命記 21:10-23 | `v_dYhpNNmrrVkt` | OK | When you go out to war against your enemies and the Lord your God | defile your land that the Lord your God is giving you for an inheritance. |
| 49 Ki Teitzei | 申命記 22:1-30 | `v_fruVJJ6HTL3H` | OK | Deuteronomy. Chapter 22 You shall not see your brother's ox or his sheep going | not take his father's wife so that he does not uncover his father's nakedness. |
| 49 Ki Teitzei | 申命記 23:1-25 | `v_HRn2PK27vUIW` | OK | Deuteronomy Chapter 23 No one whose testicles are crushed or whose male organ is | your hand, but ye shall not put a sickle in your neighbor's standing grain. |
| 49 Ki Teitzei | 申命記 24:1-22 | `v_gIh2fHVhAFVe` | OK | Deuteronomy Chapter 24 When a man takes a wife and marries her, if then | a slave in the land of Egypt, therefore I command you to do this. |
| 49 Ki Teitzei | 申命記 25:1-19 | `v_Rtn3KXyJhTxf` | OK | Deuteronomy Chapter 25 If there is a dispute between men and they come into | shall blot out the memory of Amalek from under heaven you shall not forget. |
| 50 Ki Tavo | 申命記 26:1-19 | `v_pZonSXs2u3it` | OK | Deuteronomy Chapter 26 When you come into the land that the Lord your God | you shall be a people holy to the Lord your God, as he promised. |
| 50 Ki Tavo | 申命記 27:1-26 | `v_0NuvpEDgK6BV` | OK | Deuteronomy Chapter 27 Now Moses and the elders of Israel commanded the people saying | words of this law by doing them. and all the people shall say, Amen. |
| 50 Ki Tavo | 申命記 28:1-68 | `v_t7pM6Q3LDQ7w` | OK | Deuteronomy. Chapter 28 And if you faithfully obey the voice of the Lord your | to your enemies as male and female slaves, but there will be no buyer. |
| 50 Ki Tavo | 申命記 29:1-9 | `v_vS3GCCyweZb3` | OK | Deuteronomy. Chapter 29 These are the words of the covenant that the Lord commanded | this covenant and do them, that you may prosper in all that you do." |
| 51 Nitzavim | 申命記 29:10-29 | `v_PXREWztI8CRD` | OK | You are standing today, all of you, before the Lord your God. the heads | to our children forever, that we may do all the words of this law. |
| 51 Nitzavim | 申命記 30:1-20 | `v_mG2b1lhw7Lez` | OK | Deuteronomy 30. And when all these things come upon you, the blessing and the | swore to your fathers, to Abraham, to Isaac, and to Jacob, to give them. |
| 52 Vayelech | 申命記 31:1-30 | `v_3vu3mcb0CRCJ` | OK | Deuteronomy. Chapter 31 So Moses continued to speak these words to all Israel and | song until they were finished, and the ears of all the assembly of Israel. |
| 53 Haazinu | 申命記 32:1-52 | `v_w8FGxsJKQ2h1` | OK | Deuteronomy. Chapter 32 Give ear, O heavens, and I will speak, and let the | go there into the land that I am giving to the people of Israel. |
| 54 V'Zot HaBerachah | 申命記 33:1-29 | `v_1gJPBORriT7c` | OK | Deuteronomy Chapter 33. This is the blessing with which Moses, the man of God, | Your enemies shall come fawning to you, and you shall tread upon their backs. |
| 54 V'Zot HaBerachah | 申命記 34:1-12 | `v_F8nutlxYDG17` | OK | Deuteronomy Chapter 34. Then Moses went up from the plains of Moab to Mount | the great deeds of terror that Moses did in the sight of all Israel. |

### 第一階段怎麼重跑

工作資料夾放在 repo 外（音檔不進 git）。需要 ffmpeg、`pip install faster-whisper`，以及能連 huggingface.co / us.aws.cdn.hf.co（下載模型）、verserain-party.verserain.workers.dev、www.verserain.com（ESV 經文，有速率限制，腳本會放慢）、drive.usercontent.google.com。

```
W=<工作資料夾>; cd scripts/torah-recut
node inventory.mjs $W                          # 列出 54 個段落的每一段和錄音 → inventory.json
node fetch.mjs $W                              # 下載每段正在播的錄音 → sec/
python3 -I transcribe_edges.py $W small.en     # 每段頭尾 40 秒聽寫 → edges/
python3 -I analyze.py $W                       # 和 ESV 比對 → results.json
python3 -I recut.py $W small.en                # 切錯的段：從 Drive 原始 WAV 找切點、切 MP3、驗證 → new/, recut.json
python3 -I make_report.py $W > report.md
```
