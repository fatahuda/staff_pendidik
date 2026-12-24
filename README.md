# Staff Pendidik (Fase 1)

Aplikasi manajemen staf dan pendidik multi-lembaga berbasis **HTML, CSS, JavaScript murni (PWA)** dengan backend **Google Apps Script + Google Sheets**.

## 1. Instalasi & Deploy

### A. Backend (Google Apps Script + Google Sheets)
1. Buat **Google Spreadsheet** baru (atau gunakan spreadsheet yang sudah ada).
2. Buka **Extensions > Apps Script**, lalu tempelkan seluruh isi `code.gs`.
3. Di editor Apps Script:
   - Jalankan `initPepper()` **sekali** untuk membuat `PEPPER` di **Project Settings > Script Properties**.
   - (Opsional) Jalankan `benchmarkHash()` untuk mengecek durasi iterasi HMAC-SHA256.
   - Jalankan `createInviteCode()` untuk membuat kode undangan sekali pakai bagi pendaftaran lembaga pertama.
4. Klik **Deploy > New deployment** (atau **Manage deployments > Edit** untuk update):
   - Type: **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
5. Salin URL Web App (`https://script.google.com/macros/s/.../exec`).

### B. Frontend (GitHub Pages / PWA)
1. Unggah seluruh file repositori ke GitHub (`index.html`, `manifest.json`, `sw.js`, `assets/...`).
2. Pastikan URL Web App sudah diatur di `assets/js/config.js` atau melalui kolom **URL Web App Google Apps Script** di halaman Login.
3. Aktifkan **GitHub Pages** pada branch `main` folder root `/`.
4. Setelah update file, pastikan `CACHE_NAME` di `sw.js` dinaikkan agar browser mengambil aset terbaru.

---

## 2. Struktur Sheet (Google Sheets)

Sheet baru ditambahkan otomatis oleh `ensureSchema_()` tanpa mengubah urutan kolom lama:

| Nama Sheet | Kolom |
|---|---|
| `institutions` | `institution_id`, `code`, `name`, `is_active`, `created_at` |
| `invites` | `invite_code`, `is_used`, `used_by_institution_id`, `created_at`, `used_at` |
| `users` | `user_id`, `institution_id`, `account_type`, `username`, `password_hash`, `salt`, `is_active`, `must_change_password`, `temp_password_expires_at`, `password_changed_at`, `recovery_code_hash`, `created_at` |
| `staff_profiles` | `profile_id`, `institution_id`, `user_id`, `full_name`, `birth_place`, `birth_date`, `gender`, `address`, `phone`, `email`, `tmt`, `education`, `employment_status`, `staff_number`, `admin_notes`, `updated_at` |
| `user_roles` | `id`, `institution_id`, `user_id`, `role_code`, `is_primary`, `is_active`, `assigned_at` |
| `sessions` | `token_hash`, `institution_id`, `user_id`, `expires_at`, `revoked`, `created_at` |
| `institution_settings` | `institution_id`, `institution_name`, `address`, `phone`, `academic_year`, `updated_at` |
| `audit_logs` | `audit_id`, `institution_id`, `actor_user_id`, `actor_username`, `action`, `target`, `metadata_json`, `created_at` |
| `institution_roles` *(baru)* | `institution_id`, `role_code`, `is_active`, `updated_at` |

---

## 3. Matriks Izin Fase 1

Rumus: `Akses = Permission AND Scope AND Tenant`

| Tindakan | SERVER | KEPALA SEKOLAH | Peran Lain |
|---|---|---|---|
| Buat/nonaktifkan akun, atur peran | Ya | Tidak | Tidak |
| Transfer peran (`transfer_role`) | Ya | Tidak | Tidak |
| Aktivasi/nonaktifkan peran lembaga | Ya | Tidak | Tidak |
| Lihat direktori (nama, jabatan) | Ya | Ya | Ya |
| Lihat data pribadi lengkap staf | Ya | Ya | Milik sendiri |
| Ubah data kepegawaian staf | Ya | Tidak | Tidak |
| Ubah profil kontak sendiri | Ya | Ya | Ya |
| Ubah pengaturan lembaga | Ya | Tidak | Tidak |
| Lihat audit log | Ya | Tidak | Tidak |

---

## 4. Pemulihan Akun SERVER

1. Setiap pendaftaran lembaga menghasilkan **kode pemulihan sekali pakai** (`RCV-...`) yang disimpan sebagai hash v2 di `users.recovery_code_hash` dengan salt independen `recovery:<user_id>`.
2. Jika lupa password, buka tab **Pemulihan SERVER** di halaman Login, masukkan Kode Lembaga, Username, Kode Pemulihan, dan Password Baru.
3. Setelah berhasil, semua sesi lama dicabut dan kode pemulihan otomatis dirotasi menjadi kode baru (ditampilkan sekali).
4. Akun `SERVER` yang sedang login juga dapat membuat ulang kode pemulihan melalui menu **Profil > Kode Pemulihan SERVER** (wajib memasukkan password saat ini).

---

## 5. Langkah Uji Manual

1. **Aktivasi Peran per Lembaga**
   - Login sebagai `SERVER` → buka **Jabatan & Peran** → gulir ke **Aktivasi Peran per Lembaga**.
   - Pastikan peran `SERVER` bertuliskan *Dilindungi* dan tidak bisa dinonaktifkan.
   - Pastikan peran yang masih dipegang staf tidak bisa dinonaktifkan.
   - Nonaktifkan salah satu peran yang kosong (pemegang `0`), lalu coba tambahkan peran tersebut ke staf → backend harus menolak.
   - Aktifkan kembali peran tersebut.
2. **Distribusi Jumlah Staf per Peran di Dashboard**
   - Buka **Dashboard** → periksa panel **Distribusi Jumlah Staf per Peran**.
   - Pastikan angka sesuai jumlah staf unik pemegang tiap peran, termasuk peran yang dinonaktifkan berlabel *Nonaktif*.
3. **Transfer Peran (`transfer_role`)**
   - Di **Jabatan & Peran** → bagian **Transfer Peran (Satu Aksi Atomik)**.
   - Pindahkan peran dari Staf A ke Staf B → pastikan berpindah dalam satu aksi dan tercatat `TRANSFER_ROLE` di **Audit Log**.
   - Coba pindahkan peran ke staf yang sudah memilikinya → harus ditolak (duplikat).
   - Coba pindahkan peran `SERVER` terakhir ke akun nonaktif → harus ditolak.
4. **Ikon PWA & Manifest**
   - Buka DevTools → **Application > Manifest**.
   - Pastikan 4 ikon PNG (`192x192`, `512x512`, `maskable 192x192`, `maskable 512x512`) termuat tanpa error.
   - Pastikan **Service Worker** menggunakan cache `staff-pendidik-fase1-v12`.
