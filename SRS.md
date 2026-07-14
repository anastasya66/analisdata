# Software Requirements Specification (SRS)
## Sistem Analisa Data Perusahaan

| Atribut | Keterangan |
|---|---|
| Nama Dokumen | Software Requirements Specification (SRS) |
| Nama Aplikasi | Sistem Analisa Data Perusahaan (SADA) |
| Versi Dokumen | 1.0 |
| Status | Draft Final |
| Platform | Web Application (Frontend-Only) |
| Target Deployment | Vercel |

---

## 1. Pendahuluan

### 1.1 Tujuan
Dokumen ini disusun untuk mendefinisikan kebutuhan perangkat lunak (*software requirements*) dari aplikasi **Sistem Analisa Data Perusahaan (SADA)**. Dokumen ini menjadi acuan bagi pengembang dalam membangun, menguji, dan memelihara aplikasi, serta menjadi acuan bagi pengguna/stakeholder untuk memahami cakupan fungsi yang disediakan sistem.

Tujuan utama aplikasi SADA adalah menyediakan sebuah *dashboard* analisa berbasis web yang memungkinkan pengguna mengunggah data aset dan jumlah kantor sejumlah perusahaan, kemudian secara otomatis mengolah data tersebut menjadi ringkasan metrik, visualisasi grafik, tabel interaktif, serta narasi *insight* (kesimpulan) tanpa memerlukan proses input manual atau perhitungan di luar sistem.

### 1.2 Ruang Lingkup (Scope)
Aplikasi SADA adalah aplikasi web yang berjalan sepenuhnya di sisi klien (*client-side*), tanpa server backend maupun basis data. Ruang lingkup aplikasi mencakup:

1. Impor data perusahaan dari berkas CSV atau Excel (.xlsx).
2. Pengolahan data secara otomatis: perhitungan pertumbuhan aset (*growth*) antar periode, kategorisasi pertumbuhan, dan kategorisasi ukuran kantor.
3. Penyajian ringkasan metrik agregat dalam bentuk kartu dashboard.
4. Penyajian data dalam tabel interaktif yang mendukung pencarian, penyaringan (filter), pengurutan (sorting), dan pagination.
5. Visualisasi data dalam bentuk grafik (tren, peringkat, distribusi wilayah, dan distribusi kategori kantor).
6. Penyajian daftar peringkat (Top 5) perusahaan dengan aset terbesar dan terkecil.
7. Pembuatan narasi *insight* otomatis berdasarkan hasil olahan data.
8. Ekspor data hasil analisis (termasuk kolom kalkulasi) ke format CSV dan Excel.

Aplikasi **tidak** mencakup: autentikasi pengguna, penyimpanan data permanen di server, kolaborasi multi-pengguna secara real-time, maupun integrasi ke sistem eksternal (ERP/API perusahaan).

---

## 2. Deskripsi Umum

### 2.1 Perspektif Produk
SADA merupakan aplikasi mandiri (*standalone*) berbasis web yang dibangun menggunakan HTML, CSS (Tailwind CSS), dan JavaScript murni (Vanilla ES6+). Aplikasi ini dirancang untuk dapat di-deploy sebagai situs statis (*static site*) di platform Vercel tanpa memerlukan proses build server-side maupun backend API.

### 2.2 Karakteristik Pengguna
| Jenis Pengguna | Deskripsi |
|---|---|
| Analis Bisnis / Finance | Mengunggah data bulanan aset perusahaan untuk mendapatkan insight cepat mengenai tren pertumbuhan. |
| Manajemen / Pengambil Keputusan | Melihat dashboard ringkasan dan grafik untuk mendukung pengambilan keputusan strategis. |
| Staf Operasional | Melakukan pencarian, penyaringan, dan pengunduhan data perusahaan tertentu untuk keperluan pelaporan. |

Pengguna diasumsikan memiliki pemahaman dasar mengenai istilah bisnis (aset, wilayah, kantor cabang) dan mampu mengoperasikan aplikasi berbasis web standar (unggah berkas, klik, ketik).

### 2.3 Batasan Sistem (Constraints)
1. **Web-based**: Aplikasi hanya dapat diakses melalui peramban (browser) modern yang mendukung JavaScript ES6+.
2. **Frontend-only / No-backend**: Seluruh logika pemrosesan data (parsing, kalkulasi, filtering, sorting) dijalankan sepenuhnya di sisi klien menggunakan JavaScript, tanpa server backend maupun basis data.
3. **Client-side processing**: Data yang diunggah pengguna diproses di memori peramban (*browser memory*) dan **tidak** dikirim maupun disimpan ke server manapun. Data akan hilang saat halaman dimuat ulang (*refresh*), kecuali diekspor oleh pengguna.
4. **Tanpa data awal (no seed data)**: Aplikasi tidak menyertakan data contoh/dummy apa pun. Seluruh visualisasi berada pada kondisi kosong hingga pengguna mengunggah berkas data.
5. **Struktur data tetap**: Format kolom berkas impor harus mengikuti struktur baku yang telah ditentukan (lihat Bagian 3.2).
6. **Kompatibilitas Deployment**: Struktur proyek harus statis (HTML/CSS/JS murni) agar kompatibel dengan Vercel sebagai static hosting, dengan path relatif antar berkas.

