# Lentera Kota — Pinball Festival Lentera

[![make.fun](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/adeputra403/pinball-game/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/adeputra403/pinball-game/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600)

**Lentera Kota** — meja pinball festival lentera malam untuk bounty make.fun
*"Make the best pinball game"* (`best-pinball-game-20261208-1600`).

> Lentera kota padam satu per satu — nyalakan kembali **12 lentera** sebelum
> bola terakhir jatuh ke drain, dan menangkan jackpot festival.

## Cara main

Buka `game/index.html` di desktop Chrome (atau jalankan `node serve.ts` lalu
buka http://localhost:8080). Tanpa network, tanpa file eksternal.

- **Z / Shift kiri** — flipper kiri · **/ / Shift kanan** — flipper kanan
  (panah Kiri/Kanan juga bisa; klik area kiri/kanan bawah meja juga bisa)
- **Spasi tahan** — charge plunger, **lepas** — luncurkan (lepas di zona emas
  = **skill shot +2.500**)
- **N** — nudge · **P / Esc** — jeda · **M** — suara · **Enter** — mulai / main lagi

## Isi meja

- **12 lentera** — 3 bumper (merah/emas/teal) + 3 target berdiri L-E-N +
  4 rollover lane K-O-T-A + 2 mulut ramp (Jembatan, Menara)
- **3 ramp** — Jembatan (kiri), Menara (kanan), Sungai (orbit loop) — pass
  shot ke flipper seberang, mulut lebar, masing-masing +1.000
- **3 misi berantai** — M1 GERBANG KOTA (KOTA + LEN, +5.000, ×2) →
  M2 ARAK-ARAKAN (3 ramp, +15.000, ×3) → M3 SERIBU LENTERA (12 lentera) →
  **FESTIVAL AGUNG: JACKPOT 50.000 + multiball 3 bola**; jackpot naik
  +25.000 tiap siklus
- **KOTA lengkap** — Festival Multiball 2 bola · **Extra Ball** dari kedua
  inlane · **ball save** 12 detik · **nudge + tilt** · combo multiplier
  ×2/×3/×5 · **skill shot** dari plunger
- **Suara** — WebAudio sintetis: chime FM bell, thunk taiko per bumper,
  whoosh ramp, knocker Extra Ball, fanfare jackpot, dan musik latar petik
  Karplus-Strong tangga nada gamelan

## Struktur source

| File | Tugas |
| --- | --- |
| `game/src/config.js` | Semua angka tuning, skor, warna |
| `game/src/random.js` | RNG ber-seed (deterministik) |
| `game/src/table.js` | Layout meja: dinding, bumper, ramp, lane, drain |
| `game/src/physics.js` | Bola, gravitasi, tabrakan, jalur ramp/orbit |
| `game/src/flippers.js` | Flipper berputar + impuls snap |
| `game/src/missions.js` | 12 lentera, 3 misi, jackpot, multiball, combo |
| `game/src/particles.js` | Partikel, konfeti, kembang api, teks skor melayang |
| `game/src/audio.js` | Suara WebAudio sintetis + musik gamelan |
| `game/src/render.js` | Gambar meja, bola, HUD, banner, panel |
| `game/src/input.js` | Keyboard + mouse |
| `game/src/world.js` | State machine + skor + ball save + tilt |
| `game/src/shots.js` | Scene screenshot deterministik + autopilot |
| `game/src/main.js` | Loop game + hook test |
| `main.ts` | Menyalin game + screenshot ke /output, tulis dossier.json |
| `serve.ts` | Server lokal port 8080 |

## Screenshot

4 screenshot (seed 44), render asli dari kode game ini:

1. `01-cover.png` — gameplay: bola berjejak, lentera menyala, misi berjalan
2. `02-multiball.png` — FESTIVAL AGUNG: 3 bola, 12/12 lentera, jackpot 50.000
3. `03-title.png` — layar judul: premis, 3 misi, kontrol
4. `04-final.png` — layar akhir: skor + statistik yang terjadi

## Lisensi

MIT — lihat `LICENSE`.
