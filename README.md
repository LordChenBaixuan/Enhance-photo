# FotoPulih

Aplikasi web untuk memperbaiki foto lama secara otomatis. Foto diproses langsung di browser pengguna: tidak dikirim ke server, tidak disimpan di database, dan gratis tanpa batas.

## Isi folder

```
fotopulih/
├── index.html          ← file siap online (semua sudah digabung jadi satu)
├── README.md
└── src/                ← sumber untuk diedit
    ├── index.src.html  ← tampilan (HTML + CSS + JavaScript halaman)
    ├── engine.js       ← mesin perbaikan foto (analisis + koreksi)
    ├── Huxtable.otf    ← font judul (lisensi CC0)
    ├── contoh.jpg      ← foto contoh yang tampil saat halaman dibuka
    └── build.py        ← penggabung semua file di atas menjadi index.html
```

Untuk dipakai atau di-online-kan, cukup `index.html`. Folder `src` hanya dibutuhkan kalau kamu mau mengubah sesuatu.

## Mencoba di komputer

Klik dua kali `index.html`, maka halaman terbuka di browser dan langsung bisa dipakai. Tidak perlu install apa pun.

## Online gratis dengan GitHub Pages

1. Buat repository baru di GitHub, misalnya `fotopulih` (pilih **Public**).
2. Unggah `index.html` (boleh sekalian folder `src` dan `README.md`) lewat tombol **Add file → Upload files**, lalu **Commit changes**.
3. Buka **Settings → Pages**. Di bagian **Branch**, pilih `main` dan folder `/ (root)`, lalu **Save**.
4. Tunggu 1–2 menit. Alamatnya akan muncul di halaman yang sama, bentuknya `https://namakamu.github.io/fotopulih/`.

Cara lain yang juga gratis: seret folder `fotopulih` ke https://app.netlify.com/drop.

## Mengubah aplikasi

1. Edit file di folder `src`:
   - teks, warna, atau tata letak ada di `index.src.html` (warna utama di baris `:root{...}`),
   - aturan perbaikan foto ada di `engine.js` (fungsi `fpEnhance`),
   - foto contoh bisa diganti dengan `contoh.jpg` lain.
2. Dari dalam folder `src`, jalankan:
   ```
   python build.py
   ```
3. `index.html` di folder utama akan diperbarui. Unggah ulang file itu ke GitHub.

## Cara kerja mesin perbaikan

Setiap aspek dari prompt "professional photo editor" dicek, dan yang diperbaiki hanya yang memang bermasalah:

| Aspek | Yang dicek | Perbaikan |
|---|---|---|
| Pencahayaan & kontras | rentang nada pudar atau datar | level hitam/putih direntangkan, kontras ditambah sedikit |
| Eksposur | nada tengah terlalu gelap atau terang | dicerahkan atau digelapkan (latar gelap yang disengaja dibiarkan) |
| White balance | rona kuning, biru, merah, atau sepia | warna dinetralkan, sepia hanya sebagian |
| Bayangan / highlight | detail tenggelam atau hampir putih | detail diangkat atau diturunkan |
| Warna | kusam atau terlalu menyala | saturasi disesuaikan secara halus |
| Ketajaman | tepi kurang tegas, ada noise atau tidak | dipertajam dengan ambang agar butiran tidak ikut tajam |
| Kedalaman | kontras lokal rendah | kontras lokal ditambah sedikit |
| Komposisi & elemen pengganggu | — | tidak diubah (butuh AI generatif) |
| Wajah, tubuh & tekstur | — | tidak pernah diubah |

Foto yang lebih besar dari 2800 px di sisi terpanjang diperkecil dulu sebelum diproses, supaya tetap lancar di HP.
