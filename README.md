# Golden Gate Liquid Glass

Ekstensi **Google Chrome (Manifest V3)** untuk Windows yang menghadirkan tampilan **macOS 27 Golden Gate — Liquid Glass (Clear Mode)**: permukaan kaca transparan dengan blur ringan yang merata, Start Page bergaya Safari lengkap dengan wallpaper Golden Gate, Bookmarks Bar asli Chrome, shortcut situs teratas bawaan, dan kontrol video YouTube bergaya kapsul kaca yang tersinkronisasi penuh dengan durasi video.

> **Versi saat ini:** `v1.4.1` · **Lisensi:** [MIT](./LICENSE)

## Fitur Utama

- **Liquid Glass (Clear Mode) Global:** Efek kaca transparan ringan (`blur: 7px`, `clamped: 4px`) dengan *edge frost* halus yang merata di seluruh sisi dan pojok panel tanpa menumpuk terang di sudut.
- **Single-Layer & Dynamic Ghost-Glass Cleanup:** Efek glass tidak pernah ditumpuk berlapis-lapis di dalam elemen glass lain. Kontainer transparan atau overlay raksasa dilewati otomatis (memakai tampilan bawaan situs), dan efek glass langsung dicabut ketika menu/popover di SPA seperti Telegram Web ditutup, disembunyikan, atau dikosongkan.
- **Site Adapters Terpisah (`src/content/site-adapters.js`):**
  - **YouTube (`youtube.com`):** Panel samping/rekomendasi/playlist dibiarkan bersih; glass hanya diterapkan pada *hamburger drawer* (`tp-yt-app-drawer[opened]`), dropdown, dialog, dan bar kontrol video native.
  - **Gmail (`mail.google.com`):** Menghormati tema Gmail pengguna — glass hanya aktif pada bilah pencarian, dialog, dan alert dialog.
  - **Situs lainnya:** Penerapan Single-Layer otomatis dengan dukungan **Domain Override** (matikan efek per situs langsung dari popup ekstensi).
- **Video Shell & Sinkronisasi YouTube Dua Arah (`v1.4.1`):**
  - Kapsul kaca native `.ytp-chrome-bottom` dengan blur optik lebih tebal di bagian pinggir (`::after` + `radial-gradient` mask), jarak rapat ke baris kontrol, dan tombol scrubber merah berbentuk pill (`22×13px`).
  - Sinkronisasi `currentTime / duration` terhadap lebar asli `.ytp-progress-bar` untuk **posisi pill scrubber** maupun **klik/drag seek** sehingga ujung kanan selalu tepat mencapai **100%** durasi video.
  - Otomatis menyerahkan kontrol penuh ke YouTube saat **iklan** (`ad-showing`), **live stream**, atau saat *mouse hover* (pratinjau thumbnail & judul chapter tetap native).
  - Untuk elemen `<video>` HTML5 polos di luar YouTube, ekstensi menyertakan *floating pill controller*, sudut membulat (lurus `0px` di fullscreen), dan *Ambient Glow* opsional tanpa memberi filter pada piksel video.
- **Start Page Bergaya Safari (`New Tab`):**
  - Wallpaper bawaan **Golden Gate Sunset** (Light) dan **Golden Gate Night** (Dark), plus unggah wallpaper kustom lokal (disimpan di `IndexedDB`).
  - **Bookmarks Bar asli Chrome** lengkap dengan menu dropdown **`Lainnya (N) »`** yang tersembunyi hingga diklik dan favicon asli dari `/_favicon/`.
  - **Favorit** otomatis menampilkan situs yang paling sering dikunjungi (`chrome.topSites`) dengan gaya kartu kaca ringkas, mendukung penambahan favorit kustom lewat **`+ Tambah`** serta penghapusan item.
- **Auto-Guard & Aksesibilitas:** Pemeriksaan kontras WCAG otomatis (`4.5:1` / `3.0:1`), batas maksimum lapisan `backdrop-filter` aktif (`16` elemen), serta dukungan penuh `prefers-reduced-transparency` dan `prefers-reduced-motion`.

## Cara Instalasi (Google Chrome Windows)

1. Unduh atau *clone* repositori ini (atau ekstrak arsip rilis `golden-gate-chrome-theme-v1.4.1.zip` ke sebuah folder permanen).
   ```bash
   git clone https://github.com/gl410wxdrt/golden-gate-chrome-theme.git
   ```
2. Buka Google Chrome lalu masuk ke halaman:
   ```text
   chrome://extensions
   ```
3. Aktifkan **Developer mode** di pojok kanan atas.
4. Klik **Load unpacked** lalu pilih folder proyek `golden-gate-chrome-theme` (folder yang berisi `manifest.json`).
5. Buka **New Tab** untuk melihat Start Page Golden Gate, dan klik ikon ekstensi di toolbar Chrome untuk mengatur preferensi.

## Cara Penggunaan & Pengaturan

Klik ikon **Golden Gate Liquid Glass** di toolbar Chrome untuk mengakses:

