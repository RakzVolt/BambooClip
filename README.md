# TikDL (React + TypeScript + three.js, backend Rust)

Frontend memakai TypeScript 7 (compiler native berbasis Go). Panda 3D dibuat langsung dari kode di `src/panda/`, tanpa file model. Cek tipe dijalankan terpisah dengan `npm run typecheck` agar build di Vercel lebih cepat.

Warna UI memakai palet hijau (#051F20 sampai #DAF1DE) dengan mode terang dan gelap. Token warnanya ada di bagian atas `src/base.css`; mode mengikuti setelan HP sampai tombol matahari/bulan ditekan.

Lokal:
- `cargo run --release --features server --bin wittens-server` (API di :3000)
- `npm install && npm run dev` (buka alamat dari Vite)

Produksi lokal: `npm run build`, lalu `cargo run --release --features server --bin wittens-server`, buka http://localhost:3000

Vercel: `vercel deploy --prod`. URL gambar OG/Twitter diisi otomatis (atau set `SITE_URL`).

Backend dari proyek Wittens (MIT, lihat LICENSE); tikwm.com dipakai sebagai cadangan.
