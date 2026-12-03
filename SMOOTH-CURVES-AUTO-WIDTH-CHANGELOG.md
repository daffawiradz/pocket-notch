# Smooth Curves & Auto-Width — Pocket Notch v1.0.7

**Basis:** source asli v1.0.7 yang pengguna unggah. Ini full project, bukan patch.

## Desain

1. Bentuk shoulder kiri/kanan pada mode notch menempel sekarang menggunakan bentuk SVG anti-alias dengan path Bézier, menggantikan radial-gradient dengan batas warna keras. Ukuran shoulder berubah mulus saat panel bertransisi; mode floating tetap tanpa shoulder.
2. Easing dimensi notch dibuat lebih halus tanpa overshoot, sehingga peralihan idle/mini/panel stabil. Preferensi reduced motion tetap didukung.

## Mini player

1. Pengukuran asli di `updateMiniWidth` tidak lagi mengunci lebar minimal 280 px atau membulatkan ke blok 20 px.
2. Ukuran otomatis memperhitungkan teks aktual (font VT323), maskot/equalizer yang ditampilkan, waktu, indikator fokus aktif, jarak antarelemen, dan padding.
3. Pengguna masih dapat mengubah `miniMaxWidth` atau mematikan `miniAuto` melalui Settings.
4. Font yang selesai dimuat serta teks/waktu/fokus berubah memicu pengukuran ulang.

## Kompatibilitas

- Arsitektur Electron, preload dan IPC, media/lyrics, Focus Mode, tray, AI, Shelf, persona maskot, full-notch idle walk, jam center, perangkat, Settings, dan updater tidak diganti.
- Package version sengaja tetap **1.0.7**.
- Menambahkan modul hitung murni `src/shared/mini-layout.js` agar pengukuran batas dapat diuji di Node tanpa Electron.

## Pemeriksaan

- `npm test`: **27 kasus lulus**.
- Chromium headless: uji visual isolated dengan konten mini pendek/panjang, indikator fokus, setting pet, serta panel terbuka. Pemeriksaan native Windows dan installer masih diperlukan.
- Build installer `dist` lama dan dependensi `node_modules` tidak dikemas ke source ZIP; keduanya dapat dibuat ulang di Windows.
