/* =============================================
   WashTrack – app.js
   Full client-side application logic
   ============================================= */

'use strict';

// ─── DATA STORE ────────────────────────────────────────────────────────────────

const USERS = {
  student: [
    { id: 'E21CS001@bennett.edu.in', password: 'student123', name: 'Rahul Sharma',  room: 'Room 204, Block A', initials: 'RS' },
    { id: 'E22ME045@bennett.edu.in', password: 'student123', name: 'Priya Verma',   room: 'Room 112, Block B', initials: 'PV' },
  ],
  staff: [
    { id: 'staff@washtrack.in', password: 'staff123', name: 'Anil Kumar', initials: 'AK' },
  ],
  admin: [
    { id: 'admin@washtrack.in', password: 'admin123', name: 'Admin', initials: 'AD' },
  ],
};

let ORDERS = [
  { id: 'WT-0041', studentName: 'R. Sharma', studentId: 'E21CS001@bennett.edu.in', items: 6,  dropped: '28 Mar', status: 'Ready',   progress: 4 },
  { id: 'WT-0039', studentName: 'R. Sharma', studentId: 'E21CS001@bennett.edu.in', items: 4,  dropped: '26 Mar', status: 'Drying',  progress: 3 },
  { id: 'WT-0040', studentName: 'P. Verma',  studentId: 'E22ME045@bennett.edu.in', items: 3,  dropped: '27 Mar', status: 'Drying',  progress: 3 },
  { id: 'WT-0038', studentName: 'A. Singh',  studentId: 'other',                   items: 8,  dropped: '24 Mar', status: 'Overdue', progress: 2 },
  { id: 'WT-0037', studentName: 'R. Sharma', studentId: 'E21CS001@bennett.edu.in', items: 5,  dropped: '22 Mar', status: 'Ready',   progress: 4 },
];

// progress: 1=Dropped, 2=Washed, 3=Dried, 4=Ready
const STATUS_PROGRESS = { Dropped: 1, Washed: 2, Dried: 3, Ready: 4 };
const STATUS_PROGRESS_INV = { 1: 'Dropped', 2: 'Washed', 3: 'Dried', 4: 'Ready' };

let SESSION = { role: 'student', user: null };

// ─── SLOT DATA ─────────────────────────────────────────────────────────────────

const BASE_SLOTS = [
  { time: '10:00 AM', spots: 40 },
  { time: '11:00 AM', spots: 40 },
  { time: '12:00 PM', spots: 40 },
  { time: '1:00 PM',  spots: 40 },
  { time: '2:00 PM',  spots: 40 },
  { time: '3:00 PM',  spots: 40 },
  { time: '4:00 PM',  spots: 40 },
  { time: '5:00 PM',  spots: 40 },
  { time: '6:00 PM',  spots: 40 },
  { time: '7:00 PM',  spots: 40 },
];

// ─── STATE ─────────────────────────────────────────────────────────────────────

// Clothes items from Dhobi Clinic receipt
const CLOTHES_ITEMS = [
  'Kurta', 'Pajama', 'Shirt', 'T-Shirt', 'Pant',
  'Lower', 'Shorts', 'Bedsheet', 'Pillow Cover',
  'Towel', 'Duppata', 'Under Garments', 'Socks', 'Hankey',
];

// Per-item counts, keyed by item name
let clothesCounts = {};
CLOTHES_ITEMS.forEach(item => { clothesCounts[item] = 0; });

let selectedDate  = 1;   // index in date strip
let selectedSlot  = 1;   // index in slots grid
let adminViewMode = 'today';


// ─── UTILS ─────────────────────────────────────────────────────────────────────

function $(id) { return document.getElementById(id); }

function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const page = $(id);
  if (page) page.classList.add('active');
}

function showToast(msg, duration = 2800) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), duration);
}

function badgeHTML(status) {
  const map = {
    Ready:   'badge-ready',
    Drying:  'badge-drying',
    Overdue: 'badge-overdue',
    Washed:  'badge-washed',
    Dropped: 'badge-dropped',
  };
  return `<span class="badge ${map[status] || 'badge-dropped'}">${status}</span>`;
}

