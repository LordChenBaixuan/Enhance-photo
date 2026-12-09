# Enhance Photo

Aplikasi web untuk memperbaiki foto lama secara otomatis. Foto diproses langsung di browser pengguna: tidak dikirim ke server, tidak disimpan di database, dan gratis tanpa batas.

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
