# Technical Architecture & Specification — Golden Gate Chrome Theme

Dokumen spesifikasi arsitektur untuk ekstensi Chrome Windows bergaya **macOS 27 Golden Gate** (*Liquid Glass* — **Clear Mode**).

## 1. Tujuan & Cakupan

- **Platform target:** Google Chrome pada Windows (Manifest V3), tanpa modifikasi biner Chrome atau sistem Windows.
- **Bentuk paket:** Satu ekstensi Manifest V3 mandiri (lihat [ADR 0001](./adr/0001-single-mv3-extension-without-theme-package.md)).
- **Mode tampilan:** Otomatis mengikuti `prefers-color-scheme` sistem Windows dengan override manual (`Auto / Light / Dark`).
- **Karakter visual:** **Clear Mode** (transparansi kaca maksimal) dengan tepian luar sedikit lebih gelap dan *specular highlight* terang khas **macOS 27 Golden Gate**.
- **Injeksi situs:** **Global Glass Injection** ke header, navbar, kartu, dan kontainer + **Domain Override** per situs (lihat [ADR 0002](./adr/0002-aggressive-global-clear-mode-with-auto-guard.md)).
- **Pemutar video:** **Video Shell** dengan **Floating Pill Controller**, sudut video membulat, dan **Ambient Glow** tepi luar tanpa memfilter isi frame video.
- **New Tab:** **Start Page** ala Safari dengan **Wallpaper** dinamis (*Golden Gate Sunset* / *Golden Gate Night*), unggah gambar kustom, dan widget ringkas.
- **Aksen:** **Accent Color** otomatis dari wallpaper aktif + pilihan kustom ala macOS.

## 2. Rencana Struktur Repositori

```text
golden-gate-chrome-theme/
├── .gitignore
├── README.md
├── GLOSSARY.md
├── docs/
│   ├── ARCHITECTURE.md
│   └── adr/
│       ├── 0001-single-mv3-extension-without-theme-package.md
│       └── 0002-aggressive-global-clear-mode-with-auto-guard.md
├── manifest.json                 # (fase implementasi) Manifest V3
├── assets/
│   ├── icons/                    # Ikon ekstensi (16/32/48/128px)
│   └── wallpapers/               # Golden Gate Sunset & Night (optimasi WebP/AVIF + SVG fallback)
└── src/
    ├── background/
    │   └── service-worker.js     # Sinkronisasi state, listener tema sistem, pesan antar tab
    ├── content/
    │   ├── liquid-glass.css      # Token desain Light/Dark, Clear Mode, specular borders
    │   ├── injector.js           # Global Glass Injection + Domain Override gate
    │   ├── auto-guard.js         # Deteksi kontras teks, batas radius blur, throttle animasi
    │   ├── video-shell.js        # Floating Pill Controller, rounded corners, Ambient Glow
    │   └── video-shell.css       # Styling Video Shell (tanpa filter pada elemen <video>)
    ├── newtab/
    │   ├── newtab.html           # Start Page ala Safari
    │   ├── newtab.css            # Tata letak kaca & transisi wallpaper
    │   ├── newtab.js             # Widget, pencarian, manajemen wallpaper kustom (IndexedDB)
    │   └── wallpaper-accent.js   # Ekstraksi Accent Color dominan dari wallpaper aktif
    ├── popup/
    │   ├── popup.html            # Kontrol Auto/Light/Dark, Domain Override, Accent Color
    │   ├── popup.css             # UI popup bergaya Liquid Glass
    │   └── popup.js              # Persistensi ke chrome.storage.sync
    └── shared/
        ├── tokens.js             # Konstanta warna, ambang kontras, dan default config
        └── storage.js            # Wrapper chrome.storage.sync & IndexedDB
```

## 3. Sistem Design Token (macOS 27 Golden Gate — Clear Mode)