function nextOrderId() {
  const nums = ORDERS.map(o => parseInt(o.id.split('-')[1]));
  return 'WT-' + String(Math.max(...nums) + 1).padStart(4, '0');
}

// ─── DATES ─────────────────────────────────────────────────────────────────────

const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

function getNextDays(n) {
  const days = [];
  const today = new Date();
  let offset = 0;
  while (days.length < n) {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    if (d.getDay() !== 0) { // Skip Sunday
      days.push({ name: DAY_NAMES[d.getDay()], num: d.getDate() });
    }
    offset++;
  }
  return days;
}

// ─── PROGRESS BAR ──────────────────────────────────────────────────────────────

function renderProgress(order) {
  const segs = 4;
  let segHTML = '';
  for (let i = 1; i <= segs; i++) {
    let cls = '';
    if (i < order.progress) cls = 'filled';
    else if (i === order.progress && order.status !== 'Ready') cls = 'active';
    else if (i <= order.progress) cls = 'filled';
    segHTML += `<div class="progress-seg ${cls}"></div>`;
  }
  const pct = Math.round((order.progress / segs) * 100);
  return `
    <div class="progress-track">
      ${segHTML}
      <span class="progress-pct">${pct}%</span>
    </div>
    <div class="progress-labels">
      <span>Dropped</span><span>Washed</span><span>Dried</span><span>Pickup</span>
    </div>`;
}

// ─── STUDENT DASHBOARD ──────────────────────────────────────────────────────────

function renderStudentDashboard() {
  const user = SESSION.user;
  $('student-greeting').textContent = `Hello, ${user.name.split(' ')[0]} 👋`;
  $('student-room').textContent = user.room || '';
  $('student-avatar').textContent = user.initials;

  const myOrders = ORDERS.filter(o => o.studentId === user.id);
  const activeOrders = myOrders.filter(o => o.status !== 'Completed');
  const readyOrders  = activeOrders.filter(o => o.status === 'Ready');

  $('stat-active').textContent   = activeOrders.length;
  $('stat-ready').textContent    = readyOrders.length;
  $('stat-lifetime').textContent = myOrders.length + Math.floor(Math.random() * 3); // simulated

  const list = $('orders-list');
  list.innerHTML = '';

  if (activeOrders.length === 0) {
    list.innerHTML = '<p style="color:var(--gray-400);font-size:.85rem;padding:12px 0;text-align:center;">No active orders. Book a slot to get started!</p>';
    return;
  }

  activeOrders.slice(0, 4).forEach(order => {
    const card = document.createElement('div');
    card.className = 'order-card';
    card.innerHTML = `
      <div class="order-top">
        <span class="order-id">Order #${order.id}</span>
        ${badgeHTML(order.status)}
      </div>
      <div class="order-meta">${order.items} items · Dropped: ${order.dropped}</div>
      ${renderProgress(order)}`;
    list.appendChild(card);
  });
}

// ─── DATE STRIP ────────────────────────────────────────────────────────────────

function renderDateStrip() {
  const strip = $('date-strip');
  strip.innerHTML = '';
  getNextDays(7).forEach((d, i) => {
    const chip = document.createElement('button');
    chip.className = 'date-chip' + (i === selectedDate ? ' selected' : '');
    chip.dataset.index = i;
    chip.innerHTML = `<span class="day-name">${d.name}</span><span class="day-num">${d.num}</span>`;
    chip.addEventListener('click', () => {
      selectedDate = i;
      renderDateStrip();
      renderSlots();
    });
    strip.appendChild(chip);
  });
}

// ─── SLOTS GRID ────────────────────────────────────────────────────────────────

