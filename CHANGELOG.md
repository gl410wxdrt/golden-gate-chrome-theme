# Changelog

Semua perubahan penting pada proyek **Golden Gate Liquid Glass** dicatat di dokumen ini.

## [1.4.1] — 2027-01-01
- **YouTube Progress Bar:** Menambahkan sinkronisasi dua arah (`computeSeekRatioFromPointer` + `seekToPointer`) pada klik dan drag sehingga ujung kanan bar selalu tepat mencapai **100%** durasi video asli.
- **Guard Iklan, Live & Keyboard:** Otomatis menyerahkan kontrol penuh ke YouTube saat iklan (`ad-showing`), live stream (`ytp-live`), klik kanan/tengah, dan memperbarui posisi pill langsung saat event `seeking` (tombol keyboard).

## [1.4.0] — 2027-01-01
- **YouTube Scrubber Sync:** Menambahkan `attachYouTubeProgressSync()` dan `computeProgressRatio()` untuk mengunci posisi piksel `.ytp-scrubber-container` langsung ke `video.currentTime / video.duration × lebar live .ytp-progress-bar`, menghilangkan drift pada video panjang.

## [1.3.9] — 2027-01-01
- **Sudut Glass Merata:** Mengganti gradient radial elips dan `inset` blur tebal di `liquid-glass.css` dengan `linear-gradient(180deg, ...)` tipis serta `inset 0 0 5px 0` agar keempat pojok panel kotak sejajar dengan sisi lurusnya.
- **Start Page Favorit:** Menambahkan izin `"topSites"` agar bagian Favorit menampilkan shortcut bawaan Chrome (`chrome.topSites.get()`) dengan gaya kartu kaca ringkas dan dukungan sembunyi (`hiddenTopSites`).

## [1.3.8] — 2027-01-01
- **Pengurangan Blur Global (~68%):** Blur diturunkan dari `22–24px` ke `7px` (`4px` pada clamped/Start Page/bar YouTube, `9px` pada drawer YouTube).
- **YouTube Bar Polish:** Memperpendek jarak progress bar ke tombol kontrol (`margin-bottom: 2px`), menambahkan lapisan blur optik pinggir (`::after` bermasker radial), merapikan sambungan segmen chapter, dan membentuk scrubber merah menjadi pill horizontal (`22×13px`).

## [1.3.7] — 2027-01-01
- **Layout Satu Baris YouTube:** Mengembalikan tata letak rapi satu baris dari `v1.3.4` dengan tinggi native `.ytp-chrome-controls` (`48px`) tanpa override flex yang merusak kapsul kanan.
- **Filter Overlay Transparan:** Menambahkan `hasVisiblePaint()` dan `isOversizedOverlayWrapper()` di `injector.js` agar pembungkus transparan/raksasa (seperti overlay menu model Gemini) dibiarkan memakai gaya bawaan situs.

## [1.3.6] — 2027-01-01
- **Dynamic Ghost-Glass Cleanup:** Memperluas `MutationObserver` di `injector.js` untuk memantau `removedNodes`, `attributes`, `characterData`, dan `transitionend`/`animationend`, serta otomatis mencabut `[data-gg-glass]` dari elemen tersembunyi atau kosong (seperti menu bot Telegram Web setelah ditutup).

## [1.3.4] — 2026-12-31
- Mempertebal progress bar YouTube menjadi pill `9px`, menghilangkan kabut putih berlebih di Start Page, dan menjaga kontras tombol `Lainnya (N) »`.

## [1.3.3] — 2026-12-31
- Membersihkan background opak bawaan pada *inner wrapper* drawer YouTube dan meningkatkan transparansi Clear Mode pada drawer yang terbuka.

## [1.3.2] — 2026-12-31
- Beralih ke Chrome native `/_favicon/` API (izin `"favicon"`) agar ikon situs lokal/LAN ikut tampil.
- Membatasi gaya kaca drawer YouTube ketat pada `tp-yt-app-drawer[opened]` agar tidak bocor ke tepi video saat tertutup.

## [1.3.1] — 2026-12-31
- Memperbaiki aturan `[hidden] { display: none !important; }` pada menu overflow bookmark, merapikan scrollbar, dan memperkecil ubin Favorit.

## [1.3.0] — 2026-12-31
- Mengekstrak modul `src/content/site-adapters.js`, menambahkan menu dropdown **`Lainnya (N) »`** pada Bookmarks Bar, dan menampilkan favicon asli situs.

## [1.2.0] — 2026-12-31
- Menerapkan aturan Single-Layer Glass, menggaya `.ytp-chrome-bottom` native di YouTube tanpa pil duplikat, dan membatasi Gmail ke bilah pencarian serta dialog.

## [1.1.0] — 2026-12-31
- Memulihkan Bookmarks Bar asli Chrome (izin `"bookmarks"`) di Start Page dan memperkuat pantulan spekular Liquid Glass.

## [1.0.0] — 2026-12-31
- Rilis awal lengkap: fondasi MV3, token warna & penyimpanan, `Auto-Guard`, `Video Shell` dengan *Ambient Glow*, dan Start Page bergaya Safari dengan wallpaper Golden Gate Sunset & Night.
