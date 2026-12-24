(function () {
  const state = {
    session: null,
    staffList: [],
    institutionRoles: [],
    currentPage: 'dashboard',
    serverConfirmResolver: null
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateShort(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('id-ID', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function toDDMMYYYY(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    if (/^\d{2}-\d{2}-\d{4}$/.test(s)) return s;
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    return s;
  }

  function toInputDate(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
    const m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    return '';
  }

  function toast(msg, type = 'ok') {
    const div = document.createElement('div');
    div.className = 'alert ' + (type === 'err' ? 'alert-err' : type === 'info' ? 'alert-info' : 'alert-ok');
    div.textContent = msg;
    $('toastArea').appendChild(div);
    setTimeout(() => div.remove(), 4500);
  }

  function showSecret(title, value) {
    $('secretTitle').textContent = title;
    $('secretValue').textContent = value;
    $('secretModal').classList.remove('hidden');
  }

  function requestServerConfirmation({ title, message, roles = [] }) {
    if (state.serverConfirmResolver) {
      state.serverConfirmResolver(false);
      state.serverConfirmResolver = null;
    }
    $('confirmServerTitle').textContent = title || 'Konfirmasi Pemberian Peran SERVER';
    $('confirmServerDesc').textContent = message || 'Peran SERVER memiliki akses administratif penuh di lembaga ini.';
    $('confirmServerRoles').innerHTML = roles.map(r => {
      const label = (window.SP_ROLE_MAP && window.SP_ROLE_MAP[r] && window.SP_ROLE_MAP[r].label) || r;
      return `<span class="badge ${r === 'SERVER' ? 'badge-warn' : ''}">${escapeHtml(label)}</span>`;
    }).join('');
    $('confirmServerModal').classList.remove('hidden');

    return new Promise((resolve) => {
      state.serverConfirmResolver = resolve;
    });
  }

  function settleServerConfirmation(confirmed) {
    $('confirmServerModal').classList.add('hidden');
    const resolver = state.serverConfirmResolver;
    state.serverConfirmResolver = null;
    if (resolver) resolver(Boolean(confirmed));
  }

  function setFormLoading(form, isLoading, loadingText = 'Memproses...') {
    if (!form) return;
    const btn = form.querySelector('button[type="submit"]');
    if (!btn) return;
    if (isLoading) {
      if (!btn.dataset.origText) btn.dataset.origText = btn.textContent;
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner spinner-sm"></span> ${escapeHtml(loadingText)}`;
    } else {
      btn.disabled = false;
      btn.textContent = btn.dataset.origText || btn.textContent;
    }
  }

  function renderLoadingHtml(text = 'Memuat data...') {
    return `<div class="state-box state-loading"><span class="spinner"></span><div>${escapeHtml(text)}</div></div>`;
  }

  function renderEmptyHtml(title, desc = '') {
    return `
      <div class="state-box state-empty">
        <div class="state-title">${escapeHtml(title)}</div>
        ${desc ? `<div class="muted">${escapeHtml(desc)}</div>` : ''}
      </div>
    `;
  }

  function renderErrorHtml(msg, retryId = '') {
    return `
      <div class="state-box state-error">
        <div class="state-title">Gagal Memuat Data</div>
        <div class="muted">${escapeHtml(msg || 'Terjadi kesalahan saat menghubungi server.')}</div>
        ${retryId ? `<button class="btn btn-outline btn-sm" id="${escapeHtml(retryId)}" type="button" style="margin-top:8px;">Coba Lagi</button>` : ''}
      </div>
    `;
  }

  function bindRetry(id, fn) {
    const btn = $(id);
    if (btn) btn.onclick = fn;
  }

  function hasRole(roleCode) {
    return !!(state.session && Array.isArray(state.session.roles) && state.session.roles.includes(roleCode));
  }

  function buildRoleSelectsAndPickers() {
    const optionsHtml = window.SP_ROLES.map(r => `<option value="${escapeHtml(r.code)}">${escapeHtml(r.label)}</option>`).join('');
    $('primaryRoleSelect').innerHTML = `<option value="">-- pilih peran --</option>` + optionsHtml;
    $('primaryRoleSelect').value = '';
    $('rolePrimarySelect').innerHTML = optionsHtml;

    const pickerHtml = window.SP_ROLES.map(r => `
      <label><input type="checkbox" value="${escapeHtml(r.code)}" /> <span>${escapeHtml(r.label)}</span></label>
    `).join('');
    $('extraRolesPicker').innerHTML = pickerHtml;
    $('manageRolesPicker').innerHTML = pickerHtml;
  }

  function resetCreateStaffForm(form) {
    form.reset();
    $('primaryRoleSelect').value = '';
    $('extraRolesPicker').querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.checked = false;
    });
  }

  function syncRolePickerToUser(userId) {
    const u = state.staffList.find(x => x.user_id === userId);
    if (!u) return;
    $('rolePrimarySelect').value = u.primary_role || 'GURU_MAPEL';
    const set = new Set(u.roles || []);
    $('manageRolesPicker').querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.checked = set.has(cb.value);
    });
  }

  function syncTransferRolesToFromUser() {
    const fromId = $('transferFromUser').value;
    const u = state.staffList.find(x => x.user_id === fromId);
    const sel = $('transferRoleCode');
    if (!u || !u.roles || !u.roles.length) {
      sel.innerHTML = '<option value="">Tidak ada peran aktif</option>';
      return;
    }
    sel.innerHTML = u.roles.map(rc => {
      const label = (window.SP_ROLE_MAP[rc] && window.SP_ROLE_MAP[rc].label) || rc;
      return `<option value="${escapeHtml(rc)}">${escapeHtml(label)}</option>`;
    }).join('');
  }

  function getAllowedPages() {
    const isServer = hasRole('SERVER');
    const pages = [
      { id: 'dashboard', label: 'Dashboard' },
      { id: 'staff', label: 'Guru & Staf' }
    ];
    if (isServer) {
      pages.push({ id: 'roles', label: 'Jabatan & Peran' });
      pages.push({ id: 'settings', label: 'Pengaturan' });
      pages.push({ id: 'audit', label: 'Audit Log' });
    }
    pages.push({ id: 'permissions', label: 'Matriks Izin' });
    pages.push({ id: 'profile', label: 'Profil' });
    return pages;
  }

  function closeMoreNav() {
    $('moreNavBackdrop').classList.add('hidden');
    $('moreNavSheet').classList.add('hidden');
  }

  function openMoreNav() {
    $('moreNavBackdrop').classList.remove('hidden');
    $('moreNavSheet').classList.remove('hidden');
  }

  function renderNavigation() {
    const pages = getAllowedPages();
    $('sidebarNav').innerHTML = pages.map(p =>
      `<button class="nav-btn ${state.currentPage === p.id ? 'active' : ''}" data-page="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
    ).join('');

    const primaryMobilePages = pages.slice(0, 4);
    const overflowPages = pages.slice(4);
    const isOverflowActive = overflowPages.some(p => p.id === state.currentPage);

    $('bottomNav').innerHTML =
      primaryMobilePages.map(p =>
        `<button class="${state.currentPage === p.id ? 'active' : ''}" data-page="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
      ).join('') +
      `<button type="button" data-open-more="1" class="${isOverflowActive ? 'active' : ''}">Lainnya</button>`;

    $('moreNavList').innerHTML = overflowPages.map(p =>
      `<button type="button" class="${state.currentPage === p.id ? 'active' : ''}" data-page="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
    ).join('');

    document.querySelectorAll('[data-page]').forEach(btn => {
      btn.onclick = () => {
        closeMoreNav();
        switchPage(btn.dataset.page);
      };
    });

    const moreBtn = $('bottomNav').querySelector('[data-open-more="1"]');
    if (moreBtn) {
      moreBtn.onclick = () => {
        const isOpen = !$('moreNavSheet').classList.contains('hidden');
        if (isOpen) closeMoreNav();
        else openMoreNav();
      };
    }
  }

  async function switchPage(pageId) {
    state.currentPage = pageId;
    document.querySelectorAll('.page').forEach(el => el.classList.add('hidden'));
    const target = $('page-' + pageId);
    if (target) target.classList.remove('hidden');
    renderNavigation();

    if (pageId === 'dashboard') await loadDashboard();
    if (pageId === 'staff') await loadStaff();
    if (pageId === 'roles') await loadRolesPage();
    if (pageId === 'settings') await loadSettings();
    if (pageId === 'audit') await loadAudit();
    if (pageId === 'profile') fillProfileForm();
  }

  function updateHeaderInstitution() {
    const s = state.session;
    if (!s) return;
    const instTitle = `Staff Pendidik ${s.institution_name}`;
    $('sidebarInstitution').textContent = instTitle;
    $('headerInstitution').textContent = instTitle;
    $('headerUserMeta').textContent = `${s.full_name} (@${s.username}) • Kode: ${s.institution_code}`;
  }

  function applySessionUI() {
    const s = state.session;
    updateHeaderInstitution();
    $('headerRoleBadges').innerHTML = (s.roles || []).map(r => {
      const label = (window.SP_ROLE_MAP[r] && window.SP_ROLE_MAP[r].label) || r;
      return `<span class="badge">${escapeHtml(label)}</span>`;
    }).join('');

    $('createStaffCard').classList.toggle('hidden', !hasRole('SERVER'));
    $('recoveryCodeCard').classList.toggle('hidden', !hasRole('SERVER'));
    $('authView').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    closeMoreNav();

    if (s.must_change_password) {
      $('forcePassModal').classList.remove('hidden');
      return;
    }

    $('forcePassModal').classList.add('hidden');
    switchPage('dashboard');
  }

  async function loadDashboard() {
    const auditBox = $('recentAuditBox');
    const distBox = $('roleDistributionBox');
    $('statTotalStaff').textContent = '…';
    $('statActiveUsers').textContent = '…';
    $('statInactiveUsers').textContent = '…';
    $('statRolesUsed').textContent = '…';
    distBox.innerHTML = renderLoadingHtml('Memuat distribusi peran...');
    auditBox.innerHTML = renderLoadingHtml('Memuat ringkasan dashboard...');

    try {
      const data = await window.SP_API.call('dashboard_summary');
      $('statTotalStaff').textContent = data.total_staff ?? 0;
      $('statActiveUsers').textContent = data.active_users ?? 0;
      $('statInactiveUsers').textContent = data.inactive_users ?? 0;
      $('statRolesUsed').textContent = data.roles_in_use ?? 0;

      const rolesText = (state.session.roles || [])
        .map(r => (window.SP_ROLE_MAP[r] ? window.SP_ROLE_MAP[r].label : r))
        .join(', ');
      $('aggregatedMenuInfo').textContent = `Agregasi peran aktif Anda: ${rolesText || '-'}`;

      const dist = data.role_distribution || [];
      if (!dist.length) {
        distBox.innerHTML = renderEmptyHtml('Belum Ada Data Distribusi', 'Data peran akan tampil di sini.');
      } else {
        const maxCount = Math.max(1, ...dist.map(d => d.count || 0));
        distBox.innerHTML = dist.map(d => {
          const info = window.SP_ROLE_MAP[d.role_code] || { label: d.role_code };
          const pct = Math.round(((d.count || 0) / maxCount) * 100);
          return `
            <div class="dist-item ${d.is_active ? '' : 'dist-off'}">
              <div class="dist-head">
                <span>${escapeHtml(info.label)}${d.is_active ? '' : ' <span class="badge badge-off">Nonaktif</span>'}</span>
                <span class="dist-count">${escapeHtml(d.count || 0)}</span>
              </div>
              <div class="dist-bar-bg"><div class="dist-bar-fill" style="width:${pct}%"></div></div>
            </div>
          `;
        }).join('');
      }

      if (!hasRole('SERVER')) {
        auditBox.innerHTML = renderEmptyHtml('Akses Terbatas', 'Audit log hanya dapat diakses oleh akun SERVER.');
        return;
      }
      const logs = data.recent_audit || [];
      if (!logs.length) {
        auditBox.innerHTML = renderEmptyHtml('Belum Ada Aktivitas', 'Aktivitas login, perubahan peran, dan pengaturan akan muncul di sini.');
        return;
      }
      auditBox.innerHTML = logs.map(l =>
        `<div style="padding:6px 0;border-bottom:1px solid #f1f5f9;"><strong>${escapeHtml(l.action)}</strong> — ${escapeHtml(l.target || '-')} <span class="muted">(${escapeHtml(formatDateShort(l.created_at))})</span></div>`
      ).join('');
    } catch (err) {
      $('statTotalStaff').textContent = '-';
      $('statActiveUsers').textContent = '-';
      $('statInactiveUsers').textContent = '-';
      $('statRolesUsed').textContent = '-';
      distBox.innerHTML = renderErrorHtml(err.message, 'retryDashboardDistBtn');
      auditBox.innerHTML = renderErrorHtml(err.message, 'retryDashboardBtn');
      bindRetry('retryDashboardBtn', loadDashboard);
      bindRetry('retryDashboardDistBtn', loadDashboard);
    }
  }

  async function loadStaff() {
    const thead = $('staffTableHead');
    const tbody = $('staffTableBody');
    const isServer = hasRole('SERVER');
    const canSeeFull = isServer || hasRole('KEPALA_SEKOLAH');
    const colCount = canSeeFull ? 5 : 2;

    if (canSeeFull) {
      thead.innerHTML = `
        <tr>
          <th>Nama / Username</th>
          <th>Kepegawaian</th>
          <th>Peran Aktif</th>
          <th>Status & Aktivasi</th>
          <th>Aksi</th>
        </tr>
      `;
    } else {
      thead.innerHTML = `
        <tr>
          <th>Nama</th>
          <th>Peran Aktif</th>
        </tr>
      `;
    }

    tbody.innerHTML = `<tr><td colspan="${colCount}">${renderLoadingHtml('Memuat direktori guru & staf...')}</td></tr>`;

    try {
      const list = await window.SP_API.call('list_staff');
      state.staffList = list || [];
      if (!state.staffList.length) {
        tbody.innerHTML = `<tr><td colspan="${colCount}">${renderEmptyHtml('Belum Ada Data Staf', 'Tambahkan guru atau staf baru melalui formulir di atas.')}</td></tr>`;
        return;
      }

      tbody.innerHTML = state.staffList.map(u => {
        const roleBadges = (u.roles || []).map(r => `<span class="badge">${escapeHtml(r)}</span>`).join('');

        if (!canSeeFull) {
          const usernameLine = Object.prototype.hasOwnProperty.call(u, 'username') && u.username
            ? `<div class="muted">@${escapeHtml(u.username)}</div>`
            : '';
          return `
            <tr>
              <td><strong>${escapeHtml(u.full_name)}</strong>${usernameLine}</td>
              <td>${roleBadges}</td>
            </tr>
          `;
        }

        const hasActiveField = Object.prototype.hasOwnProperty.call(u, 'is_active');
        const statusBadge = hasActiveField
          ? (u.is_active ? '<span class="badge">Aktif</span>' : '<span class="badge badge-off">Nonaktif</span>')
          : '';
        const tempNote = (Object.prototype.hasOwnProperty.call(u, 'must_change_password') && u.must_change_password)
          ? '<div class="badge badge-warn">Wajib ganti password</div>'
          : '';
        const actions = isServer ? `
          <button class="btn btn-outline btn-sm" data-edit-user="${escapeHtml(u.user_id)}">Edit</button>
          <button class="btn btn-outline btn-sm" data-toggle-user="${escapeHtml(u.user_id)}" data-active="${u.is_active ? '0' : '1'}">${u.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
          <button class="btn btn-outline btn-sm" data-reset-user="${escapeHtml(u.user_id)}">Reset Pass</button>
        ` : '<span class="muted">-</span>';
        return `
          <tr>
            <td><strong>${escapeHtml(u.full_name)}</strong><div class="muted">@${escapeHtml(u.username || '')}</div></td>
            <td>${escapeHtml(u.employment_status || '-')}<div class="muted">${escapeHtml(u.education || '')}</div></td>
            <td>${roleBadges}</td>
            <td>${statusBadge}${tempNote}</td>
            <td>${actions}</td>
          </tr>
        `;
      }).join('');

      if (!isServer) return;

      tbody.querySelectorAll('[data-edit-user]').forEach(btn => {
        btn.onclick = () => {
          const u = state.staffList.find(x => x.user_id === btn.dataset.editUser);
          if (!u) return;
          const f = $('editStaffForm');
          f.target_user_id.value = u.user_id;
          f.full_name.value = u.full_name || '';
          f.birth_place.value = u.birth_place || '';
          f.birth_date.value = toInputDate(u.birth_date);
          f.gender.value = u.gender || '';
          f.phone.value = u.phone || '';
          f.email.value = u.email || '';
          f.address.value = u.address || '';
          f.tmt.value = toInputDate(u.tmt);
          f.education.value = u.education || '';
          f.employment_status.value = u.employment_status || '';
          f.staff_number.value = u.staff_number || '';
          f.admin_notes.value = u.admin_notes || '';
          $('editStaffModal').classList.remove('hidden');
        };
      });

      tbody.querySelectorAll('[data-toggle-user]').forEach(btn => {
        btn.onclick = async () => {
          btn.disabled = true;
          try {
            await window.SP_API.call('toggle_user_status', {
              target_user_id: btn.dataset.toggleUser,
              is_active: btn.dataset.active === '1'
            });
            toast('Status akun diperbarui.');
            state.staffList = [];
            loadStaff();
          } catch (err) {
            btn.disabled = false;
            toast(err.message, 'err');
          }
        };
      });

      tbody.querySelectorAll('[data-reset-user]').forEach(btn => {
        btn.onclick = async () => {
          btn.disabled = true;
          try {
            const res = await window.SP_API.call('reset_staff_password', {
              target_user_id: btn.dataset.resetUser
            });
            toast('Password sementara baru dibuat (berlaku 7 hari).');
            showSecret('Password Sementara Baru (Berlaku 7 Hari)', res.temp_password);
            state.staffList = [];
            loadStaff();
          } catch (err) {
            btn.disabled = false;
            toast(err.message, 'err');
          }
        };
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="${colCount}">${renderErrorHtml(err.message, 'retryStaffBtn')}</td></tr>`;
      bindRetry('retryStaffBtn', loadStaff);
    }
  }

  async function loadInstitutionRolesTable() {
    const tbody = $('institutionRolesBody');
    tbody.innerHTML = `<tr><td colspan="5">${renderLoadingHtml('Memuat daftar aktivasi peran lembaga...')}</td></tr>`;
    try {
      const rows = await window.SP_API.call('get_institution_roles');
      state.institutionRoles = rows || [];
      tbody.innerHTML = state.institutionRoles.map(r => {
        const info = window.SP_ROLE_MAP[r.role_code] || { label: r.role_code, group: '-' };
        const isServerRole = r.role_code === 'SERVER';
        const held = (r.holder_count || 0) > 0;
        const canDeactivate = !isServerRole && !held;
        const statusBadge = r.is_active
          ? '<span class="badge">Aktif</span>'
          : '<span class="badge badge-off">Nonaktif</span>';
        let actionHtml = '';
        if (r.is_active) {
          if (isServerRole) {
            actionHtml = '<span class="muted">Dilindungi</span>';
          } else if (held) {
            actionHtml = '<span class="muted">Masih dipegang staf</span>';
          } else {
            actionHtml = `<button class="btn btn-outline btn-sm" data-toggle-inst-role="${escapeHtml(r.role_code)}" data-active="0">Nonaktifkan</button>`;
          }
        } else {
          actionHtml = `<button class="btn btn-teal btn-sm" data-toggle-inst-role="${escapeHtml(r.role_code)}" data-active="1">Aktifkan</button>`;
        }
        return `
          <tr>
            <td><strong>${escapeHtml(info.label)}</strong><div class="muted">${escapeHtml(r.role_code)}</div></td>
            <td>${escapeHtml(info.group || '-')}</td>
            <td>${escapeHtml(r.holder_count || 0)}</td>
            <td>${statusBadge}</td>
            <td>${actionHtml}</td>
          </tr>
        `;
      }).join('');

      tbody.querySelectorAll('[data-toggle-inst-role]').forEach(btn => {
        btn.onclick = async () => {
          btn.disabled = true;
          try {
            const role_code = btn.dataset.toggleInstRole;
            const is_active = btn.dataset.active === '1';
            await window.SP_API.call('toggle_institution_role', { role_code, is_active });
            toast(`Peran ${role_code} berhasil ${is_active ? 'diaktifkan' : 'dinonaktifkan'}.`);
            await loadInstitutionRolesTable();
          } catch (err) {
            btn.disabled = false;
            toast(err.message, 'err');
          }
        };
      });
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5">${renderErrorHtml(err.message, 'retryInstRolesBtn')}</td></tr>`;
      bindRetry('retryInstRolesBtn', loadInstitutionRolesTable);
    }
  }

  async function loadRolesPage() {
    const sel = $('roleTargetUser');
    const fromSel = $('transferFromUser');
    const toSel = $('transferToUser');
    const form = $('assignRolesForm');
    if (!state.staffList.length) {
      sel.innerHTML = '<option value="">Memuat daftar pegawai...</option>';
      fromSel.innerHTML = '<option value="">Memuat...</option>';
      toSel.innerHTML = '<option value="">Memuat...</option>';
      sel.disabled = true;
      try {
        state.staffList = await window.SP_API.call('list_staff');
      } catch (err) {
        sel.innerHTML = '<option value="">Gagal memuat pegawai</option>';
        toast(err.message || 'Gagal memuat daftar pegawai.', 'err');
        return;
      } finally {
        sel.disabled = false;
      }
    }

    if (!state.staffList.length) {
      sel.innerHTML = '<option value="">Belum ada pegawai</option>';
      fromSel.innerHTML = '<option value="">Belum ada pegawai</option>';
      toSel.innerHTML = '<option value="">Belum ada pegawai</option>';
      if (form) form.querySelector('button[type="submit"]').disabled = true;
      return;
    }
    if (form) form.querySelector('button[type="submit"]').disabled = false;

    const opts = state.staffList.map(u =>
      `<option value="${escapeHtml(u.user_id)}">${escapeHtml(u.full_name)} (@${escapeHtml(u.username || '')})</option>`
    ).join('');
    sel.innerHTML = opts;
    fromSel.innerHTML = opts;
    toSel.innerHTML = opts;

    if (state.staffList.length > 1) {
      toSel.selectedIndex = 1;
    }

    sel.onchange = () => syncRolePickerToUser(sel.value);
    fromSel.onchange = () => syncTransferRolesToFromUser();

    syncRolePickerToUser(sel.value);
    syncTransferRolesToFromUser();
    await loadInstitutionRolesTable();
  }

  async function loadSettings() {
    const f = $('settingsForm');
    setFormLoading(f, true, 'Memuat...');
    try {
      const s = await window.SP_API.call('get_institution_settings');
      f.institution_name.value = s.institution_name || '';
      f.address.value = s.address || '';
      f.phone.value = s.phone || '';
      f.academic_year.value = s.academic_year || '';
    } catch (err) {
      toast(err.message || 'Gagal memuat pengaturan lembaga.', 'err');
    } finally {
      setFormLoading(f, false);
    }
  }

  async function loadAudit() {
    const tbody = $('auditTableBody');
    tbody.innerHTML = `<tr><td colspan="5">${renderLoadingHtml('Memuat audit log...')}</td></tr>`;
    try {
      const logs = await window.SP_API.call('list_audit_logs');
      if (!logs.length) {
        tbody.innerHTML = `<tr><td colspan="5">${renderEmptyHtml('Belum Ada Audit Log', 'Semua aktivitas penting lembaga akan tercatat otomatis di sini.')}</td></tr>`;
        return;
      }
      tbody.innerHTML = logs.map(l => `
        <tr>
          <td>${escapeHtml(formatDateShort(l.created_at))}</td>
          <td>${escapeHtml(l.actor_username || l.actor_user_id || '-')}</td>
          <td><span class="badge">${escapeHtml(l.action)}</span></td>
          <td>${escapeHtml(l.target || '-')}</td>
          <td class="muted">${escapeHtml(l.metadata_json || '-')}</td>
        </tr>
      `).join('');
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="5">${renderErrorHtml(err.message, 'retryAuditBtn')}</td></tr>`;
      bindRetry('retryAuditBtn', loadAudit);
    }
  }

  function fillProfileForm() {
    const f = $('profileForm');
    f.full_name.value = state.session.full_name || '';
    f.phone.value = state.session.phone || '';
    f.email.value = state.session.email || '';
    f.address.value = state.session.address || '';
    $('recoveryCodeCard').classList.toggle('hidden', !hasRole('SERVER'));
  }

  async function performLogout() {
    closeMoreNav();
    const btn = $('logoutBtn');
    const mobBtn = $('mobileLogoutBtn');
    if (btn) btn.disabled = true;
    if (mobBtn) mobBtn.disabled = true;
    try {
      await window.SP_API.call('logout');
    } catch (err) {
      console.warn('Logout server warning:', err);
    } finally {
      if (btn) btn.disabled = false;
      if (mobBtn) mobBtn.disabled = false;
    }
    window.SP_API.setToken('');
    state.session = null;
    state.staffList = [];
    $('appShell').classList.add('hidden');
    $('authView').classList.remove('hidden');
  }

  // Auth tabs
  document.querySelectorAll('[data-auth-tab]').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('[data-auth-tab]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const tab = btn.dataset.authTab;
      $('loginForm').classList.toggle('hidden', tab !== 'login');
      $('registerForm').classList.toggle('hidden', tab !== 'register');
      $('recoveryForm').classList.toggle('hidden', tab !== 'recovery');
    };
  });

  $('apiUrlInput').value = window.SP_API.getBaseUrl();
  $('saveApiUrlBtn').onclick = () => {
    localStorage.setItem('SP_API_URL', $('apiUrlInput').value.trim());
    toast('URL Web App disimpan.');
  };

  $('cancelServerConfirmBtn').onclick = () => settleServerConfirmation(false);
  $('acceptServerConfirmBtn').onclick = () => settleServerConfirmation(true);
  $('closeMoreNavBtn').onclick = closeMoreNav;
  $('moreNavBackdrop').onclick = closeMoreNav;

  $('cancelEditStaffBtn').onclick = () => $('editStaffModal').classList.add('hidden');

  $('editStaffForm').onsubmit = async (e) => {
    e.preventDefault();
    setFormLoading(e.target, true, 'Menyimpan...');
    try {
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
      payload.birth_date = toDDMMYYYY(payload.birth_date);
      payload.tmt = toDDMMYYYY(payload.tmt);
      await window.SP_API.call('update_staff_profile', payload);
      $('editStaffModal').classList.add('hidden');
      toast('Data kepegawaian staf berhasil diperbarui.');
      state.staffList = [];
      loadStaff();
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('closeSecretBtn').onclick = () => $('secretModal').classList.add('hidden');

  $('loginForm').onsubmit = async (e) => {
    e.preventDefault();
    setFormLoading(e.target, true, 'Masuk...');
    try {
      const fd = new FormData(e.target);
      const data = await window.SP_API.call('login', Object.fromEntries(fd.entries()));
      window.SP_API.setToken(data.token);
      state.session = data.session;
      state.staffList = [];
      applySessionUI();
      toast('Login berhasil.');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('registerForm').onsubmit = async (e) => {
    e.preventDefault();
    setFormLoading(e.target, true, 'Mendaftarkan...');
    try {
      const fd = new FormData(e.target);
      const data = await window.SP_API.call('register_institution', Object.fromEntries(fd.entries()));
      window.SP_API.setToken(data.token);
      state.session = data.session;
      state.staffList = [];
      applySessionUI();
      showSecret('Kode Pemulihan SERVER (Simpan Sekali Ini)', data.recovery_code);
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('recoveryForm').onsubmit = async (e) => {
    e.preventDefault();
    setFormLoading(e.target, true, 'Memulihkan...');
    try {
      const fd = new FormData(e.target);
      const res = await window.SP_API.call('recover_server', Object.fromEntries(fd.entries()));
      toast('Akun SERVER dipulihkan. Silakan login dengan password baru.');
      if (res && res.new_recovery_code) {
        showSecret('Kode Pemulihan SERVER Baru (Simpan Sekali Ini)', res.new_recovery_code);
      }
      document.querySelector('[data-auth-tab="login"]').click();
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('forcePassForm').onsubmit = async (e) => {
    e.preventDefault();
    setFormLoading(e.target, true, 'Menyimpan...');
    try {
      const fd = new FormData(e.target);
      await window.SP_API.call('change_password_forced', Object.fromEntries(fd.entries()));
      state.session.must_change_password = false;
      $('forcePassModal').classList.add('hidden');
      e.target.reset();
      toast('Password berhasil diperbarui.');
      switchPage('dashboard');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('createStaffForm').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = Object.fromEntries(fd.entries());
    if (!payload.primary_role) {
      toast('Peran Utama wajib dipilih.', 'err');
      $('primaryRoleSelect').focus();
      return;
    }

    payload.birth_date = toDDMMYYYY(payload.birth_date);
    payload.tmt = toDDMMYYYY(payload.tmt);

    const extra = Array.from($('extraRolesPicker').querySelectorAll('input:checked')).map(c => c.value);
    const roles = Array.from(new Set([payload.primary_role, ...extra]));
    payload.roles = roles;

    if (roles.includes('SERVER')) {
      const ok = await requestServerConfirmation({
        title: 'Konfirmasi Akun SERVER Baru',
        message: `Anda akan membuat akun "${payload.full_name || payload.username}" dengan peran SERVER. Akun ini dapat mengelola pengguna, peran, pengaturan, dan audit log.`,
        roles
      });
      if (!ok) return;
    }

    setFormLoading(e.target, true, 'Membuat akun...');
    try {
      const res = await window.SP_API.call('create_staff', payload);
      resetCreateStaffForm(e.target);
      toast('Akun staf dibuat.');
      showSecret('Password Sementara Staf (Berlaku 7 Hari)', res.temp_password);
      state.staffList = [];
      loadStaff();
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('assignRolesForm').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const target_user_id = fd.get('target_user_id');
    const primary_role = fd.get('primary_role');
    const checked = Array.from($('manageRolesPicker').querySelectorAll('input:checked')).map(c => c.value);
    const roles = Array.from(new Set([primary_role, ...checked]));

    if (roles.includes('SERVER')) {
      const targetUser = state.staffList.find(x => x.user_id === target_user_id);
      const targetLabel = targetUser ? `${targetUser.full_name} (@${targetUser.username})` : target_user_id;
      const ok = await requestServerConfirmation({
        title: 'Konfirmasi Pemberian Peran SERVER',
        message: `Anda akan menetapkan peran SERVER untuk ${targetLabel}. Perubahan ini langsung berlaku di backend dan dicatat di Audit Log.`,
        roles
      });
      if (!ok) {
        syncRolePickerToUser(target_user_id);
        return;
      }
    }

    setFormLoading(e.target, true, 'Menyimpan...');
    try {
      await window.SP_API.call('update_user_roles', { target_user_id, primary_role, roles });
      toast('Peran pegawai diperbarui & tercatat di Audit Log.');
      state.staffList = [];
      loadRolesPage();
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('transferRoleForm').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const from_user_id = fd.get('from_user_id');
    const to_user_id = fd.get('to_user_id');
    const role_code = fd.get('role_code');

    if (!from_user_id || !to_user_id || !role_code) {
      toast('Pilih staf asal, peran, dan staf tujuan.', 'err');
      return;
    }
    if (from_user_id === to_user_id) {
      toast('Staf asal dan staf tujuan tidak boleh sama.', 'err');
      return;
    }

    if (role_code === 'SERVER') {
      const toUser = state.staffList.find(x => x.user_id === to_user_id);
      const toLabel = toUser ? `${toUser.full_name} (@${toUser.username})` : to_user_id;
      const ok = await requestServerConfirmation({
        title: 'Konfirmasi Transfer Peran SERVER',
        message: `Anda akan memindahkan peran SERVER ke ${toLabel}. Akses administratif penuh akan berpindah dan dicatat di Audit Log.`,
        roles: ['SERVER']
      });
      if (!ok) return;
    }

    setFormLoading(e.target, true, 'Memindahkan...');
    try {
      await window.SP_API.call('transfer_role', { from_user_id, to_user_id, role_code });
      toast(`Peran ${role_code} berhasil dipindahkan & tercatat di Audit Log.`);
      state.staffList = [];
      loadRolesPage();
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('settingsForm').onsubmit = async (e) => {
    e.preventDefault();
    setFormLoading(e.target, true, 'Menyimpan...');
    try {
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
      await window.SP_API.call('update_institution_settings', payload);
      if (payload.institution_name) {
        state.session.institution_name = payload.institution_name.trim();
        updateHeaderInstitution();
      }
      toast('Pengaturan lembaga diperbarui.');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('profileForm').onsubmit = async (e) => {
    e.preventDefault();
    setFormLoading(e.target, true, 'Menyimpan...');
    try {
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
      await window.SP_API.call('update_own_profile', payload);
      Object.assign(state.session, payload);
      updateHeaderInstitution();
      toast('Profil berhasil diperbarui.');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('changePassForm').onsubmit = async (e) => {
    e.preventDefault();
    setFormLoading(e.target, true, 'Mengganti...');
    try {
      const fd = new FormData(e.target);
      await window.SP_API.call('change_password', Object.fromEntries(fd.entries()));
      e.target.reset();
      toast('Password berhasil diganti. Semua sesi lain telah dicabut.');
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('generateRecoveryForm').onsubmit = async (e) => {
    e.preventDefault();
    setFormLoading(e.target, true, 'Membuat kode...');
    try {
      const fd = new FormData(e.target);
      const res = await window.SP_API.call('generate_recovery_code', Object.fromEntries(fd.entries()));
      e.target.reset();
      toast('Kode pemulihan baru berhasil dibuat.');
      if (res && res.recovery_code) {
        showSecret('Kode Pemulihan SERVER Baru (Simpan Sekali Ini)', res.recovery_code);
      }
    } catch (err) {
      toast(err.message, 'err');
    } finally {
      setFormLoading(e.target, false);
    }
  };

  $('logoutBtn').onclick = performLogout;
  $('mobileLogoutBtn').onclick = performLogout;

  buildRoleSelectsAndPickers();

  if (window.SP_API.getToken()) {
    window.SP_API.call('me').then(session => {
      state.session = session;
      applySessionUI();
    }).catch(() => {
      window.SP_API.setToken('');
    });
  }
})();
