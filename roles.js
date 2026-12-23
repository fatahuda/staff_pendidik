window.SP_ROLES = [
  { code: 'SERVER', label: 'SERVER', group: 'Teknis', desc: 'Administrator teknis lembaga dan pengelola akun.' },
  { code: 'KEPALA_SEKOLAH', label: 'KEPALA SEKOLAH / KEPALA MADRASAH', group: 'Pimpinan', desc: 'Pimpinan operasional lembaga.' },
  { code: 'WAKA_KURIKULUM', label: 'WAKA KURIKULUM', group: 'Akademik', desc: 'Pengelolaan bidang kurikulum dan pembelajaran.' },
  { code: 'WAKA_KESISWAAN', label: 'WAKA KESISWAAN', group: 'Kesiswaan', desc: 'Pengelolaan bidang kesiswaan.' },
  { code: 'WAKA_HUMAS', label: 'WAKA HUMAS', group: 'Humas', desc: 'Hubungan masyarakat dan komunikasi eksternal.' },
  { code: 'WAKA_SARPRAS', label: 'WAKA SARPRAS', group: 'Sarpras', desc: 'Sarana, prasarana, dan inventaris.' },
  { code: 'BENDAHARA', label: 'BENDAHARA', group: 'Keuangan', desc: 'Administrasi keuangan lembaga.' },
  { code: 'BK', label: 'BK', group: 'Kesiswaan', desc: 'Layanan bimbingan dan konseling.' },
  { code: 'WALI_KELAS', label: 'WALI KELAS', group: 'Akademik', desc: 'Pengelolaan kelas yang menjadi tanggung jawabnya.' },
  { code: 'GURU_MAPEL', label: 'GURU MAPEL', group: 'Akademik', desc: 'Kegiatan pembelajaran sesuai mata pelajaran.' },
  { code: 'TU', label: 'TU', group: 'Administrasi', desc: 'Administrasi tata usaha.' },
  { code: 'STAF_KANTIN', label: 'STAF KANTIN', group: 'Operasional', desc: 'Operasional kantin.' },
  { code: 'STAF_KEBUN', label: 'STAF KEBUN', group: 'Operasional', desc: 'Operasional kebun dan lingkungan.' },
  { code: 'KEPALA_PERPUSTAKAAN', label: 'KEPALA PERPUSTAKAAN', group: 'Perpustakaan', desc: 'Pengelolaan perpustakaan.' },
  { code: 'PUSTAKAWAN', label: 'PUSTAKAWAN', group: 'Perpustakaan', desc: 'Layanan dan koleksi perpustakaan.' },
  { code: 'KEPALA_LABORATORIUM', label: 'KEPALA LABORATORIUM', group: 'Laboratorium', desc: 'Pengelolaan laboratorium.' },
  { code: 'LABORAN', label: 'LABORAN', group: 'Laboratorium', desc: 'Alat, bahan, dan layanan praktikum.' },
  { code: 'OPERATOR_SEKOLAH', label: 'OPERATOR SEKOLAH (OPS)', group: 'Administrasi', desc: 'Data pokok dan pelaporan sekolah.' },
  { code: 'PEMBINA_EKSTRAKURIKULER', label: 'PEMBINA EKSTRAKURIKULER', group: 'Kesiswaan', desc: 'Pembinaan ekskul yang ditugaskan.' },
  { code: 'SATPAM', label: 'SATPAM / PETUGAS KEAMANAN', group: 'Keamanan', desc: 'Keamanan lingkungan sekolah.' },
  { code: 'GURU_PIKET', label: 'GURU PIKET', group: 'Operasional', desc: 'Tugas piket sesuai jadwal.' },
  { code: 'PETUGAS_KEBERSIHAN', label: 'PETUGAS KEBERSIHAN', group: 'Operasional', desc: 'Kebersihan ruang kelas, kantor, dan toilet.' },
  { code: 'PETUGAS_UKS', label: 'PETUGAS UKS / TENAGA KESEHATAN', group: 'Kesehatan', desc: 'Layanan kesehatan sekolah.' },
  { code: 'STAF_KOPERASI', label: 'STAF KOPERASI / TOKO SEKOLAH', group: 'Usaha', desc: 'Unit usaha koperasi dan toko sekolah.' }
];

window.SP_ROLE_MAP = Object.fromEntries(window.SP_ROLES.map(r => [r.code, r]));