### 2.4 Asumsi dan Ketergantungan
- Aplikasi bergantung pada pustaka pihak ketiga yang dimuat melalui CDN: Tailwind CSS (styling), Chart.js (visualisasi grafik), dan SheetJS/xlsx (pembacaan & penulisan berkas Excel).
- Pengguna memiliki koneksi internet aktif agar pustaka CDN dapat dimuat.
- Berkas yang diunggah pengguna diasumsikan mengikuti struktur kolom yang telah ditentukan dalam dokumen ini.

---

## 3. Kebutuhan Fungsional (Functional Requirements)

### FR-01 — Impor Data (CSV/Excel)
- Sistem harus menyediakan tombol **Import** yang menerima berkas berformat `.csv` dan `.xlsx`.
- Sistem harus mem-parsing berkas CSV menggunakan mekanisme parsing bawaan JavaScript, dan berkas Excel menggunakan pustaka SheetJS.
- Struktur kolom yang diharapkan: `No`, `Perusahaan`, `Wilayah`, `Aset Bulan 10 2025`, `Aset Bulan 11 2025`, `Aset Bulan 12 2025`, `Jumlah Kantor`.
- Setelah berkas berhasil diproses, sistem harus otomatis memicu kalkulasi ulang seluruh metrik dan merender ulang seluruh komponen (dashboard, tabel, grafik, insight).
- Jika berkas baru diimpor menggantikan data sebelumnya, seluruh state (pencarian, filter, halaman, sorting) direset ke kondisi awal.
- Sistem harus menampilkan pesan kesalahan yang jelas apabila berkas gagal diproses (format tidak sesuai/rusak).

### FR-02 — Ekspor Data
- Sistem harus menyediakan tombol **Export** yang memungkinkan pengguna mengunduh data hasil analisis (data yang sedang aktif di tabel, termasuk kolom kalkulasi Growth Okt→Nov, Growth Nov→Des, Kategori Growth, dan Kategori Ukuran Kantor) ke dalam format `.csv` maupun `.xlsx`.
- Fitur ekspor hanya aktif apabila terdapat data yang telah diimpor.

### FR-03 — Dashboard Ringkasan (Cards)
Sistem harus menghitung dan menampilkan metrik agregat berikut secara otomatis setelah data diimpor:
1. Total Perusahaan.
2. Total Aset bulan Oktober 2025.
3. Total Aset bulan November 2025.
4. Total Aset bulan Desember 2025.
5. Total Jumlah Kantor.
6. Rata-rata Aset Perusahaan (Desember 2025).

### FR-04 — Tabel Data Interaktif
- Menampilkan seluruh kolom data mentah ditambah kolom hasil kalkulasi: Growth Okt→Nov, Growth Nov→Des, Kategori Growth, dan Kategori Ukuran Kantor.
- **Pencarian**: Input teks bebas untuk mencari berdasarkan nama perusahaan (*case-insensitive*, pencarian parsial).
- **Filter**: Dropdown filter wilayah yang opsinya terisi secara dinamis berdasarkan nilai unik kolom Wilayah dari data yang diimpor.
- **Sorting**: Mengklik header kolom akan mengurutkan data berdasarkan kolom tersebut secara ascending/descending (toggle).
- **Pagination**: Data dibatasi maksimal 10 baris per halaman, dilengkapi tombol navigasi Next/Prev dan indikator halaman saat ini.
- Kombinasi pencarian, filter, dan sorting harus dapat bekerja secara bersamaan sebelum data dipisah ke dalam halaman (pagination).

### FR-05 — Kalkulasi Pertumbuhan Aset (Growth) Otomatis
- Growth Okt→Nov = ((Aset Nov − Aset Okt) / Aset Okt) × 100%.
- Growth Nov→Des = ((Aset Des − Aset Nov) / Aset Nov) × 100%.
- Kategori Growth ditentukan berdasarkan nilai Growth Nov→Des:
  - `> 5%` → Sangat Baik
  - `2% – 5%` → Baik
  - `0% – 2%` → Stabil
  - `< 0%` → Menurun

### FR-06 — Segmentasi Ukuran Kantor
Sistem mengelompokkan setiap perusahaan berdasarkan Jumlah Kantor:
- `> 12` → Besar
- `7 – 12` → Menengah
- `< 7` → Kecil

### FR-07 — Peringkat (Top Ranking)
- Sistem menampilkan daftar Top 5 perusahaan dengan Aset Desember 2025 terbesar.
- Sistem menampilkan daftar Top 5 perusahaan dengan Aset Desember 2025 terkecil.

### FR-08 — Visualisasi Grafik Dinamis (Chart.js)
Sistem harus merender grafik berikut berdasarkan data yang aktif:
1. **Line Chart** — Tren total aset seluruh perusahaan per periode (Okt, Nov, Des).
2. **Bar Chart** — 10 perusahaan dengan aset terbesar (Desember).
3. **Doughnut Chart** — Distribusi jumlah perusahaan per wilayah.
4. **Pie Chart** — Distribusi kategori ukuran kantor (Besar/Menengah/Kecil).