Variabel CSS diinjeksi pada `:root[data-gg-theme="light" | "dark"]` sehingga seluruh permukaan dapat berpindah mulus tanpa muat ulang halaman.

| Token CSS | Light Mode (*Golden Gate Sunset*) | Dark Mode (*Golden Gate Night*) | Fungsi |
| :--- | :--- | :--- | :--- |
| `--gg-glass-bg` | `rgba(255, 255, 255, 0.24)` | `rgba(18, 22, 32, 0.28)` | Lapisan dasar Clear Mode |
| `--gg-glass-bg-elevated` | `rgba(255, 255, 255, 0.36)` | `rgba(28, 34, 48, 0.40)` | Permukaan kartu/modal/popup |
| `--gg-glass-scrim` | `rgba(255, 255, 255, 0.62)` | `rgba(12, 16, 24, 0.66)` | Scrim otomatis saat **Auto-Guard** aktif |
| `--gg-glass-blur` | `18px` | `20px` | Radius `backdrop-filter: blur()` default |
| `--gg-glass-blur-clamped` | `8px` | `8px` | Batas blur saat **Auto-Guard** hemat GPU |
| `--gg-glass-border-outer` | `rgba(20, 24, 34, 0.14)` | `rgba(0, 0, 0, 0.42)` | Tepian luar gelap (Golden Gate depth) |
| `--gg-glass-highlight` | `rgba(255, 255, 255, 0.68)` | `rgba(255, 255, 255, 0.22)` | *Specular highlight* sisi atas/dalam |
| `--gg-accent` | `#E07A2E` (Sunset Amber) | `#409CFF` (Midnight Blue) | Default otomatis dari wallpaper |
| `--gg-accent-soft` | `rgba(224, 122, 46, 0.20)` | `rgba(64, 156, 255, 0.22)` | Latar seleksi teks & pill aktif |
| `--gg-radius-card` | `16px` | `16px` | Sudut kartu & **Video Shell** |
| `--gg-radius-pill` | `9999px` | `9999px` | **Floating Pill Controller** |

## 4. Kontrak Penyimpanan Konfigurasi

### `chrome.storage.sync` (Sinkron lintas perangkat)

```json
{
  "appearanceMode": "auto",
  "accentSource": "wallpaper",
  "customAccentHex": "#0A84FF",
  "disabledDomains": [
    "contoh-situs-berat.com"
  ],
  "wallpaperPreset": "golden-gate-auto",
  "videoAmbientGlow": true,
  "autoGuardEnabled": true
}
```

### `IndexedDB` (`gg_theme_local`)

Menyimpan berkas biner gambar **Wallpaper** unggahan pengguna (`customWallpaperBlob`, `customWallpaperMime`, `extractedAccentLight`, `extractedAccentDark`) agar tidak melampaui kuota `chrome.storage.sync`.

## 5. Spesifikasi Modul Utama

### 5.1 Content Script (`injector.js` & `liquid-glass.css`)
- Berjalan pada `document_start` untuk membaca state `disabledDomains` & `appearanceMode` lebih awal dan mencegah kedipan (*FOUC*).
- Menarget elemen struktural utama secara global: `header`, `nav`, `[role="banner"]`, `[role="dialog"]`, kartu (`article`, kontainer elevasi), sidebar, `input`, `button` sekunder, dan scrollbar tipis ala macOS.
- Menyediakan atribut `data-gg-glass="surface | elevated | guard"` agar **Auto-Guard** dapat menyesuaikan tiap kontainer tanpa menimpa seluruh stylesheet situs.

