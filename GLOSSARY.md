# Golden Gate Chrome Theme — Domain Glossary

Bahasa baku proyek ekstensi Chrome Windows yang menghadirkan antarmuka macOS 27 Golden Gate berbasis Liquid Glass hingga ke dalam halaman web, pemutar video, dan halaman New Tab.

## Appearance & Glass Language

**Golden Gate Theme**:
Bahasa visual utama yang mengadaptasi estetika **macOS 27 Golden Gate** ke dalam ruang viewport Chrome Windows, mencakup mode **Appearance Mode**, **Liquid Glass**, **Wallpaper**, dan **Accent Color**.
_Avoid_: Skin, CSS pack, dark mode extension

**Appearance Mode**:
Status tampilan global (**Light**, **Dark**, atau **Auto** mengikuti sistem operasi) yang menentukan pasangan palet warna, tepian kaca, dan **Wallpaper** aktif.
_Avoid_: Night mode, theme toggle

**Liquid Glass**:
Gaya permukaan tembus pandang berlapis dengan keburaman latar, tepian luar sedikit lebih gelap untuk pemisahan bidang, dan *specular highlight* terang di sisi cahaya.
_Avoid_: Glassmorphism, blur effect, frosted overlay

**Clear Mode**:
Varian **Liquid Glass** bertransparansi maksimal yang mempertahankan kejernihan latar belakang di balik permukaan antarmuka.
_Avoid_: Ultra transparent, naked glass, translucent mode

**Accent Color**:
Warna interaktif utama untuk elemen aktif, fokus input, seleksi teks, dan penggeser video yang diturunkan secara otomatis dari **Wallpaper** aktif atau dipilih manual oleh pengguna.
_Avoid_: Primary color, highlight tint, brand color

## Website & Video Scope

**Global Glass Injection**:
Penerapan **Liquid Glass** secara menyeluruh ke elemen header, navbar, kartu, dan kontainer pada hampir seluruh situs web tanpa menunggu profil per situs.
_Avoid_: Universal reskin, forced CSS

**Domain Override**:
Pengecualian per domain yang menonaktifkan **Global Glass Injection** pada situs tertentu ketika tata letak atau keterbacaan terganggu.
_Avoid_: Whitelist, site block, ignore rule

**Auto-Guard**:
Mekanisme pengaman otomatis yang menambah opasitas/scrim dan membatasi intensitas keburaman saat kontras teks turun atau beban animasi meningkat, sambil tetap mempertahankan karakter **Clear Mode**.
_Avoid_: Fallback mode, performance hack, readability fix

**Video Shell**:
Lapisan antarmuka **Liquid Glass** di sekitar pemutar video yang menghadirkan sudut membulat, **Floating Pill Controller**, dan **Ambient Glow** tanpa memodifikasi piksel bingkai video.
_Avoid_: Video filter, cinema mode

**Floating Pill Controller**:
Bilah kontrol pemutar video berbentuk kapsul kaca melayang yang mengadopsi nuansa QuickTime/Safari untuk aksi putar, waktu, volume, dan layar penuh.
_Avoid_: Video bar, player HUD

**Ambient Glow**:
Pendaran warna halus di tepi luar **Video Shell** yang mengikuti nuansa warna tepi video tanpa menutupi atau mengubah warna isi video.
_Avoid_: Backlight, aura filter

## New Tab & Wallpaper

**Start Page**:
Halaman New Tab kustom yang mengintegrasikan **Wallpaper**, bilah pencarian ringkas, dan widget ala Safari Start Page dalam satu kanvas **Liquid Glass**.
_Avoid_: Dashboard, homepage

**Wallpaper**:
Latar visual dinamis yang terikat dengan **Appearance Mode** (**Golden Gate Sunset** untuk Light, **Golden Gate Night** untuk Dark) atau gambar kustom yang diunggah pengguna.
_Avoid_: Background image, backdrop