- **Appearance Mode:** `Auto` (mengikuti tema Windows), `Light`, atau `Dark`.
- **Accent Color:** Otomatis mengikuti wallpaper aktif (atau warna yang diekstrak dari wallpaper kustom), atau pilih manual melalui preset macOS / *color picker*.
- **Domain Override:** Aktifkan/nonaktifkan efek Liquid Glass khusus untuk situs yang sedang terbuka.
- **Ambient Glow:** Nyalakan/matikan pendaran warna di luar frame pemutar video.
- **Auto-Guard:** Aktifkan/matikan pengaman kontras dan batas GPU secara otomatis.

### Cara Memperbarui Versi

1. Ganti isi folder ekstensi dengan versi terbaru (atau jalankan `git pull`).
2. Buka `chrome://extensions` dan klik tombol **Reload (↻)** pada kartu **Golden Gate Liquid Glass**.
3. Refresh tab yang sedang terbuka (misalnya YouTube, Gmail, Telegram Web, atau Start Page).

## Izin (*Permissions*) yang Digunakan

| Izin | Tujuan |
| :--- | :--- |
| `storage` | Menyimpan pengaturan tema, aksen, daftar domain nonaktif, favorit kustom, dan daftar `hiddenTopSites` di `chrome.storage.sync`. |
| `activeTab` | Mendeteksi domain tab aktif untuk tombol *Domain Override* pada popup ekstensi. |
| `bookmarks` | Menampilkan Bookmarks Bar asli Chrome di halaman New Tab. |
| `favicon` | Memuat ikon situs lokal maupun web melalui API bawaan Chrome (`/_favicon/`). |
| `topSites` | Menampilkan daftar situs yang paling sering dikunjungi pada bagian **Favorit** di New Tab. |

Tidak ada data penjelajahan yang dikirim ke server eksternal mana pun. Seluruh wallpaper kustom dan aset lokal disimpan di browser menggunakan `IndexedDB`.

## Batasan Teknis Chrome MV3

- Manifest V3 **tidak mengizinkan** penggabungan `"theme"` dan `"content_scripts"` / `"chrome_url_overrides"` dalam satu ekstensi.
- Ekstensi Chrome di Windows **tidak dapat** melepaskan atau mengubah bentuk *tab strip* maupun *omnibox* bawaan jendela Windows Chrome.

## Struktur Proyek

```text
golden-gate-chrome-theme/
├── manifest.json                 # Konfigurasi ekstensi MV3 (v1.4.1)
├── assets/
│   ├── icons/                    # Ikon ekstensi (16, 32, 48, 128px)
│   └── wallpapers/               # Wallpaper SVG Golden Gate Sunset & Night
├── src/
│   ├── background/
│   │   └── service-worker.js     # Sinkronisasi konfigurasi antar tab
│   ├── content/
│   │   ├── auto-guard.js         # Penjaga kontras WCAG & batas GPU
│   │   ├── injector.js           # Injeksi Single-Layer, filter paint, & pembersihan ghost glass
│   │   ├── liquid-glass.css      # Token & gaya permukaan Liquid Glass global
│   │   ├── site-adapters.js      # Aturan adaptasi per domain (YouTube, Gmail, default)
│   │   ├── video-shell.css       # Gaya bar kontrol YouTube, drawer, & video pill
│   │   └── video-shell.js        # Video Shell, Ambient Glow, & sinkronisasi progress YouTube
│   ├── newtab/                   # Start Page bergaya Safari & ekstraktor aksen wallpaper
│   ├── popup/                    # Popup kontrol ekstensi
│   └── shared/                   # Design tokens & helper penyimpanan
├── docs/                         # Dokumentasi arsitektur & ADR
├── CHANGELOG.md                  # Riwayat perubahan lengkap
├── CONTRIBUTING.md               # Panduan kontribusi & verifikasi lokal
├── GLOSSARY.md                   # Istilah domain baku proyek
└── LICENSE                       # Lisensi MIT
```

## Dokumentasi Tambahan

- [CHANGELOG.md](./CHANGELOG.md) — Riwayat rilis dari `v1.0.0` hingga `v1.4.1`.
- [CONTRIBUTING.md](./CONTRIBUTING.md) — Panduan modifikasi dan pengecekan sintaks sebelum commit.
- [GLOSSARY.md](./GLOSSARY.md) — Istilah domain baku proyek.
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — Spesifikasi arsitektur teknis.
- [ADR 0001](./docs/adr/0001-single-mv3-extension-without-theme-package.md) & [ADR 0002](./docs/adr/0002-aggressive-global-clear-mode-with-auto-guard.md) — Catatan keputusan arsitektur.

## Lisensi

Proyek ini dirilis di bawah **Lisensi MIT** — kamu bebas menggunakan, menyalin, memodifikasi, menggabungkan, mempublikasikan, dan mendistribusikan ulang kode sumber ini untuk keperluan pribadi maupun komersial dengan tetap menyertakan pemberitahuan hak cipta dan lisensi asli. Lihat detail lengkapnya di [LICENSE](./LICENSE).