function renderSlots() {
  const grid = $('slots-grid');
  grid.innerHTML = '';
  // Vary spots available downwards slightly for realism, max is 40
  const slotsForDay = BASE_SLOTS.map((s, i) => ({
    ...s,
    spots: s.spots - (selectedDate * (i + 1) % 15)
  }));

  slotsForDay.forEach((slot, i) => {
    const isFull     = slot.spots === 0;
    const isSelected = i === selectedSlot && !isFull;
    const card = document.createElement('button');
    card.className = 'slot-card' + (isFull ? ' full' : '') + (isSelected ? ' selected' : '');
    card.disabled = isFull;
    card.innerHTML = `
      <div class="slot-time">${slot.time}${isSelected ? '' : ''}</div>
      <div class="slot-spots">${isFull ? 'Full' : slot.spots + ' spots left' + (isSelected ? ' ✓' : '')}</div>`;
    card.addEventListener('click', () => {
      if (!isFull) { selectedSlot = i; renderSlots(); }
    });
    grid.appendChild(card);
  });
}

// ─── CLOTHES LIST ──────────────────────────────────────────────────────────────

const SMALL_CLOTHES = ['Under Garments', 'Socks', 'Hankey'];

function getTotalClothes() {
  return Object.values(clothesCounts).reduce((a, b) => a + b, 0);
}

function getTotalSmallClothes() {
  return SMALL_CLOTHES.reduce((sum, item) => sum + clothesCounts[item], 0);
}

function getTotalBigClothes() {
  return CLOTHES_ITEMS.filter(item => !SMALL_CLOTHES.includes(item))
                      .reduce((sum, item) => sum + clothesCounts[item], 0);
}

function getClothesBreakdown() {
  return CLOTHES_ITEMS
    .filter(item => clothesCounts[item] > 0)
    .map(item => `${item} ×${clothesCounts[item]}`)
    .join(', ');
}

function renderClothesList() {
  const list = $('clothes-list');
  if (!list) return;
  list.innerHTML = '';

  CLOTHES_ITEMS.forEach(item => {
    const qty = clothesCounts[item];
    const row = document.createElement('div');
    row.className = 'clothes-row' + (qty > 0 ? ' has-items' : '');
    row.dataset.item = item;

    row.innerHTML = `
      <span class="clothes-name">${item}</span>
      <div class="clothes-stepper">
        <button class="step-btn" data-action="minus" data-item="${item}" ${qty === 0 ? 'disabled' : ''}>−</button>
        <span class="step-val">${qty}</span>
        <button class="step-btn" data-action="plus" data-item="${item}">+</button>
      </div>`;

    list.appendChild(row);
  });

  // Attach stepper events
  list.querySelectorAll('.step-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const item   = btn.dataset.item;
      const action = btn.dataset.action;

      if (action === 'plus') {
        const isSmall = SMALL_CLOTHES.includes(item);
        if (isSmall && getTotalSmallClothes() >= 5) {
            showToast('⚠️ Max 5 small clothes allowed per slot');
            return;
        }
        if (!isSmall && getTotalBigClothes() >= 10) {
            showToast('⚠️ Max 10 big clothes allowed per slot');
            return;
        }
        clothesCounts[item] = clothesCounts[item] + 1;
      }
      
      if (action === 'minus') {
        clothesCounts[item] = Math.max(0, clothesCounts[item] - 1);
      }
      
      renderClothesList();
      updateClothesTotalBadge();
    });
  });

  updateClothesTotalBadge();
}

function updateClothesTotalBadge() {
  const badge = $('clothes-total-badge');
  if (!badge) return;
  const total = getTotalClothes();
  badge.textContent = total === 0 ? '0 items' : `${total} item${total !== 1 ? 's' : ''}`;
  badge.style.background = total > 0 ? 'var(--green)' : 'var(--navy)';
}



