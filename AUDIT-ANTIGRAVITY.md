# Audit Entry Kompetisi make.fun — ROAR LEAGUE

Tanggal audit: 2026-12-07
Direktori: `/home/hatch/workspace/soccer-game-bounty/entry`
Acuan checklist: `~/workspace/research_notes/winners/POLA-PEMENANG.md`

---

## Ringkasan Hasil (6 Poin Checklist)

| # | Kriteria Audit | Status | Ringkasan Temuan |
|---|----------------|--------|------------------|
| 1 | Jumlah file & baris `game/` | **LOLOS** | 72 file, 6.767 baris (242.194 byte), modular satu file per fitur |
| 2 | Photo mode `?shot=` & 4 screenshot render nyata | **GAGAL** | `?shot=` ada & 4 JPG render nyata, namun `3-cup.jpg` punya bug bracket, `4-trophy.jpg` tanpa stats match, `1-cover.jpg`/`2-kickoff.jpg` ada teks terpotong & tumpang tindih |
| 3 | Satu mekanik bernama terimplementasi | **LOLOS** | **THE ROAR METER** terimplementasi di sim (`roar.js`, `match.js`, `actions.js`) dan terlihat di HUD (`hud.js`), dengan catatan minor audio/toast |
| 4 | Angka konten di judul sesuai isi kode | **LOLOS** | 16 clubs, 8 stadiums, 5 weathers, 3 modes, 60 feats sesuai kode; 5 feat perlu perbaikan wiring `ctx` agar bisa terbuka |
| 5 | README ber-badge | **LOLOS** | 3 badge make.fun (bounty, rank, reward) terpasang; ada typo kontrol (`L to sprint`) |
| 6 | Game bisa dimainkan sampai match selesai | **GAGAL** | Loop 00:00–90:00 selesai di Node tanpa crash, namun ada bug kontrol serius (input `J`/`Space`/`K` mengontrol pemain lawan) & fitur kontrol yang dijanjikan belum aktif |

---

## Detail Temuan & Perbaikan Konkret per Poin

### 1. Jumlah file & baris `game/` — **LOLOS**

**Temuan:**
- `game/` berisi **72 file** (semua file sumber: `.html`, `.css`, `.js`; 0 file vendored, 0 aset eksternal; total 79 file + direktori, jauh di bawah batas `game_max_files = 993`).
- Total baris kode di `game/`: **6.767 baris** (242.194 byte), melampaui target minimum kompetitif `±50–80 file, ±4.000–6.000 baris` di `POLA-PEMENANG.md` serta melampaui skala *CHIMNEYPOT* (56 file, 4.227 baris).
- Struktur modular deskriptif satu file per fitur sudah rapi: `clubs/` (16 + index), `stadiums/` (8 + index), `weather/` (5 + index), `render/` (7 modul), `audio/` (7 modul), `ui/` (4 modul), ditambah modul sim terpisah (`roar.js`, `cards.js`, `feats.js`, `economy.js`, `progress.js`, `cup.js`, `season.js`, `modes.js`, `shots.js`, `autopilot.js`).
- `node main.ts` berhasil membuat `dossier.json` (630 KB) tanpa error.

**Catatan & Perbaikan Konkret (Opsional):**
- Dalam `dossier.json` (`text_max_bytes = 163.840`), isi teks terpotong pada 163.475 byte sehingga **16 file (82.187 byte)** terakhir tidak masuk teks dossier (walau path dan jumlah file tetap tercantum di header `## Game`). Prioritaskan file inti tetap di awal urutan import seperti sekarang, atau pangkas komentar berulang jika ingin lebih banyak modul data masuk ke teks dossier.

---

### 2. Photo mode `?shot=` ada dan 4 screenshot adalah render nyata — **GAGAL**

**Temuan:**
- **Yang sudah sesuai:**
  - `game/src/main.js` (baris 49, 357–363) dan `game/src/shots.js` mengimplementasikan photo mode deterministik `?shot=cover|kickoff|cup|trophy&seed=7` yang membekukan frame setelah staging.
  - `screenshots/` berisi 4 file JPEG valid (`1280x800`, masing-masing di bawah cap 256 KiB): `1-cover.jpg` (121 KB), `2-kickoff.jpg` (116 KB), `3-cup.jpg` (63 KB), `4-trophy.jpg` (51 KB), dan keempatnya memang hasil render nyata canvas game.
