<picture><img src="docs/hero.svg" alt="BambooClip: simpan video, foto, Live Photo, dan suara dari TikTok" width="100%"></picture>

<picture><img src="docs/judul-fitur.svg" alt="Yang bisa dilakukan" width="100%"></picture>

<picture><img src="docs/fitur.svg" alt="Video: Empat pilihan: HD atau biasa, dengan atau tanpa watermark. Live Photo: Bergerak seperti aslinya. Simpan sebagai JPG, MP4, atau GIF. Suara: Coba slowed, sped up, atau bass boost. MP3 yang disimpan versi asli. Panda 3D: Dibuat dari kode, bisa diputar dan didandani." width="100%"></picture>

<picture><img src="docs/judul-alur.svg" alt="Cara kerjanya" width="100%"></picture>

<picture><img src="docs/alur.svg" alt="Tempel link: Link TikTok masuk ke halaman. Backend Rust: Membaca halaman TikTok langsung. Siapkan berkas: Semua dari TikTok. Hanya gerak Live Photo yang diambil dari tikwm. Simpan: Berkas dialirkan lewat /api/dl ke HP atau laptop." width="100%"></picture>

<picture><img src="docs/judul-jalan.svg" alt="Menjalankan" width="100%"></picture>

<picture><img src="docs/teks-butuh.svg" alt="Butuh Node.js dan Rust." width="100%"></picture>

<picture><img src="docs/cmd-dev.svg" alt="Pengembangan: cargo run --release --bin tikdl-server | npm install &amp;&amp; npm run dev" width="100%"></picture>

<picture><img src="docs/cmd-prod.svg" alt="Produksi lokal: npm run build | cargo run --release --bin tikdl-server" width="100%"></picture>

<picture><img src="docs/cmd-vercel.svg" alt="Vercel: vercel deploy --prod | npm run typecheck | node scripts/cek-live.mjs &lt;link&gt;" width="100%"></picture>

<picture><img src="docs/judul-folder.svg" alt="Isi proyek" width="100%"></picture>

<picture><img src="docs/folder.svg" alt="src/ Antarmuka React; src/result/ Player, carousel, caption; src/panda/ Panda 3D three.js; backend/ Server Rust (axum); api/ Pintu masuk Vercel; scripts/ Bake, prerender, cek Live; public/ Ikon dan gambar" width="100%"></picture>

<picture><img src="docs/teks-warna.svg" alt="Warna antarmuka ada di bagian atas src/base.css. Frontend memakai TypeScript 7, dan panda dibuat dari kode di src/panda/ tanpa file model." width="100%"></picture>

<picture><img src="docs/judul-faq.svg" alt="Pertanyaan umum" width="100%"></picture>

<picture><img src="docs/teks-ketuk.svg" alt="Ketuk pertanyaan untuk membuka jawabannya." width="100%"></picture>

<details>
<summary><picture><img src="docs/faq-1.svg" alt="Apakah berbayar?" width="100%"></picture></summary>
<br>
<picture><img src="docs/faq-1-jawab.svg" alt="Tidak. Gratis dan tidak perlu akun." width="100%"></picture>
</details>

<details>
<summary><picture><img src="docs/faq-2.svg" alt="File tersimpan di mana?" width="100%"></picture></summary>
<br>
<picture><img src="docs/faq-2-jawab.svg" alt="Di folder Unduhan browser. Di iPhone, buka aplikasi File." width="100%"></picture>
</details>

<details>
<summary><picture><img src="docs/faq-3.svg" alt="Kenapa link saya tidak bisa?" width="100%"></picture></summary>
<br>
<picture><img src="docs/faq-3-jawab.svg" alt="Postingannya mungkin privat atau sudah dihapus. Pastikan masih bisa dibuka, lalu salin ulang link dari menu Bagikan di TikTok." width="100%"></picture>
</details>

<details>
<summary><picture><img src="docs/faq-4.svg" alt="Kenapa Live Photo tidak bergerak?" width="100%"></picture></summary>
<br>
<picture><img src="docs/faq-4-jawab.svg" alt="Video geraknya diambil dari tikwm, sekitar 3 detik. Kalau tikwm sedang sibuk, coba tempel link lagi beberapa saat kemudian." width="100%"></picture>
</details>

<details>
<summary><picture><img src="docs/faq-5.svg" alt="Kenapa opsi Watermark mati?" width="100%"></picture></summary>
<br>
<picture><img src="docs/faq-5-jawab.svg" alt="File ber-watermark hanya diambil dari TikTok. Kalau TikTok tidak memberikannya, opsi itu tidak tersedia." width="100%"></picture>
</details>

<details>
<summary><picture><img src="docs/faq-6.svg" alt="Apa arti pilihan HD?" width="100%"></picture></summary>
<br>
<picture><img src="docs/faq-6-jawab.svg" alt="Hasilnya minimal 1080p. Kalau file asli lebih kecil, resolusinya dinaikkan di perangkatmu. Detail baru tidak bertambah." width="100%"></picture>
</details>

<details>
<summary><picture><img src="docs/faq-7.svg" alt="Boleh diunggah ulang?" width="100%"></picture></summary>
<br>
<picture><img src="docs/faq-7-jawab.svg" alt="Videonya tetap milik pembuatnya. Minta izin dulu sebelum mengunggahnya lagi." width="100%"></picture>
</details>

<a href="LICENSE"><picture><img src="docs/teks-kredit.svg" alt="Backend berasal dari proyek Wittens (MIT, ketuk untuk membaca LICENSE)." width="100%"></picture></a>
