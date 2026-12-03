# Seamless Notch Shell — Pocket Notch v1.0.7

## Mengapa lengkungan sebelumnya tampak berbeda?

Pada versi sebelumnya, dua elemen `i.ear` menggambar lengkungan kiri/kanan sebagai SVG dengan **fill warna tunggal** (`--earbg`) dan **stroke warna terpisah** (`--ec`). Sementara itu, badan panel di `.clip` menggunakan **multi-layer gradient** dan lapisan neon border `::before`. Perbedaan material, gradien, alpha, serta garis terpisah ini menimbulkan batas yang terlihat saat notch terbuka.

## Perbaikan sekarang

- Satu bentuk SVG `.seamless-shell` memuat **seluruh bahu, badan, sudut bawah dan outline** dalam satu kontur/path yang kontinu. Tidak ada lagi sambungan antara dua fill atau dua stroke berbeda.
- Gradien material `#shellSurface` melewati seluruh lebar kontur, dipadukan dengan sorotan halus `#shellShine` dan satu garis tepi `#shellEdge`. Nilai warna mengikuti tema pengguna.
- `src/shared/notch-shape.js` menghasilkan geometri berdasarkan ukuran notch sebenarnya, `--ear`, dan radius. `ResizeObserver` pada renderer menyelaraskan geometri saat ukuran bertransisi antara idle, mini, HUD, notification, dan panel.
- CSS property `--ear` terdaftar supaya perubahan bahu dari 14 px (mini/idle) ke 23 px (panel) bisa beranimasi secara halus.
- Pada mode docked, elemen `ear` lama dan dua pseudo-layer border tidak ditampilkan; `.clip` menjadi transparan sehingga tidak muncul dua warna material. Elemen `ear` lama tetap sebagai fallback jika modul belum berhasil dimuat.
- Pada mode floating, style pill/rounded island lama tetap berlaku.

## Yang tetap dipertahankan

Source penuh Electron/vanilla HTML/CSS/JavaScript v1.0.7, pengukuran mini auto-width, jam center, maskot jalan full track, AI, Music/Lyrics, Focus, Shelf, Settings, Windows media, device HUD, tray, dan updater.

## Pengujian

- `npm test`: 28 pengujian lolos (ditambah geometri kontur).
- Chromium headless mock: mode panel dan mini, geometri dan posisi bahu, warna material, serta error JavaScript dicek, tidak ada error.
- Implementasi native Windows/installer tetap memerlukan pengujian di Windows.

## Menjalankan

```bash
npm install
npm start
```

Version pada `package.json` tetap `1.0.7` supaya tidak mengubah alur updater tanpa keputusan rilis.