- **Masalah nyata yang ditemukan dari inspeksi langsung 4 file JPG:**
  1. **Bug logika bracket pada `3-cup.jpg` (`game/src/shots.js` baris 171–241):**
     - Di kolom `ROUND OF 16`, `EMB` mengalahkan `IRN` `2 - 0`. Namun di kolom `QUARTER-FINAL` tie pertama kembali tertulis `EMB 2 - IRN 0` (melawan tim yang baru saja dikalahkan di R16).
     - Tiga tie Quarter-Final lainnya (`MPT vs FXG`, `NGT vs VLQ`, `HBL vs TDP`) juga mengulang pasangan R16 (termasuk tim yang sudah kalah di R16 seperti `FXG`, `NGT`, `TDP`) alih-alih menampilkan para pemenang R16 (`MPT`, `VLQ`, `HBL`, `STP`, `CPF`, `JUN`, `WLB`).
     - Penyebabnya `stageCup()` tidak menggunakan `makeCup`/`simCupRound`/`advanceCup` dari `cup.js`, melainkan menyusun array `ties` manual dari `others.slice(0, 7)` (dan mengisi QF tie 1–3 dengan objek club, bukan id).
  2. **Statistik match hilang di `4-trophy.jpg` (`game/src/ui/results.js` baris 56–87):**
     - `docs/CONTRACT.md` (baris 220) dan `main.ts` (baris 36) menyatakan `4-trophy.jpg` menampilkan `"trophy celebration with match statistics"`, dan `stageTrophy()` (`shots.js` baris 270–288) sudah mengisi `state.stats` (`shots 12-7`, `poss 58%-42%`, `saves 3-4`) dan `state.result.scorers`.
     - Namun `drawTrophyScreen()` hanya merender `Final: 3 - 1 • Purse $1,000` tanpa statistik match maupun scorers/MOTM, `Purse` masih `$1,000` (belum bertambah hadiah/tiket), dan konfeti (`results.js` baris 62–67) membentuk pola garis diagonal yang terlalu seragam.
  3. **Teks terpotong & tumpang tindih di `1-cover.jpg` dan `2-kickoff.jpg`:**
     - Kotak komentar kiri-bawah (`game/src/render/hud.js` baris 240, `slice(0, 42)`) terpotong di tepi kanan kotak pada `1-cover.jpg` (`"67' The Roar Meter is nearly full — the crowd"`) dan `2-kickoff.jpg` (`"0' Welcome to Ember Park — Ember Rovers vs No"`).
     - Teks pojok kiri-atas (`CLEAR / Ember Park`) dan kanan-atas (`PURSE $1,000 / TICKETS 0`) di `hud.js` bertabrakan dengan dot penonton dari `game/src/render/crowd.js`.
     - Banner `ROAR!` dan `GOAL!` di tribun atas (`crowd.js` baris 115–134) ikut tampil statis bahkan pada `2-kickoff.jpg` saat skor `0-0` dan meter `0` (bisa membingungkan judge di screenshot kickoff).
     - Ukuran screenshot `1280x800` berbeda sedikit dari `1280x720` yang tertulis di `docs/CONTRACT.md` baris 216 (tetap valid di `main.ts` dan < 256 KiB).

**Perbaikan Konkret:**
1. Tulis ulang `stageCup()` di `game/src/shots.js` agar memanggil `makeCup(CLUBS, 'ember')`, `simCupRound(state.cup, state.rng)`, dan `advanceCup(...)` untuk menyelesaikan seluruh tie R16 secara konsisten, lalu set tie Quarter-Final milik `ember` menang `2-0` melawan lawan QF yang sebenarnya (hasil undian pemenang R16).
2. Perbarui `drawTrophyScreen()` di `game/src/ui/results.js` untuk menampilkan ringkasan statistik match (`Shots`, `Possession`, `Saves`, `MOTM`/pencetak gol dari `state.stats` & `state.result`), perbaiki sebaran konfeti agar acak merata (deterministik lewat hash), dan di `stageTrophy()` (`shots.js`) tambahkan hadiah/pendapatan tiket pada `state.purse`.
3. Di `game/src/render/hud.js` (`drawEventFeed`), pangkas teks berdasarkan lebar piksel (`ctx.measureText` ≤ `w - 16` + `'…'`) alih-alih `slice(0, 42)` agar komentar tidak pernah terpotong tepi kotak. Tambahkan panel gelap tipis di belakang `drawTopLeft` & `drawTopRight` (atau sisakan area kosong di `crowd.js`), dan pertimbangkan menyembunyikan/mengganti teks banner `GOAL!` di `crowd.js` menjadi slogan klub/stadion saat belum ada gol.
4. Setelah revisi, render ulang ke-4 JPG via headless Chrome (`?shot=cover|kickoff|cup|trophy&seed=7`) dan cek ulang hasilnya.

---

### 3. Satu mekanik bernama terimplementasi — **LOLOS**