Setiap kali data baru diimpor, instance grafik sebelumnya harus dihancurkan (*destroy*) terlebih dahulu sebelum grafik baru dirender, guna mencegah tumpang tindih maupun kebocoran memori.

### FR-09 — Narasi Insight Otomatis
Sistem menghasilkan narasi kesimpulan dalam bentuk teks yang mencakup, minimal:
- Jumlah total perusahaan yang dianalisis.
- Persentase kenaikan/penurunan total aset dari Oktober ke Desember.
- Wilayah dengan jumlah perusahaan terbanyak (wilayah dominan).
- Nama perusahaan dengan pertumbuhan (growth) tertinggi beserta nilainya.

### FR-10 — Manajemen Kondisi Kosong dan Loading
- **Empty State**: Ketika belum ada data (kondisi awal atau setelah kegagalan impor), seluruh komponen visual (dashboard, tabel, grafik, insight) menampilkan pesan: *"Belum ada data. Silakan import file CSV atau Excel terlebih dahulu."*
- **Loading State**: Saat berkas sedang diproses (parsing), sistem menampilkan indikator visual (spinner) yang jelas sehingga pengguna mengetahui proses sedang berlangsung.

---

## 4. Kebutuhan Non-Fungsional (Non-Functional Requirements)

### NFR-01 — Kinerja (Performance)
- Aplikasi harus dimuat secara cepat karena tidak memerlukan proses build kompleks maupun panggilan API eksternal untuk data.
- Proses parsing dan kalkulasi data untuk berkas dengan jumlah baris wajar (ratusan hingga ribuan baris) harus disertai *loading state* agar antarmuka tetap responsif dan tidak terlihat "hang".
- Rendering ulang tabel dan grafik harus efisien (tidak memicu render berulang yang tidak perlu).

### NFR-02 — Desain Antarmuka (Usability & UI)
- Antarmuka harus **responsive**, dapat digunakan dengan baik pada perangkat mobile maupun desktop.
- Menggunakan Tailwind CSS dengan tema korporat bernuansa **Slate/Blue**, konsisten pada seluruh komponen (kartu, tabel, grafik, tombol).
- Navigasi dan label menggunakan bahasa yang jelas dan konsisten (mengikuti aksi yang sama, contoh: tombol "Import" menghasilkan status "Data berhasil diimpor").

### NFR-03 — Keamanan Data (Data Security)
- Seluruh pemrosesan data dilakukan di sisi klien (browser). Data yang diunggah pengguna **tidak pernah dikirim ke server manapun** dan tidak disimpan secara permanen, sehingga risiko kebocoran data ke pihak ketiga diminimalkan.
- Data hilang secara otomatis ketika halaman ditutup atau dimuat ulang, kecuali diekspor secara eksplisit oleh pengguna.

### NFR-04 — Kompatibilitas Deployment (Vercel Ready)
- Struktur proyek berupa berkas statis (`index.html`, `style.css`, `app.js`, `chart.js`) yang saling terhubung menggunakan path relatif, sehingga dapat langsung di-deploy ke Vercel sebagai static site tanpa konfigurasi build tambahan.
- Seluruh dependensi pihak ketiga (Tailwind CSS, Chart.js, SheetJS) dimuat melalui CDN sehingga tidak memerlukan proses `npm install` maupun bundler.

### NFR-05 — Keterpeliharaan (Maintainability)
- Kode dipisahkan berdasarkan tanggung jawab masing-masing berkas (struktur, gaya, logika data, logika grafik) agar mudah dipahami dan dikembangkan lebih lanjut.

### NFR-06 — Kompatibilitas Peramban (Browser Compatibility)
- Aplikasi harus berjalan baik pada peramban modern (Chrome, Edge, Firefox, Safari versi terbaru) yang mendukung JavaScript ES6+ dan Fetch/FileReader API.

---

## 5. Struktur Data Impor

| Kolom | Tipe Data | Keterangan |
|---|---|---|
| No | Angka | Nomor urut baris |
| Perusahaan | Teks | Nama perusahaan |
| Wilayah | Teks | Wilayah operasional perusahaan |
| Aset Bulan 10 2025 | Angka | Total aset periode Oktober 2025 |
| Aset Bulan 11 2025 | Angka | Total aset periode November 2025 |
| Aset Bulan 12 2025 | Angka | Total aset periode Desember 2025 |
| Jumlah Kantor | Angka | Jumlah kantor/cabang perusahaan |

---

## 6. Lampiran — Daftar Berkas Proyek

| Berkas | Fungsi |
|---|---|
| `SRS.md` | Dokumen spesifikasi kebutuhan perangkat lunak |
| `index.html` | Struktur halaman & layout aplikasi |
| `style.css` | Kustomisasi gaya visual tambahan |
| `app.js` | Logika state data, import/export, filter, sort, pagination, insight |
| `chart.js` | Konfigurasi dan inisialisasi seluruh grafik (Chart.js) |

**Akhir Dokumen.**
