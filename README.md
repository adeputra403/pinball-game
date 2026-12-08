# Lentera Kota — Pinball Festival Lentera

[![make.fun](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/adeputra403/pinball-game/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/adeputra403/pinball-game/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

**Lentera Kota — 12 lanterns, 3 ramps, 3 missions, 3-ball multiball**

Lentera kota padam satu per satu — nyalakan kembali 12 lentera sebelum bola
terakhir jatuh ke drain, dan menangkan jackpot festival. Sebuah game pinball
lengkap di browser desktop, tanpa network, tanpa build step: buka `game/`
dengan server statis apa pun dan mainkan.

## Cara main

- **Z / Shift kiri** — flipper kiri · **/ / Shift kanan** — flipper kanan
  (panah Kiri/Kanan juga bisa). Klik area kiri/kanan bawah juga membalik.
- **Spasi (tahan)** — charge plunger, **lepas** — luncurkan. Kekuatan yang
  tepat mendarat di lane emas: **Skill Shot +2.500**.
- **N** — nudge (3 nudge dalam 4 detik = TILT, flipper mati 5 detik).
- **P / Esc** — jeda · **M** — suara hidup/mati · **Enter** — mulai / main lagi.

## Yang ada di meja

- **12 lentera** — 3 bumper (merah / emas / teal) + 3 target berdiri L-E-N +
  4 rollover lane K-O-T-A + 2 mulut ramp (Jembatan, Menara). Lentera yang
  menyala emas, yang padam abu-abu; lentera berikutnya yang harus dinyalakan
  berdenyut.
- **3 ramp** — Jembatan (kiri), Menara (kanan), Sungai (orbit tengah). Mulut
  ramp lebar (≥60 px), bola masuk dengan kecepatan cukup → naik → keluar di
  atas menuju flipper seberang (pass shot), +1.000 poin.
- **3 misi berantai** — 4 lentera (+5.000, ×2) → 8 lentera (+15.000, ×3) →
  12 lentera: **FESTIVAL AGUNG — JACKPOT 50.000 + MULTIBALL 3 bola**.
  Setelah multiball, lentera reset dan jackpot naik +25.000 tiap siklus.
- **KOTA lengkap** — Festival Multiball 2 bola · **kedua inlane menyala** —
  Extra Ball (+1 bola, maks 5) · **ball save 12 detik** setelah luncuran ·
  combo multiplier ×2/×3/×5 · bonus akhir bola (lentera × 500).
- **3 bola per game**, skor akhir + statistik (hanya yang terjadi), kembang
  api bila skor ≥ 100.000.

## Suara

Semua suara disintesis WebAudio (`game/src/audio.js`): FM bell untuk
chime lentera, thunk gaya taiko untuk bumper, whoosh untuk ramp, knocker
untuk Extra Ball, fanfare jackpot, dan musik latar pluck Karplus-Strong
pentatonik A minor + bass + taiko + drone. Tanpa file audio eksternal.

## Struktur source

- `game/src/config.js` — konstanta, skor, palet
- `game/src/physics.js` — bola, dinding, bumper, flipper
- `game/src/table.js` — layout meja: bumper, ramp, lane, target, slingshot
- `game/src/missions.js` — lentera, misi, jackpot, multiball, combo
- `game/src/particles.js` — partikel, konfeti, kembang api, teks melayang
- `game/src/audio.js` — sintesis suara WebAudio
- `game/src/render.js` — gambar meja, bola, HUD, banner, panel
- `game/src/input.js` — keyboard + mouse
- `game/src/world.js` — state machine, bola, plunger, drain, ball save
- `game/src/main.js` — loop game, fixed timestep
- `game/src/random.js` — RNG ber-seed (deterministik)
- `game/src/shots.js` — mode screenshot deterministik + autopilot

## Screenshot

Empat screenshot di `screenshots/`, diambil dari kode game sendiri
(`?shot=cover|multiball|title|final&seed=44`): gameplay, multiball +
jackpot, layar judul, layar akhir.

## Lisensi

MIT — lihat `LICENSE`.