**Temuan:**
- Mekanik bernama **THE ROAR METER** terdefinisi jelas dalam satu kalimat: gol dari luar kotak penalti mengisi Roar Meter (`+34`, gol biasa `+12`), dan saat meter penuh (`100`), **ROAR TIME** aktif selama 5 menit permainan dan gol berikutnya bernilai **ganda (`2` gol)**.
- Terimplementasi nyata pada simulasi di:
  - `game/src/actions.js` (baris 84: mencatat `state.ball._shotFrom`),
  - `game/src/match.js` (baris 57–65, 84–89, 93–97: cek `!inBox(...)`, tambah meter, gandakan skor `points = doubleGoal ? 2 : 1`),
  - `game/src/roar.js` (`addRoar`, `updateRoar`, `isRoarTime`, `roarFraction`),
  - `game/src/render/hud.js` (baris 110–144: bar `ROAR` di scoreboard dan banner `ROAR TIME x2`),
  - `game/src/render/crowd.js` (baris 45–47: penonton melonjak saat meter tinggi / aktif),
  - `game/src/feats.js` (baris 128–144: 8 feat khusus Roar).

**Perbaikan Konkret (Peningkatan):**
- `sfx('roar')` tersedia di `game/src/audio/index.js` baris 84, tetapi belum pernah dipanggil di mana pun. Panggil `sfx('roar')` (lewat callback atau event) saat meter mencapai 100 di `game/src/roar.js`/`match.js`, serta picu `state.toast` untuk `"ROAR TIME! NEXT GOAL x2!"`.

---

### 4. Angka konten di judul sesuai isi kode — **LOLOS**

**Temuan:**
- Judul di `docs/CONTRACT.md` & `main.ts`:
  `ROAR LEAGUE: long-range goals fill the Roar Meter — 16 clubs, 8 stadiums, 5 weathers, 3 modes, 60 feats`
- Hasil verifikasi eksekusi Node langsung atas modul data:
  - **16 clubs**: `CLUBS.length === 16`, 16 file terpisah di `game/src/clubs/*.js` dengan nama, warna, rating (`68..86`), dan gaya main orisinal.
  - **8 stadiums**: `STADIUMS.length === 8`, 8 file terpisah di `game/src/stadiums/*.js` (`capacity`, `surface`, `ticketPrice`, `colors`).
  - **5 weathers**: `WEATHERS.length === 5`, 5 file terpisah di `game/src/weather/*.js` (`clear`, `rain`, `wind`, `heat`, `fog`) yang memengaruhi fisika sim & overlay visual.
  - **3 modes**: Quick Match, Cup (16-tim knockout di `cup.js`), Season (16-tim liga 15 ronde di `season.js`), semua dapat dijalankan dari menu & `modes.js`.
  - **60 feats**: `FEATS.length === 60` (60 id unik di `game/src/feats.js`).
- **Celah yang ditemukan:**
  - **5 dari 60 feat tidak pernah bisa terbuka** karena `finishMatch()` di `game/src/match.js` (baris 198–203) tidak mengirim field `ctx` yang dicek pada event `'matchEnd'`:
    - `six-pointer` (cek `c.won` & `c.margin` di `'matchEnd'`, padahal hanya dikirim ke `'win'`),
    - `unbeaten-ten` (cek `c.unbeatenRun` di `'matchEnd'`, hanya dikirim ke `'win'`),
    - `first-draw` (cek `c.careerDraws` yang tidak pernah dikirim),
    - `high-scorer` (cek `c.goalsInMatch` di `'matchEnd'`, hanya dikirim ke `'goal'`),
    - `defensive-rock` (cek `c.cleanSheetStreak` yang belum pernah dilacak/dikirim di `state.js`/`match.js`).

**Perbaikan Konkret:**
1. Di `game/src/match.js` (`finishMatch`), lacak `c.cleanSheetStreak = (m.conceded === 0) ? (c.cleanSheetStreak || 0) + 1 : 0`, lalu sertakan `won: playerResult === 'win'`, `margin: home - away`, `unbeatenRun: c.unbeatenRun || 0`, `careerDraws: c.draws || 0`, `goalsInMatch: m.goals || 0`, dan `cleanSheetStreak: c.cleanSheetStreak` ke pemanggilan `checkFeats(state, 'matchEnd', ...)`.

---

### 5. README ber-badge — **LOLOS**

**Temuan:**
- `README.md` baris 1–3 sudah memuat lengkap **3 badge make.fun**:
  1. Badge bounty (`best-soccer-game-20261207-1600.svg`)
  2. Badge rank (`pinpixel/soccer-game-makefun/rank.svg`)
  3. Badge reward (`pinpixel/soccer-game-makefun/reward.svg`)
- **Ketidakcocokan teks di `README.md`:** Baris 19 menulis `K to pass, L to sprint`, padahal di seluruh kode (`input.js`, `menu.js`, `index.html`), **`L` adalah Tackle** dan **`Shift` adalah Sprint**.

