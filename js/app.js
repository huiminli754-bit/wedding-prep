// ========== 数据存储 ==========
function loadData(key, fallback) {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : fallback;
}

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

// ========== 婚礼倒计时 ==========
function initCountdown() {
  const dateInput = document.getElementById('wedding-date');
  const countdownEl = document.getElementById('countdown-days');

  const savedDate = localStorage.getItem('wedding-date');
  if (savedDate) dateInput.value = savedDate;

  dateInput.addEventListener('change', function () {
    localStorage.setItem('wedding-date', this.value);
    calcDays();
  });

  function calcDays() {
    if (!dateInput.value) { countdownEl.textContent = '--'; return; }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.ceil((new Date(dateInput.value) - today) / (1000 * 60 * 60 * 24));
    countdownEl.textContent = diff >= 0 ? diff : '已过';
  }

  calcDays();
}

// ========== 待办清单（分阶段） ==========
let tasks = loadData('tasks', null);

function initDefaultTasks() {
  if (tasks !== null) return;
  tasks = [];
  DEFAULT_CHECKLIST.forEach(stage => {
    stage.groups.forEach(group => {
      group.items.forEach(item => {
        tasks.push({
          name: item,
          stage: stage.stage,
          category: group.category,
          done: false,
          custom: false
        });
      });
    });
  });
  saveData('tasks', tasks);
}

