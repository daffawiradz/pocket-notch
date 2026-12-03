# Neon Glow — Seamless Shell v1.0.7

## Masalah yang diperbaiki

Setelah v5 menyatukan material dan garis kontur, kedua pseudo-element neon asli (`.island::before`/`::after`) dinonaktifkan untuk mencegah sambungan antar gaya. Akibatnya hanya tersisa stroke tipis pada SVG tunggal, sehingga neon glow di sekeliling notch tampak hilang.

## Perubahan

- Memulihkan **ambient bloom** neon (`#shellGlowWide`) dan glow dekat tepi (`#shellGlowClose`) dengan dua tingkat Gaussian blur.
- Memakai **satu path kontur** yang sama untuk fill, keduanya glow, dan garis tepi (`#shellEdge`). Tidak menambahkan lagi lengkungan atau border terpisah.
- Gradasi tepi dari `--c1` → `--c3` → `--c2` mengikuti tema Synthwave / Cyber / Matrix / Amber.
- Intensitas dua lapis glow mengikuti variabel `--glow` dari Settings (0–2). Mode Lite menurunkan glow untuk performa; saat dinonaktifkan melalui Settings (`0`) glow hilang tetapi hairline border tetap terbaca.
- Glow panel sedikit lebih terang daripada mini / idle, tanpa mengubah ukuran notch, sensor interaksi, mekanisme IPC, fitur musik, atau maskot.

## File yang berubah

- `src/renderer/index.html`: gradient warna neon, filter blur, dan dua lapisan stroke glow.
- `src/renderer/styles.css`: intensitas neon, mode Lite, dan garis tepi dari satu material.
- `src/renderer/app.js`: sinkronisasi bentuk dua lapisan glow dengan kontur SVG yang sama.
- `test/run.js`: tes regresi keberadaan layer dan sinkronisasi geometri.

## Verifikasi

- `npm test`: 29 tes logika lulus.
- Chromium headless: shell di mode panel dan mini dirender dengan SVG tanpa error JS; dibutuhkan pengujian Windows langsung untuk transparansi desktop/DPI.

Versi `package.json` tetap `1.0.7` agar tidak memengaruhi mekanisme updater sebelum dirilis.
