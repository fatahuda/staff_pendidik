(function () {
  const state = {
    session: null,
    staffList: [],
    currentPage: 'dashboard'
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

  function hasRole(roleCode) {
    return !!(state.session && Array.isArray(state.session.roles) && state.session.roles.includes(roleCode));
  }

  function buildRoleSelectsAndPickers() {
    const optionsHtml = window.SP_ROLES.map(r => `<option value="${escapeHtml(r.code)}">${escapeHtml(r.label)}</option>`).join('');
    $('primaryRoleSelect').innerHTML = optionsHtml;
    $('rolePrimarySelect').innerHTML = optionsHtml;

    const pickerHtml = window.SP_ROLES.map(r => `
      <label><input type="checkbox" value="${escapeHtml(r.code)}" /> <span>${escapeHtml(r.label)}</span></label>
    `).join('');
    $('extraRolesPicker').innerHTML = pickerHtml;
    $('manageRolesPicker').innerHTML = pickerHtml;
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

  function renderNavigation() {
    const pages = getAllowedPages();
    $('sidebarNav').innerHTML = pages.map(p =>
      `<button class="nav-btn ${state.currentPage === p.id ? 'active' : ''}" data-page="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
    ).join('');

    const mobilePages = pages.slice(0, 5);
    $('bottomNav').innerHTML = mobilePages.map(p =>
      `<button class="${state.currentPage === p.id ? 'active' : ''}" data-page="${escapeHtml(p.id)}">${escapeHtml(p.label)}</button>`
    ).join('');

    document.querySelectorAll('[data-page]').forEach(btn => {
      btn.onclick = () => switchPage(btn.dataset.page);
    });
  }

  async function switchPage(pageId) {
    state.currentPage = pageId;
    document.querySelectorAll('.page').forEach(el => el.classList.add('hidden'));
    const target = $('page-' + pageId);
    if (target) target.classList.remove('hidden');
    renderNavigation();

    try {
      if (pageId === 'dashboard') await loadDashboard();
      if (pageId === 'staff') await loadStaff();
      if (pageId === 'roles') await loadRolesPage();
      if (pageId === 'settings') await loadSettings();
      if (pageId === 'audit') await loadAudit();
      if (pageId === 'profile') fillProfileForm();
    } catch (err) {
      toast(err.message || 'Gagal memuat data halaman.', 'err');
    }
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
    $('authView').classList.add('hidden');
    $('appShell').classList.remove('hidden');

    if (s.must_change_password) {
      $('forcePassModal').classList.remove('hidden');
    } else {
      $('forcePassModal').classList.add('hidden');
    }

    switchPage('dashboard');
  }

  async function loadDashboard() {
    const data = await window.SP_API.call('dashboard_summary');
    $('statTotalStaff').textContent = data.total_staff ?? 0;
    $('statActiveUsers').textContent = data.active_users ?? 0;
    $('statInactiveUsers').textContent = data.inactive_users ?? 0;
    $('statRolesUsed').textContent = data.roles_in_use ?? 0;

    const rolesText = (state.session.roles || [])
      .map(r => (window.SP_ROLE_MAP[r] ? window.SP_ROLE_MAP[r].label : r))
      .join(', ');
    $('aggregatedMenuInfo').textContent = `Agregasi peran aktif Anda: ${rolesText || '-'}`;

    if (!hasRole('SERVER')) {
      $('recentAuditBox').innerHTML = '<span class="muted">Audit log hanya dapat diakses oleh akun SERVER.</span>';
      return;
    }
    const logs = data.recent_audit || [];
    if (!logs.length) {
      $('recentAuditBox').innerHTML = '<span class="muted">Belum ada aktivitas tercatat.</span>';
      return;
    }
    $('recentAuditBox').innerHTML = logs.map(l =>
      `<div style="padding:6px 0;border-bottom:1px solid #f1f5f9;"><strong>${escapeHtml(l.action)}</strong> — ${escapeHtml(l.target || '-')} <span class="muted">(${escapeHtml(formatDateShort(l.created_at))})</span></div>`
    ).join('');
  }

  async function loadStaff() {
    const list = await window.SP_API.call('list_staff');
    state.staffList = list || [];
    const isServer = hasRole('SERVER');
    const tbody = $('staffTableBody');
    if (!state.staffList.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="muted">Belum ada data staf.</td></tr>';
      return;
    }
    tbody.innerHTML = state.staffList.map(u => {
      const roleBadges = (u.roles || []).map(r => `<span class="badge">${escapeHtml(r)}</span>`).join('');
      const statusBadge = u.is_active
        ? '<span class="badge">Aktif</span>'
        : '<span class="badge badge-off">Nonaktif</span>';
      const tempNote = u.must_change_password
        ? '<div class="badge badge-warn">Wajib ganti password</div>'
        : '';
      const actions = isServer ? `
        <button class="btn btn-outline btn-sm" data-toggle-user="${escapeHtml(u.user_id)}" data-active="${u.is_active ? '0' : '1'}">${u.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
        <button class="btn btn-outline btn-sm" data-reset-user="${escapeHtml(u.user_id)}">Reset Pass</button>
      ` : '<span class="muted">-</span>';
      return `
        <tr>
          <td><strong>${escapeHtml(u.full_name)}</strong><div class="muted">@${escapeHtml(u.username)}</div></td>
          <td>${escapeHtml(u.employment_status || '-')}<div class="muted">${escapeHtml(u.education || '')}</div></td>
          <td>${roleBadges}</td>
          <td>${statusBadge}${tempNote}</td>
          <td>${actions}</td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-toggle-user]').forEach(btn => {
      btn.onclick = async () => {
        try {
          await window.SP_API.call('toggle_user_status', {
            target_user_id: btn.dataset.toggleUser,
            is_active: btn.dataset.active === '1'
          });
          toast('Status akun diperbarui.');
          state.staffList = [];
          loadStaff();
        } catch (err) {
          toast(err.message, 'err');
        }
      };
    });

    tbody.querySelectorAll('[data-reset-user]').forEach(btn => {
      btn.onclick = async () => {
        try {
          const res = await window.SP_API.call('reset_staff_password', {
            target_user_id: btn.dataset.resetUser
          });
          toast('Password sementara baru dibuat (berlaku 7 hari).');
          showSecret('Password Sementara Baru (Berlaku 7 Hari)', res.temp_password);
          state.staffList = [];
          loadStaff();
        } catch (err) {
          toast(err.message, 'err');
        }
      };
    });
  }

  async function loadRolesPage() {
    if (!state.staffList.length) {
      state.staffList = await window.SP_API.call('list_staff');
    }
    const sel = $('roleTargetUser');
    sel.innerHTML = state.staffList.map(u =>
      `<option value="${escapeHtml(u.user_id)}">${escapeHtml(u.full_name)} (@${escapeHtml(u.username)})</option>`
    ).join('');

    const syncPicker = () => {
      const u = state.staffList.find(x => x.user_id === sel.value);
      if (!u) return;
      $('rolePrimarySelect').value = u.primary_role || 'GURU_MAPEL';
      const set = new Set(u.roles || []);
      $('manageRolesPicker').querySelectorAll('input[type="checkbox"]').forEach(cb => {
        cb.checked = set.has(cb.value);
      });
    };
    sel.onchange = syncPicker;
    syncPicker();
  }

  async function loadSettings() {
    const s = await window.SP_API.call('get_institution_settings');
    const f = $('settingsForm');
    f.institution_name.value = s.institution_name || '';
    f.address.value = s.address || '';
    f.phone.value = s.phone || '';
    f.academic_year.value = s.academic_year || '';
  }

  async function loadAudit() {
    const logs = await window.SP_API.call('list_audit_logs');
    const tbody = $('auditTableBody');
    if (!logs.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="muted">Belum ada audit log.</td></tr>';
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
  }

  function fillProfileForm() {
    const f = $('profileForm');
    f.full_name.value = state.session.full_name || '';
    f.phone.value = state.session.phone || '';
    f.email.value = state.session.email || '';
    f.address.value = state.session.address || '';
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

  $('closeSecretBtn').onclick = () => $('secretModal').classList.add('hidden');

  $('loginForm').onsubmit = async (e) => {
    e.preventDefault();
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
    }
  };

  $('registerForm').onsubmit = async (e) => {
    e.preventDefault();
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
    }
  };

  $('recoveryForm').onsubmit = async (e) => {
    e.preventDefault();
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
    }
  };

  $('forcePassForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData(e.target);
      await window.SP_API.call('change_password_forced', Object.fromEntries(fd.entries()));
      state.session.must_change_password = false;
      $('forcePassModal').classList.add('hidden');
      toast('Password berhasil diperbarui.');
    } catch (err) {
      toast(err.message, 'err');
    }
  };

  $('createStaffForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
      const extra = Array.from($('extraRolesPicker').querySelectorAll('input:checked')).map(c => c.value);
      const roles = Array.from(new Set([payload.primary_role, ...extra]));
      payload.roles = roles;
      const res = await window.SP_API.call('create_staff', payload);
      e.target.reset();
      toast('Akun staf dibuat.');
      showSecret('Password Sementara Staf (Berlaku 7 Hari)', res.temp_password);
      state.staffList = [];
      loadStaff();
    } catch (err) {
      toast(err.message, 'err');
    }
  };

  $('assignRolesForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData(e.target);
      const target_user_id = fd.get('target_user_id');
      const primary_role = fd.get('primary_role');
      const checked = Array.from($('manageRolesPicker').querySelectorAll('input:checked')).map(c => c.value);
      const roles = Array.from(new Set([primary_role, ...checked]));
      await window.SP_API.call('update_user_roles', { target_user_id, primary_role, roles });
      toast('Peran pegawai diperbarui & tercatat di Audit Log.');
      state.staffList = [];
      loadRolesPage();
    } catch (err) {
      toast(err.message, 'err');
    }
  };

  $('settingsForm').onsubmit = async (e) => {
    e.preventDefault();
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
    }
  };

  $('profileForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
      await window.SP_API.call('update_own_profile', payload);
      Object.assign(state.session, payload);
      updateHeaderInstitution();
      toast('Profil berhasil diperbarui.');
    } catch (err) {
      toast(err.message, 'err');
    }
  };

  $('changePassForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData(e.target);
      await window.SP_API.call('change_password', Object.fromEntries(fd.entries()));
      e.target.reset();
      toast('Password berhasil diganti.');
    } catch (err) {
      toast(err.message, 'err');
    }
  };

  $('logoutBtn').onclick = async () => {
    try {
      await window.SP_API.call('logout');
    } catch (err) {
      console.warn('Logout server warning:', err);
    }
    window.SP_API.setToken('');
    state.session = null;
    state.staffList = [];
    $('appShell').classList.add('hidden');
    $('authView').classList.remove('hidden');
  };

  buildRoleSelectsAndPickers();

  // Coba pulihkan sesi jika token ada
  if (window.SP_API.getToken()) {
    window.SP_API.call('me').then(session => {
      state.session = session;
      applySessionUI();
    }).catch(() => {
      window.SP_API.setToken('');
    });
  }
})();