function renderAdminQueue() {
  const tbody = $('admin-queue-body');
  tbody.innerHTML = '';

  const view = adminViewMode === 'today'
    ? ORDERS.filter(o => ['Ready','Drying','Overdue','Dropped'].includes(o.status)).slice(0, 6)
    : ORDERS.slice(0, 10);

  view.forEach(order => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong>#${order.id}</strong></td>
      <td>${order.studentName}</td>
      <td>${order.items}</td>
      <td>${badgeHTML(order.status)}</td>`;
    tbody.appendChild(tr);
  });

  // Update stats counts
  $('admin-total').textContent     = ORDERS.length + 44;
  $('admin-pending').textContent   = ORDERS.filter(o => o.status === 'Dropped' || o.status === 'Washing').length + 10;
  $('admin-completed').textContent = ORDERS.filter(o => o.status === 'Ready').length + 27;
  $('admin-overdue').textContent   = ORDERS.filter(o => o.status === 'Overdue').length + 6;
}

// ─── STAFF ORDERS ───────────────────────────────────────────────────────────────

function renderStaffOrders() {
  const list = $('staff-orders-list');
  list.innerHTML = '';
  const pending = ORDERS.filter(o => o.status !== 'Ready');

  pending.forEach(order => {
    const card = document.createElement('div');
    card.className = 'order-card';
    card.innerHTML = `
      <div class="order-top">
        <span class="order-id">Order #${order.id}</span>
        ${badgeHTML(order.status)}
      </div>
      <div class="order-meta">${order.items} items · Student: ${order.studentName} · Dropped: ${order.dropped}</div>
      ${renderProgress(order)}`;
    list.appendChild(card);
  });

  // Populate select
  const sel = $('staff-order-select');
  sel.innerHTML = '';
  ORDERS.forEach(o => {
    const opt = document.createElement('option');
    opt.value = o.id;
    opt.textContent = `#${o.id} – ${o.studentName}`;
    sel.appendChild(opt);
  });
}

// ─── LOGIN LOGIC ────────────────────────────────────────────────────────────────

function handleLogin() {
  const emailVal = $('input-email').value.trim();
  const passVal  = $('input-password').value;

  if (!emailVal || !passVal) {
    showToast('⚠️ Please fill in your College ID and password');
    return;
  }

  // Auto-detect role by searching all pools
  let matched = null;
  let detectedRole = null;

  for (const [role, pool] of Object.entries(USERS)) {
    const user = pool.find(u => u.id === emailVal && u.password === passVal);
    if (user) { matched = user; detectedRole = role; break; }
  }

  if (!matched) {
    showToast('❌ Invalid College ID or password. Try again.');
    animateShake($('input-email'));
    animateShake($('input-password'));
    return;
  }

  SESSION.role = detectedRole;
  SESSION.user = matched;

  // Brief loading state
  const btnText = $('login-btn-text');
  btnText.textContent = 'Logging in…';
  $('btn-login').disabled = true;

  setTimeout(() => {
    btnText.textContent = 'Login';
    $('btn-login').disabled = false;
    showToast(`✅ Welcome, ${matched.name}!`);

    if (detectedRole === 'student') {
      renderStudentDashboard();
      showPage('page-student');
    } else if (detectedRole === 'staff') {
      renderStaffOrders();
      showPage('page-staff');
    } else {
      renderAdminQueue();
      showPage('page-admin');
    }
  }, 600);
}

function animateShake(el) {
  el.style.animation = 'none';
  el.style.borderColor = 'var(--red)';
  el.offsetHeight; // reflow
  el.style.animation = 'shake .35s ease';
  setTimeout(() => {
    el.style.borderColor = '';
    el.style.animation = '';
  }, 400);
}

// ─── BOOKING ────────────────────────────────────────────────────────────────────

function handleConfirmBook() {
  const days  = getNextDays(7);
  const day   = days[selectedDate];
  const slot  = BASE_SLOTS[selectedSlot];
  const total = getTotalClothes();

  if (!slot || slot.spots === 0) {
    showToast('⚠️ Please select an available time slot');
    return;
  }

  if (total === 0) {
    showToast('⚠️ Please select at least one clothing item');
    return;
  }

  const breakdown = getClothesBreakdown();
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  const newOrder = {
    id:          nextOrderId(),
    studentName: SESSION.user?.name?.split(' ').map((n, i) => i === 0 ? n[0] + '.' : n).join(' ') || 'Student',
    studentId:   SESSION.user?.id || '',
    items:       total,
    clothes:     breakdown,
    dropped:     `${day.num} ${months[new Date().getMonth()]}`,
    status:      'Dropped',
    progress:    1,
  };

  ORDERS.unshift(newOrder);

  $('modal-msg').textContent =
    `Order #${newOrder.id} · ${slot.time} on ${day.name} ${day.num} · ${total} item${total !== 1 ? 's' : ''}: ${breakdown}`;

  $('modal-overlay').classList.remove('hidden');

  // Reset clothes for next time
  CLOTHES_ITEMS.forEach(item => { clothesCounts[item] = 0; });
}