### 5.2 Auto-Guard Engine (`auto-guard.js`)
- **Penjaga kontras teks:** Menghitung luminansi relatif warna teks vs. estimasi latar belakang efektif pada kontainer bertanda `data-gg-glass`. Jika rasio kontras turun di bawah ambang baca (mis. `< 4.5:1` untuk teks normal), **Auto-Guard** menaikkan atribut ke `data-gg-glass="guard"` sehingga `--gg-glass-scrim` aktif otomatis.
- **Penjaga GPU & FPS:** Membatasi jumlah elemen `backdrop-filter` aktif sekaligus di viewport (prioritas: header, dialog/modal, kontroler video, sidebar). Jika terdeteksi animasi berat atau banyak lapisan bertumpuk, radius blur otomatis diturunkan ke `--gg-glass-blur-clamped`.
- **Respek aksesibilitas sistem:** Jika pengguna mengaktifkan `prefers-reduced-transparency: reduce` atau `prefers-reduced-motion: reduce`, otomatis beralih ke scrim solid dan mematikan **Ambient Glow** dinamis.

### 5.3 Video Shell (`video-shell.js` & `video-shell.css`)
- Mendeteksi elemen `<video>` HTML5 utama (ukuran minimum mis. `>= 300x180px`) termasuk YouTube dan situs streaming umum.
- Membungkus atau memberi kelas pada kontainer pemutar untuk:
  - Sudut membulat `--gg-radius-card` (kembali lurus `0px` otomatis saat fullscreen).
  - **Floating Pill Controller**: bilah kapsul kaca melayang dengan *specular highlight* untuk Play/Pause, Scrubber beraksen **Accent Color**, Volume, dan Fullscreen.
  - **Ambient Glow**: pendaran warna halus di luar tepi kontainer menggunakan elemen latar/bayangan terpisah; elemen `<video>` asli **tidak** diberi `filter`, `opacity`, atau overlay tint sehingga kualitas frame tetap 100% jernih.

### 5.4 Start Page & Wallpaper (`src/newtab/`)
- **Wallpaper bawaan:** `Golden Gate Sunset` (Light) dan `Golden Gate Night` (Dark) dengan transisi halus ketika **Appearance Mode** berganti.
- **Wallpaper kustom:** Unggah JPG/PNG/WebP langsung dari **Start Page** atau popup, disimpan lokal di IndexedDB.
- **Ekstraksi aksen:** Modul `wallpaper-accent.js` mengambil palet warna dominan dari gambar aktif via canvas resolusi kecil saat gambar dipasang, lalu menyimpannya sebagai `--gg-accent` bila `accentSource === "wallpaper"`.
- **Widget Start Page:** Bilah pencarian kaca ala Spotlight, favorit situs dalam grid kapsul, jam ringkas, dan tombol cepat ganti mode/wallpaper.

## 6. Rencana Pengamanan & Privasi Repositori

- Repositori disimpan secara **Private** di GitHub agar dokumentasi, aset wallpaper, dan kode ekstensi tidak dapat diakses publik.
- Tidak ada telemetri eksternal, analytics, atau pengiriman riwayat browsing ke server mana pun; seluruh ekstraksi warna, **Auto-Guard**, dan penyimpanan berjalan 100% lokal di browser pengguna.
- Permission Manifest V3 minimal yang diperlukan: `storage`, `activeTab` (untuk toggle **Domain Override**), dan `scripting` hanya bila injeksi dinamis dibutuhkan untuk tab yang sedang aktif.

## 7. Fase Implementasi Selanjutnya

1. **Fase 1 — Foundation:** `manifest.json`, `tokens.js`, `storage.js`, `service-worker.js`, dan popup kontrol (`Auto/Light/Dark`, **Domain Override**, **Accent Color**).
2. **Fase 2 — Liquid Glass Core:** `liquid-glass.css`, `injector.js`, dan `auto-guard.js` (pengujian pada situs teks padat, feed gambar, dan aplikasi web).
3. **Fase 3 — Video Shell:** `video-shell.js` & `video-shell.css` (YouTube + HTML5 `<video>` generik).
4. **Fase 4 — Start Page & Wallpaper:** `src/newtab/`, aset **Golden Gate Sunset/Night**, unggah wallpaper kustom, dan `wallpaper-accent.js`.