**Perbaikan Konkret:**
1. Ubah baris 19 `README.md` menjadi: `WASD or arrows to move, J or Space to shoot, K to pass, L to tackle, Shift to sprint`.
2. Pastikan slug GitHub `pinpixel/soccer-game-makefun` pada URL badge di baris 2–3 sama persis dengan repository GitHub tujuan push sebelum submit.

---

### 6. Game bisa dimainkan sampai match selesai — **GAGAL**

**Temuan:**
- Simulasi penuh `00:00` → `45:00` (`screen = 'half'`) → `90:00` (`clock.status = 'ended'`, `screen = 'over'`) berhasil berjalan hingga selesai (9.000 fixed steps) di Node, begitu pula progresi 4 ronde Cup dan 15 ronde Season.
- **Namun terdapat bug gameplay & kontrol kritis saat dimainkan pemain:**
  1. **Input shoot/pass manusia bisa mengontrol tim LAWAN (`game/src/main.js` baris 261–272, `game/src/actions.js` baris 28–96):**
     - `tryPass` dan `tryShoot` hanya memeriksa `if (!carrier) return false`, **tanpa memeriksa `carrier.team === 'home'`**. Jika lawan sedang membawa bola dan pemain menekan `Space`/`J`/`K` atau klik/klik-kanan mouse, pemain malah membuat pemain lawan mengoper atau **menembak ke gawang pemain sendiri**.
  2. **Dua kontrol yang dijanjikan di layar Help (`menu.js`) & `README.md` tidak berfungsi:**
     - *Hold-to-charge shot* (`menu.js` baris 195): `input.js` baris 103 mengunci `shootPower: 0.6` secara statis, dan `main.js` tidak mengimplementasikan pengisian tenaga tombol.
     - *Mouse right-click shoot toward pointer* (`menu.js` baris 200): `main.js` baris 270–272 tidak mengirim posisi mouse ke `tryShoot()`, dan `tryShoot()` di `actions.js` selalu membidik `GOAL.mouthMid ± 28`.
  3. **Feedback Boost (`B`) di Select screen tidak pernah tampil & Toast tidak menua (`main.js` baris 83, 138–146, 282):**
     - Menekan `B` di Select screen menulis `state.toast`, tetapi `drawToasts()` hanya dipanggil di `drawMatchFrame()`, bukan di `drawSelect()`. Selain itu `state.toast.t` tidak pernah ditambah `FIXED_DT` di `step()`, sehingga toast tidak pernah pudar/hilang. Layar Select (`menu.js`) juga tidak menampilkan sisa `Purse` maupun keterangan tombol `B`.
  4. **Keseimbangan `autopilot` & audio ambient:**
     - Pada uji match penuh dengan `autopilot` di Node, tim `home` berakhir dengan `0` tembakan dan `0,02s` possession vs `away` `17` tembakan dan `81,9s` possession (skor `0-5`) karena `autopilot` mengoper setiap 1 tick sebelum `recordPossession` berjalan dan tidak pernah memicu tackle.
     - `startAmbient()` di `audio/index.js` tidak pernah dipanggil di `main.js`/`match.js`.
  5. *(Catatan lingkungan audit)*: Browser headless (`google-chrome`/`chromium`/`playwright`) tidak tersedia di environment ini, sehingga verifikasi UI DOM interaktif di browser harus dilakukan di mesin dengan Chrome setelah perbaikan di atas.

**Perbaikan Konkret:**
1. **Prioritas #1 (Wajib):** Di `game/src/main.js` (baris 263–272) dan/atau `game/src/actions.js` (`tryPass` & `tryShoot`), pastikan aksi hanya berjalan jika `carrier.team === 'home'` (untuk input manusia) agar input keyboard/mouse tidak pernah mengendalikan pemain lawan.
2. Implementasikan **bidik kursor klik-kanan** pada `tryShoot(state, power, sfx, aimY)` saat `input.rightClick === true`, serta **hold-to-charge** pada `Space`/`KeyJ` di `input.js`/`main.js`.
3. Di `game/src/main.js`: update `state.toast.t += FIXED_DT` di `step()` (hapus saat `t >= life`), panggil `drawToasts(ctx, state)` pada `render()` di luar `drawMatchFrame()` agar muncul di layar `select` dan `match`, serta tampilkan `Purse` dan petunjuk `B — buy boost ($300)` di `drawSelect()` (`game/src/ui/menu.js`).
4. Tambahkan `state.toast` di `match.js`/`roar.js` saat gol (`GOAL!`), `ROAR TIME!`, dan `FULL TIME`, serta panggil `startAmbient()` / `stopAmbient()` saat masuk/keluar match.
5. Jalankan `node serve.ts`, buka `http://localhost:8080` di desktop Chrome, mainkan minimal 1 match penuh sampai `FULL TIME` dan lanjut ke layar `cup`/`season` untuk verifikasi interaktif sebelum submit.