// ─── REGISTER LOGIC ─────────────────────────────────────────────────────────────

function passwordStrength(pw) {
  let score = 0;
  if (pw.length >= 6)  score++;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score; // 0-5
}

function updateStrengthBar(pw) {
  const bar   = $('strength-bar');
  const label = $('strength-label');
  if (!bar || !label) return;
  const score = passwordStrength(pw);
  const pct   = (score / 5) * 100;
  const levels = [
    { color: 'var(--red)',    text: '' },
    { color: 'var(--red)',    text: 'Weak' },
    { color: 'var(--orange)', text: 'Fair' },
    { color: 'var(--orange)', text: 'Good' },
    { color: 'var(--green)',  text: 'Strong' },
    { color: 'var(--green)',  text: 'Very Strong' },
  ];
  const lvl = levels[score] || levels[0];
  bar.style.width      = pw ? pct + '%' : '0%';
  bar.style.background = lvl.color;
  label.textContent    = pw ? lvl.text : '';
  label.style.color    = lvl.color;
}

function handleRegister() {
  const name    = $('reg-name').value.trim();
  const room    = $('reg-room').value.trim();
  const id      = $('reg-id').value.trim();
  const pw      = $('reg-password').value;
  const confirm = $('reg-confirm').value;

  if (!name || !room || !id || !pw || !confirm) {
    showToast('⚠️ Please fill in all fields');
    return;
  }

  if (pw.length < 6) {
    showToast('⚠️ Password must be at least 6 characters');
    animateShake($('reg-password'));
    return;
  }

  if (pw !== confirm) {
    showToast('❌ Passwords do not match');
    animateShake($('reg-confirm'));
    return;
  }

  // Check if ID already taken
  for (const pool of Object.values(USERS)) {
    if (pool.find(u => u.id === id)) {
      showToast('❌ This College ID is already registered');
      animateShake($('reg-id'));
      return;
    }
  }

  // Create user
  const initials = name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  const newUser = { id, password: pw, name, room, initials };
  USERS.student.push(newUser);

  // Loading state
  const btnText = $('reg-btn-text');
  btnText.textContent = 'Creating account…';
  $('btn-register').disabled = true;

  setTimeout(() => {
    btnText.textContent = 'Create Account';
    $('btn-register').disabled = false;

    // Clear form
    ['reg-name','reg-room','reg-id','reg-password','reg-confirm'].forEach(f => $(f).value = '');
    updateStrengthBar('');

    showToast(`🎉 Account created! Welcome, ${name.split(' ')[0]}!`);

    // Auto-login
    SESSION.role = 'student';
    SESSION.user = newUser;
    renderStudentDashboard();
    showPage('page-student');
  }, 700);
}

function doLogout() {
  SESSION = { role: 'student', user: null };
  $('input-email').value    = '';
  $('input-password').value = '';
  showPage('page-login');
  showToast('👋 Logged out successfully');
}

// ─── INIT ───────────────────────────────────────────────────────────────────────

