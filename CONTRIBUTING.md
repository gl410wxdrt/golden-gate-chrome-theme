# Panduan Kontribusi

Terima kasih sudah tertarik ikut memperbaiki atau memodifikasi **Golden Gate Liquid Glass**! Proyek ini berlisensi [MIT](./LICENSE), jadi kamu bebas membuat *fork*, menyesuaikan tema, atau mengirim perbaikan.

## Alur Pengembangan Lokal

1. *Clone* repositori:
   ```bash
   git clone https://github.com/gl410wxdrt/golden-gate-chrome-theme.git
   cd golden-gate-chrome-theme
   ```
2. Muat folder proyek di `chrome://extensions` menggunakan **Load unpacked**.
3. Setelah mengedit file, klik **Reload (↻)** di `chrome://extensions` dan refresh tab target.

## Pemeriksaan Sebelum Commit

Pastikan semua file lolos cek sintaks dasar dan `manifest.json` tetap valid:

```bash
# Cek skrip konten klasik
node --check src/content/auto-guard.js
node --check src/content/site-adapters.js
node --check src/content/injector.js
node --check src/content/video-shell.js

# Cek validitas JSON manifest
node -e "JSON.parse(require('fs').readFileSync('manifest.json','utf8')); console.log('manifest.json OK')"
```

Untuk modul ESM (`src/shared/*`, `src/background/*`, `src/newtab/*`, `src/popup/*`), jalankan pengecekan dengan `node --input-type=module --check`.

## Prinsip Desain Singkat

- **Single-Layer Glass:** Jangan menumpuk `[data-gg-glass]` di dalam elemen `[data-gg-glass]` lain.
- **Hormati UI Native:** Tambahkan aturan spesifik situs di `src/content/site-adapters.js`, bukan di `injector.js`.
- **Aksesibilitas:** Selalu jaga aturan `@media (prefers-reduced-transparency: reduce)` dan `@media (prefers-reduced-motion: reduce)` saat menambah efek visual baru.
- **Bebas Dependensi Build:** Jaga agar ekstensi tetap murni HTML/CSS/JS tanpa langkah build berat sehingga siapa pun bisa langsung *Load unpacked*.