function renderTasks() {
  const container = document.getElementById('checklist-container');
  const total = tasks.length;
  const done = tasks.filter(t => t.done).length;
  const percent = total > 0 ? (done / total * 100) : 0;

  document.getElementById('progress-text').textContent = done + '/' + total;
  document.getElementById('progress-bar').style.width = percent + '%';

  if (total === 0) {
    container.innerHTML = '<p style="text-align:center;color:#ccc;padding:40px 0;">还没有待办事项</p>';
    updateHomeStats();
    return;
  }

  const stages = [];
  const stageMap = {};
  tasks.forEach((task, index) => {
    const key = task.stage || '自定义';
    if (!stageMap[key]) {
      stageMap[key] = { stage: key, categories: {}, order: stages.length };
      stages.push(stageMap[key]);
    }
    if (!stageMap[key].categories[task.category || '自定义']) {
      stageMap[key].categories[task.category || '自定义'] = [];
    }
    stageMap[key].categories[task.category || '自定义'].push({ ...task, index });
  });

  const collapsed = loadData('collapsed-stages', {});

  let html = '';
  stages.forEach(stageData => {
    const allItems = Object.values(stageData.categories).flat();
    const stageDone = allItems.filter(t => t.done).length;
    const isCollapsed = collapsed[stageData.stage];
    const escapedStage = stageData.stage.replace(/'/g, "\\'");

    html += '<div class="stage-section">';
    html += '<div class="stage-title-row">';
    html += '<div class="stage-title ' + (isCollapsed ? 'collapsed' : '') + '" onclick="toggleStage(\'' + escapedStage + '\')">';
    html += '<span>' + stageData.stage + ' <span class="stage-count">' + stageDone + '/' + allItems.length + '</span></span>';
    html += '</div>';
    html += '<button class="edit-btn stage-edit-btn" onclick="editStage(\'' + escapedStage + '\')">✎</button>';
    html += '<button class="delete-btn stage-delete-btn" onclick="deleteStage(\'' + escapedStage + '\')">×</button>';
    html += '</div>';
    html += '<div class="stage-body ' + (isCollapsed ? 'hidden' : '') + '">';

    for (const cat in stageData.categories) {
      const escapedCat = cat.replace(/'/g, "\\'");
      html += '<div class="checklist-group">';
      html += '<div class="checklist-group-header">';
      html += '  <span class="checklist-group-title">' + cat + '</span>';
      html += '  <div class="checklist-group-actions">';
      html += '    <button class="edit-btn" onclick="editCategory(\'' + escapedStage + '\', \'' + escapedCat + '\')">✎</button>';
      html += '    <button class="delete-btn" onclick="deleteCategory(\'' + escapedStage + '\', \'' + escapedCat + '\')">×</button>';
      html += '  </div>';
      html += '</div>';
      stageData.categories[cat].forEach(task => {
        html += '<div class="task-item">';
        html += '  <div class="task-left">';
        html += '    <div class="task-checkbox ' + (task.done ? 'checked' : '') + '" onclick="toggleTask(' + task.index + ')"></div>';
        html += '    <span class="task-name ' + (task.done ? 'done' : '') + '">' + task.name + '</span>';
        html += '  </div>';
        html += '  <button class="edit-btn" onclick="editTask(' + task.index + ')">✎</button>';
        html += '  <button class="delete-btn" onclick="deleteTask(' + task.index + ')">×</button>';
        html += '</div>';
      });
      html += '</div>';
    }

    html += '</div></div>';
  });

  container.innerHTML = html;
  updateHomeStats();
  renderUpcoming();
}

function toggleStage(stageName) {
  const collapsed = loadData('collapsed-stages', {});
  collapsed[stageName] = !collapsed[stageName];
  saveData('collapsed-stages', collapsed);
  renderTasks();
}

function initStageSelect() {
  const datalist = document.getElementById('stage-list');
  const stageNames = DEFAULT_CHECKLIST.map(s => s.stage);
  datalist.innerHTML = stageNames.map(s => '<option value="' + s + '">').join('');
}

function addTask() {
  const input = document.getElementById('task-input');
  const stageSelect = document.getElementById('task-stage');
  const categoryInput = document.getElementById('task-category');
  const name = input.value.trim();
  const stage = stageSelect.value.trim() || '自定义';
  const category = categoryInput.value.trim() || '自定义';
  if (!name) return;

  tasks.push({ name: name, stage: stage, category: category, done: false, custom: true });
  saveData('tasks', tasks);
  input.value = '';
  stageSelect.value = '';
  categoryInput.value = '';
  renderTasks();
}

function editTask(index) {
  const newName = prompt('修改待办内容：', tasks[index].name);
  if (!newName || newName.trim() === '' || newName === tasks[index].name) return;
  tasks[index].name = newName.trim();
  saveData('tasks', tasks);
  renderTasks();
}

function toggleTask(index) {
  tasks[index].done = !tasks[index].done;
  saveData('tasks', tasks);
  renderTasks();
}

let deletedTasks = loadData('deleted-tasks', []);

function deleteTask(index) {
  const removed = tasks.splice(index, 1)[0];
  deletedTasks.push(removed);
  saveData('tasks', tasks);
  saveData('deleted-tasks', deletedTasks);
  renderTasks();
  renderDeleted();
}

function restoreTask(index) {
  const item = deletedTasks.splice(index, 1)[0];
  tasks.push(item);
  saveData('tasks', tasks);
  saveData('deleted-tasks', deletedTasks);
  renderTasks();
  renderDeleted();
}

function renderDeleted() {
  const list = document.getElementById('deleted-list');
  const countEl = document.getElementById('deleted-count');
  countEl.textContent = deletedTasks.length;

  if (deletedTasks.length === 0) {
    list.innerHTML = '<p style="text-align:center;color:#ccc;padding:20px 0;font-size:13px;">暂无删除记录</p>';
    return;
  }

  list.innerHTML = deletedTasks.map((t, i) =>
    '<div class="deleted-item">' +
    '  <div class="deleted-item-info">' +
    '    <div class="deleted-item-name">' + t.name + '</div>' +
    '    <div class="deleted-item-tag">' + (t.category || '') + '</div>' +
    '  </div>' +
    '  <button class="restore-btn" onclick="restoreTask(' + i + ')">恢复</button>' +
    '</div>'
  ).join('');
}

function toggleDeletedList() {
  const body = document.getElementById('deleted-body');
  const arrow = document.getElementById('deleted-arrow');
  body.classList.toggle('hidden');
  arrow.classList.toggle('open');
}

function editStage(stageName) {
  const newName = prompt('修改阶段名称：', stageName);
  if (!newName || newName.trim() === '' || newName === stageName) return;
  tasks.forEach(t => {
    if (t.stage === stageName) t.stage = newName.trim();
  });
  saveData('tasks', tasks);
  renderTasks();
}

function deleteStage(stageName) {
  if (!confirm('确定删除「' + stageName + '」整个阶段的所有待办吗？')) return;
  const removed = tasks.filter(t => t.stage === stageName);
  tasks = tasks.filter(t => t.stage !== stageName);
  deletedTasks = deletedTasks.concat(removed);
  saveData('tasks', tasks);
  saveData('deleted-tasks', deletedTasks);
  renderTasks();
  renderDeleted();
}

function editCategory(stageName, catName) {
  const newName = prompt('修改分类名称：', catName);
  if (!newName || newName.trim() === '' || newName === catName) return;
  tasks.forEach(t => {
    if (t.stage === stageName && t.category === catName) t.category = newName.trim();
  });
  saveData('tasks', tasks);
  renderTasks();
}

function deleteCategory(stageName, catName) {
  if (!confirm('确定删除「' + catName + '」分类下的所有待办吗？')) return;
  const removed = tasks.filter(t => t.stage === stageName && t.category === catName);
  tasks = tasks.filter(t => !(t.stage === stageName && t.category === catName));
  deletedTasks = deletedTasks.concat(removed);
  saveData('tasks', tasks);
  saveData('deleted-tasks', deletedTasks);
  renderTasks();
  renderDeleted();
}

function clearDeleted() {
  if (!confirm('确定清空所有已删除的记录吗？')) return;
  deletedTasks = [];
  saveData('deleted-tasks', deletedTasks);
  renderDeleted();
}

function resetChecklist() {
  if (!confirm('确定要重置清单吗？所有勾选状态将被清除。')) return;
  tasks = null;
  localStorage.removeItem('tasks');
  localStorage.removeItem('collapsed-stages');
  initDefaultTasks();
  renderTasks();
}

// ========== 首页近期待办 ==========
function renderUpcoming() {
  const container = document.getElementById('upcoming-tasks');
  const undone = tasks.filter(t => !t.done).slice(0, 8);

  if (undone.length === 0) {
    container.innerHTML = '<p style="text-align:center;color:#ccc;padding:20px 0;">所有待办都完成啦 🎉</p>';
    return;
  }

  container.innerHTML = undone.map(t => {
    const realIndex = tasks.indexOf(t);
    return '<div class="upcoming-item" onclick="toggleTask(' + realIndex + ')">' +
      '<div class="task-checkbox"></div>' +
      '<span class="upcoming-item-text">' + t.name + '</span>' +
      '<span class="upcoming-item-tag">' + (t.category || '') + '</span>' +
      '</div>';
  }).join('');
}

function switchTab(tabName) {
  document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelector('.tab-item[data-tab="' + tabName + '"]').classList.add('active');
  document.getElementById('page-' + tabName).classList.add('active');
  document.getElementById('header-title').textContent = PAGE_TITLES[tabName] || '💍 备婚助手';
}

function toggleUpcoming() {
  const container = document.getElementById('upcoming-tasks');
  const arrow = document.getElementById('upcoming-arrow');
  container.classList.toggle('hidden');
  arrow.classList.toggle('collapsed');
}

// ========== 预算管理 ==========
let expenses = loadData('expenses', []);

const CHART_COLORS = [
  '#d4789c', '#e8a0bf', '#f2c4d3', '#a8d8ea', '#7ec8e3',
  '#f9d56e', '#f3a683', '#e77f67', '#cf6a87', '#786fa6', '#574b90'
];

function initBudget() {
  const budgetInput = document.getElementById('total-budget');
  const saved = localStorage.getItem('total-budget');
  if (saved) budgetInput.value = saved;

  budgetInput.addEventListener('change', function () {
    localStorage.setItem('total-budget', this.value);
    renderBudget();
  });
}

function renderBudget() {
  const list = document.getElementById('expense-list');
  const totalBudget = parseFloat(localStorage.getItem('total-budget')) || 0;
  const spent = expenses.reduce((sum, e) => sum + e.amount, 0);
  const percent = totalBudget > 0 ? Math.min((spent / totalBudget) * 100, 100) : 0;

  document.getElementById('budget-bar').style.width = percent + '%';
  document.getElementById('spent-amount').textContent = '¥' + spent.toLocaleString();
  document.getElementById('remain-amount').textContent = '¥' + Math.max(totalBudget - spent, 0).toLocaleString();

  if (expenses.length === 0) {
    list.innerHTML = '<p style="text-align:center;color:#ccc;padding:40px 0;">还没有支出记录</p>';
    document.getElementById('budget-chart-section').style.display = 'none';
  } else {
    list.innerHTML = expenses.map((e, i) =>
      '<div class="expense-item">' +
      '  <div class="expense-info">' +
      '    <span class="expense-category-tag">' + (e.category || '其他') + '</span>' +
      '    <span class="expense-name">' + e.name + '</span>' +
      '  </div>' +
      '  <span class="expense-amount">¥' + e.amount.toLocaleString() + '</span>' +
      '  <button class="delete-btn" onclick="deleteExpense(' + i + ')">×</button>' +
      '</div>'
    ).join('');

    renderBudgetChart();
  }

  updateHomeStats();
}

function renderBudgetChart() {
  const chartSection = document.getElementById('budget-chart-section');
  const canvas = document.getElementById('budget-chart');
  const legendEl = document.getElementById('chart-legend');

  const categoryMap = {};
  expenses.forEach(e => {
    const cat = e.category || '其他';
    categoryMap[cat] = (categoryMap[cat] || 0) + e.amount;
  });

  const categories = Object.keys(categoryMap);
  const amounts = Object.values(categoryMap);
  const total = amounts.reduce((a, b) => a + b, 0);

  if (total === 0) {
    chartSection.style.display = 'none';
    return;
  }

  chartSection.style.display = 'block';

  const ctx = canvas.getContext('2d');
  const size = Math.min(canvas.width, canvas.height);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 10;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  let startAngle = -Math.PI / 2;
  categories.forEach((cat, i) => {
    const slice = (amounts[i] / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startAngle, startAngle + slice);
    ctx.closePath();
    ctx.fillStyle = CHART_COLORS[i % CHART_COLORS.length];
    ctx.fill();
    startAngle += slice;
  });

  // 中心白圆
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.55, 0, Math.PI * 2);
  ctx.fillStyle = 'white';
  ctx.fill();

  ctx.fillStyle = '#333';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('¥' + total.toLocaleString(), cx, cy);

  legendEl.innerHTML = '<div class="chart-legend">' + categories.map((cat, i) =>
    '<div class="legend-item">' +
    '<span class="legend-dot" style="background:' + CHART_COLORS[i % CHART_COLORS.length] + '"></span>' +
    '<span>' + cat + ' ¥' + categoryMap[cat].toLocaleString() + ' (' + Math.round(categoryMap[cat] / total * 100) + '%)</span>' +
    '</div>'
  ).join('') + '</div>';
}

function addExpense() {
  const nameInput = document.getElementById('expense-name');
  const amountInput = document.getElementById('expense-amount');
  const categorySelect = document.getElementById('expense-category');
  const name = nameInput.value.trim();
  const amount = parseFloat(amountInput.value);
  const category = categorySelect.value;
  if (!name || !amount || amount <= 0) return;

  expenses.push({ name: name, amount: amount, category: category });
  saveData('expenses', expenses);
  nameInput.value = '';
  amountInput.value = '';
  renderBudget();
}

function deleteExpense(index) {
  expenses.splice(index, 1);
  saveData('expenses', expenses);
  renderBudget();
}

// ========== 宾客管理 ==========
let guests = loadData('guests', []);
let guestFilter = 'all';

function renderGuests() {
  const list = document.getElementById('guest-list');
  let filtered = guests;
  if (guestFilter === '男方' || guestFilter === '女方') {
    filtered = guests.filter(g => g.side === guestFilter);
  } else if (guestFilter === 'confirmed') {
    filtered = guests.filter(g => g.confirmed);
  }

  if (filtered.length === 0) {
    list.innerHTML = '<p style="text-align:center;color:#ccc;padding:40px 0;">暂无宾客</p>';
  } else {
    list.innerHTML = filtered.map(g => {
      const realIndex = guests.indexOf(g);
      return '<div class="guest-item">' +
        '  <div class="guest-info">' +
        '    <span class="guest-item-name">' + g.name + '</span>' +
        '    <span class="guest-side-tag">' + g.side + '</span>' +
        (g.table ? '    <span class="guest-table-tag">桌' + g.table + '</span>' : '') +
        '  </div>' +
        '  <div class="guest-actions">' +
        '    <input type="number" class="table-select" placeholder="桌号" value="' + (g.table ? g.table : '') + '" onchange="updateTable(' + realIndex + ', this.value)">' +
        '    <input type="number" class="gift-input" placeholder="礼金" value="' + (g.gift ? g.gift : '') + '" onchange="updateGift(' + realIndex + ', this.value)">' +
        '    <button class="confirm-btn ' + (g.confirmed ? 'confirmed' : '') + '" onclick="toggleConfirm(' + realIndex + ')">' +
        (g.confirmed ? '已确认' : '未确认') +
        '    </button>' +
        '    <button class="delete-btn" onclick="deleteGuest(' + realIndex + ')">×</button>' +
        '  </div>' +
        '</div>';
    }).join('');
  }

  document.getElementById('guest-total').textContent = guests.length;
  document.getElementById('guest-confirmed').textContent = guests.filter(g => g.confirmed).length;
  const totalGift = guests.reduce((sum, g) => sum + (g.gift || 0), 0);
  document.getElementById('gift-total').textContent = '¥' + totalGift.toLocaleString();

  updateHomeStats();
}

function addGuest() {
  const nameInput = document.getElementById('guest-name');
  const side = document.getElementById('guest-side').value;
  const tableInput = document.getElementById('guest-table');
  const name = nameInput.value.trim();
  const table = parseInt(tableInput.value) || 0;
  if (!name) return;

  guests.push({ name: name, side: side, confirmed: false, gift: 0, table: table });
  saveData('guests', guests);
  nameInput.value = '';
  tableInput.value = '';
  renderGuests();
}

function toggleConfirm(index) {
  guests[index].confirmed = !guests[index].confirmed;
  saveData('guests', guests);
  renderGuests();
}

function updateGift(index, value) {
  guests[index].gift = parseFloat(value) || 0;
  saveData('guests', guests);
  renderGuests();
}

function updateTable(index, value) {
  guests[index].table = parseInt(value) || 0;
  saveData('guests', guests);
  renderGuests();
}

function deleteGuest(index) {
  guests.splice(index, 1);
  saveData('guests', guests);
  renderGuests();
}

// ========== 首页统计 ==========
function updateHomeStats() {
  const done = tasks.filter(t => t.done).length;
  document.getElementById('stat-tasks').textContent = done + '/' + tasks.length;

  const spent = expenses.reduce((sum, e) => sum + e.amount, 0);
  document.getElementById('stat-budget').textContent = '¥' + spent.toLocaleString();

  document.getElementById('stat-guests').textContent = guests.length;
}

// ========== 页面切换 ==========
const PAGE_TITLES = {
  home: '💍 备婚助手',
  checklist: '✅ 待办清单',
  budget: '💰 预算管理',
  guests: '👥 宾客管理'
};

function initTabs() {
  const tabs = document.querySelectorAll('.tab-item');
  const pages = document.querySelectorAll('.page');
  const headerTitle = document.getElementById('header-title');

  tabs.forEach(tab => {
    tab.addEventListener('click', function () {
      tabs.forEach(t => t.classList.remove('active'));
      pages.forEach(p => p.classList.remove('active'));

      this.classList.add('active');
      const tabName = this.dataset.tab;
      document.getElementById('page-' + tabName).classList.add('active');
      headerTitle.textContent = PAGE_TITLES[tabName] || '💍 备婚助手';
    });
  });
}

// ========== 宾客筛选 ==========
function initGuestFilter() {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      this.classList.add('active');
      guestFilter = this.dataset.filter;
      renderGuests();
    });
  });
}

// ========== 初始化 ==========
document.addEventListener('DOMContentLoaded', function () {
  initDefaultTasks();
  initStageSelect();
  initCountdown();
  initTabs();
  initBudget();
  initGuestFilter();

  document.getElementById('add-task-btn').addEventListener('click', addTask);
  document.getElementById('task-input').addEventListener('keypress', function (e) {
    if (e.key === 'Enter') addTask();
  });
  document.getElementById('reset-checklist-btn').addEventListener('click', resetChecklist);
  document.getElementById('clear-deleted-btn').addEventListener('click', clearDeleted);

  document.getElementById('add-expense-btn').addEventListener('click', addExpense);
  document.getElementById('add-guest-btn').addEventListener('click', addGuest);

  renderTasks();
  renderDeleted();
  renderBudget();
  renderGuests();
});