function init() {

  // --- Login button ---
  $('btn-login').addEventListener('click', handleLogin);
  $('input-password').addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });
  $('input-email').addEventListener('keydown',    e => { if (e.key === 'Enter') $('input-password').focus(); });

  // --- Toggle password (login) ---
  $('toggle-pw').addEventListener('click', () => {
    const inp = $('input-password');
    inp.type = inp.type === 'password' ? 'text' : 'password';
    $('toggle-pw').textContent = inp.type === 'password' ? '👁' : '🙈';
  });

  // --- Forgot password ---
  $('forgot-link').addEventListener('click', e => {
    e.preventDefault();
    showToast('📧 Reset link sent to your email!');
  });

  // --- Go to Register ---
  $('go-register').addEventListener('click', e => {
    e.preventDefault();
    showPage('page-register');
  });

  // --- Go to Login from Register ---
  $('go-login').addEventListener('click', e => {
    e.preventDefault();
    showPage('page-login');
  });


  // --- Register form ---
  $('btn-register').addEventListener('click', handleRegister);
  $('reg-confirm').addEventListener('keydown', e => { if (e.key === 'Enter') handleRegister(); });

  // --- Password strength meter ---
  $('reg-password').addEventListener('input', () => updateStrengthBar($('reg-password').value));

  // --- Toggle register password ---
  $('toggle-reg-pw').addEventListener('click', () => {
    const inp = $('reg-password');
    inp.type = inp.type === 'password' ? 'text' : 'password';
    $('toggle-reg-pw').textContent = inp.type === 'password' ? '👁' : '🙈';
  });

  // --- Book slot button (student) ---
  $('btn-book-slot').addEventListener('click', () => {
    selectedDate = 1;
    selectedSlot = 1;
    CLOTHES_ITEMS.forEach(item => { clothesCounts[item] = 0; });
    renderDateStrip();
    renderSlots();
    renderClothesList();
    showPage('page-book');
  });

  // --- Back from book ---
  $('back-from-book').addEventListener('click', () => showPage('page-student'));

  // --- Confirm booking ---
  $('btn-confirm-book').addEventListener('click', handleConfirmBook);

  // --- Modal close ---
  $('modal-close').addEventListener('click', () => {
    $('modal-overlay').classList.add('hidden');
    renderStudentDashboard();
    showPage('page-student');
  });
  $('modal-overlay').addEventListener('click', e => {
    if (e.target === $('modal-overlay')) {
      $('modal-overlay').classList.add('hidden');
      renderStudentDashboard();
      showPage('page-student');
    }
  });

  // --- Admin toggle Today/Week ---
  $('toggle-today').addEventListener('click', () => {
    adminViewMode = 'today';
    $('toggle-today').classList.add('active');
    $('toggle-week').classList.remove('active');
    renderAdminQueue();
  });
  $('toggle-week').addEventListener('click', () => {
    adminViewMode = 'week';
    $('toggle-week').classList.add('active');
    $('toggle-today').classList.remove('active');
    renderAdminQueue();
  });

  // --- Admin export ---
  $('btn-export').addEventListener('click', () => {
    const rows = [['Order','Student','Items','Status']];
    ORDERS.forEach(o => rows.push([`#${o.id}`, o.studentName, o.items, o.status]));
    const csv  = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: 'washtrack-report.csv' }).click();
    URL.revokeObjectURL(url);
    showToast('📊 Report exported as CSV!');
  });

  // --- Admin send alerts ---
  $('btn-alerts').addEventListener('click', () => {
    const overdue = ORDERS.filter(o => o.status === 'Overdue').length;
    showToast(`🔔 Alerts sent to ${overdue} students with overdue orders!`);
  });

  // --- Logouts (all roles) ---
  $('admin-logout').addEventListener('click', doLogout);
  $('staff-logout').addEventListener('click', doLogout);

  // --- Staff update status ---
  $('btn-update-status').addEventListener('click', () => {
    const orderId   = $('staff-order-select').value;
    const newStatus = $('staff-status-select').value;
    const order = ORDERS.find(o => o.id === orderId);
    if (order) {
      order.status   = newStatus;
      order.progress = STATUS_PROGRESS[newStatus] || order.progress;
      renderStaffOrders();
      showToast(`✅ Order #${orderId} updated to "${newStatus}"`);
    }
  });

  // --- Bottom nav (including logout) ---
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      if (view === 'logout') { doLogout(); return; }
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      if (view === 'student') {
        renderStudentDashboard();
      } else if (view === 'history') {
        showToast('📋 History view coming soon!');
      } else if (view === 'profile') {
        showToast('👤 Profile settings coming soon!');
      }
    });
  });

  // --- Shake animation style ---
  const style = document.createElement('style');
  style.textContent = `
    @keyframes shake {
      0%,100% { transform: translateX(0); }
      20%      { transform: translateX(-8px); }
      40%      { transform: translateX(8px); }
      60%      { transform: translateX(-5px); }
      80%      { transform: translateX(5px); }
    }`;
  document.head.appendChild(style);

  showPage('page-login');
}

document.addEventListener('DOMContentLoaded', init);


