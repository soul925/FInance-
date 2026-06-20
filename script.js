/* ============================================================
   FinFlow — Personal Finance Application
   Vanilla JS — LocalStorage Persistence
   ============================================================ */

'use strict';

// ==================== STATE ====================

const DB = {
  transactions: [],
  loans: [],
  budgets: [],
  goals: [],
  investments: [],
  bills: [],
  categories: [],
  networth: { cash:0, bank:0, vehicle:0, gold:0, other:0, otherLiab:0, history:[] },
  settings: { salary:0, savingsPct:20, emergency:100000, name:'' }
};

const DEFAULT_CATEGORIES = [
  { id:'salary', name:'Salary', type:'income' },
  { id:'freelance', name:'Freelance', type:'income' },
  { id:'investment_return', name:'Investment Return', type:'income' },
  { id:'rent', name:'Rent', type:'expense' },
  { id:'food', name:'Food', type:'expense' },
  { id:'petrol', name:'Petrol', type:'expense' },
  { id:'utilities', name:'Utilities', type:'expense' },
  { id:'emi_edu', name:'Education Loan EMI', type:'expense' },
  { id:'emi_bike', name:'Bike EMI', type:'expense' },
  { id:'entertainment', name:'Entertainment', type:'expense' },
  { id:'shopping', name:'Shopping', type:'expense' },
  { id:'medical', name:'Medical', type:'expense' },
  { id:'travel', name:'Travel', type:'expense' },
  { id:'investments', name:'Investments', type:'expense' },
  { id:'emergency_fund', name:'Emergency Fund', type:'expense' },
  { id:'insurance', name:'Insurance', type:'expense' },
  { id:'miscellaneous', name:'Miscellaneous', type:'expense' },
  { id:'education', name:'Education', type:'expense' },
];

const CATEGORY_ICONS = {
  salary:'💼', freelance:'💻', investment_return:'📈', rent:'🏠', food:'🍽️',
  petrol:'⛽', utilities:'💡', emi_edu:'🎓', emi_bike:'🏍️', entertainment:'🎬',
  shopping:'🛍️', medical:'🏥', travel:'✈️', investments:'📊', emergency_fund:'🔒',
  insurance:'🛡️', miscellaneous:'📦', education:'📚', default:'💳',
};

let currentPage = 'dashboard';
let editingTxnId = null;
let editingLoanId = null;
let editingGoalId = null;
let editingInvestId = null;
let editingBillId = null;
let editingCatId = null;
const charts = {};

// ==================== INIT ====================

function init() {
  loadFromStorage();
  if (DB.categories.length === 0) DB.categories = JSON.parse(JSON.stringify(DEFAULT_CATEGORIES));
  populateMonthFilters();
  setupNavigation();
  renderAll();
  loadSettings();
  // Show today's date in txn modal by default
  document.getElementById('txnDate').value = today();
}

function today() {
  return new Date().toISOString().slice(0,10);
}

// ==================== STORAGE ====================

function saveToStorage() {
  Object.keys(DB).forEach(k => localStorage.setItem('ff_' + k, JSON.stringify(DB[k])));
}

function loadFromStorage() {
  Object.keys(DB).forEach(k => {
    const v = localStorage.getItem('ff_' + k);
    if (v) {
      try { DB[k] = JSON.parse(v); } catch(e) {}
    }
  });
}

// ==================== NAVIGATION ====================

function setupNavigation() {
  document.querySelectorAll('.nav-item').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      const page = el.dataset.page;
      switchPage(page);
      if (window.innerWidth <= 768) toggleSidebar(false);
    });
  });
}

function switchPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + page)?.classList.add('active');
  document.querySelector(`.nav-item[data-page="${page}"]`)?.classList.add('active');
  currentPage = page;
  renderPageContent(page);
}

function renderPageContent(page) {
  const map = {
    dashboard: renderDashboard,
    transactions: renderTransactions,
    analytics: renderAnalytics,
    budget: renderBudget,
    loans: renderLoans,
    goals: renderGoals,
    investments: renderInvestments,
    networth: renderNetWorth,
    bills: renderBills,
    categories: renderCategories,
    settings: () => {}
  };
  map[page]?.();
}

function renderAll() {
  renderDashboard();
  populateCategorySelects();
  populateMonthFilters();
}

function toggleSidebar(force) {
  const sb = document.getElementById('sidebar');
  const ov = document.getElementById('sidebarOverlay');
  const isOpen = typeof force === 'boolean' ? force : !sb.classList.contains('open');
  sb.classList.toggle('open', isOpen);
  ov.classList.toggle('open', isOpen);
}

// ==================== MONTH FILTERS ====================

function populateMonthFilters() {
  const months = ['January','February','March','April','May','June',
                  'July','August','September','October','November','December'];
  const now = new Date();
  const currentYM = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;

  // Generate last 24 months
  const options = [];
  for (let i = 0; i < 24; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    const label = `${months[d.getMonth()]} ${d.getFullYear()}`;
    options.push({ val, label });
  }

  ['dashMonthFilter','budgetMonthFilter'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = options.map((o,i) => `<option value="${o.val}"${i===0?' selected':''}>${o.label}</option>`).join('');
  });

  const filterMonth = document.getElementById('filterMonth');
  if (filterMonth) {
    filterMonth.innerHTML = `<option value="">All Months</option>` +
      months.map((m,i) => `<option value="${i+1}">${m}</option>`).join('');
  }

  const filterYear = document.getElementById('filterYear');
  if (filterYear) {
    const years = [...new Set(DB.transactions.map(t => new Date(t.date).getFullYear()))];
    if (!years.includes(now.getFullYear())) years.unshift(now.getFullYear());
    years.sort((a,b)=>b-a);
    filterYear.innerHTML = `<option value="">All Years</option>` +
      years.map(y => `<option value="${y}">${y}</option>`).join('');
  }

  const analyticsYear = document.getElementById('analyticsYear');
  if (analyticsYear) {
    const years = [...new Set(DB.transactions.map(t => new Date(t.date).getFullYear()))];
    if (!years.includes(now.getFullYear())) years.unshift(now.getFullYear());
    years.sort((a,b)=>b-a);
    analyticsYear.innerHTML = years.map(y => `<option value="${y}">${y}</option>`).join('');
  }
}

// ==================== CATEGORY SELECTS ====================

function populateCategorySelects() {
  const cats = DB.categories;

  ['txnCategory','filterCategory','budgetCategory'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const isFilter = id === 'filterCategory';
    el.innerHTML = (isFilter ? `<option value="">All Categories</option>` : '') +
      cats.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  });
}

// ==================== FORMATTERS ====================

function fmt(n) {
  if (n === undefined || n === null || isNaN(n)) return '₹0';
  const abs = Math.abs(n);
  let str;
  if (abs >= 10000000) str = (n/10000000).toFixed(2) + 'Cr';
  else if (abs >= 100000) str = (n/100000).toFixed(2) + 'L';
  else if (abs >= 1000) str = (n/1000).toFixed(1) + 'K';
  else str = n.toFixed(0);
  return '₹' + str;
}

function fmtFull(n) {
  if (isNaN(n)) return '₹0';
  return '₹' + Math.abs(n).toLocaleString('en-IN');
}

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});
}

function catName(id) {
  return DB.categories.find(c=>c.id===id)?.name || id;
}

function catIcon(id) {
  return CATEGORY_ICONS[id] || CATEGORY_ICONS.default;
}

// ==================== DATA HELPERS ====================

function txnsForMonth(ym) {
  return DB.transactions.filter(t => t.date.startsWith(ym));
}

function txnsForYear(year) {
  return DB.transactions.filter(t => t.date.startsWith(String(year)));
}

function sumIncome(txns) { return txns.filter(t=>t.amount>0).reduce((s,t)=>s+t.amount,0); }
function sumExpense(txns) { return txns.filter(t=>t.amount<0).reduce((s,t)=>s+Math.abs(t.amount),0); }

function getSelectedMonth() {
  return document.getElementById('dashMonthFilter')?.value || currentYM();
}

function currentYM() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
}

// ==================== DASHBOARD ====================

function renderDashboard() {
  const ym = getSelectedMonth();
  const [year, month] = ym.split('-').map(Number);
  const txns = txnsForMonth(ym);
  const allTxns = DB.transactions;

  const income = sumIncome(txns);
  const expense = sumExpense(txns);
  const savings = income - expense;
  const savingsRate = income > 0 ? (savings/income)*100 : 0;

  // Emergency fund from categories tagged as emergency_fund
  const efTxns = allTxns.filter(t=>t.category==='emergency_fund');
  const efBalance = efTxns.reduce((s,t)=>s+t.amount,0);

  // Investments balance
  const investBalance = DB.investments.reduce((s,i)=>s+i.currentValue,0);

  // Total loan outstanding
  const totalLoan = DB.loans.reduce((s,l)=>s+calcLoanRemaining(l),0);

  // Net worth
  const nw = calcNetWorth();

  // Update month label
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  document.getElementById('dashMonthLabel').textContent = `${months[month-1]} ${year} Overview`;

  // KPI Cards
  const kpis = [
    { label:'Monthly Income', value:fmt(income), sub: fmtFull(income), icon:'💰', cls:'kpi-green' },
    { label:'Monthly Expenses', value:fmt(expense), sub: fmtFull(expense), icon:'💸', cls:'kpi-red' },
    { label:'Monthly Savings', value:fmt(savings), sub: savingsRate.toFixed(1)+'% rate', icon:'🏦', cls: savings>=0?'kpi-teal':'kpi-red' },
    { label:'Savings Rate', value:savingsRate.toFixed(1)+'%', sub: DB.settings.savingsPct+'% target', icon:'📊', cls:'kpi-blue' },
    { label:'Emergency Fund', value:fmt(efBalance), sub: `${Math.min(100,(efBalance/DB.settings.emergency*100)).toFixed(0)}% of target`, icon:'🔒', cls:'kpi-yellow' },
    { label:'Investment Balance', value:fmt(investBalance), sub: DB.investments.length+' holdings', icon:'📈', cls:'kpi-purple' },
    { label:'Total Loan Balance', value:fmt(totalLoan), sub: DB.loans.length+' active loans', icon:'🏦', cls: totalLoan>0?'kpi-red':'kpi-green' },
    { label:'Net Worth', value:fmt(nw), sub: nw>=0?'Positive net worth':'Negative net worth', icon:'🌟', cls: nw>=0?'kpi-green':'kpi-red' },
  ];

  document.getElementById('kpiGrid').innerHTML = kpis.map(k => `
    <div class="kpi-card ${k.cls}">
      <div class="kpi-icon">${k.icon}</div>
      <div class="kpi-label">${k.label}</div>
      <div class="kpi-value">${k.value}</div>
      <div class="kpi-sub">${k.sub}</div>
    </div>
  `).join('');

  // Health Score
  renderHealthScore(income, expense, efBalance, totalLoan);

  // Charts
  renderDashboardCharts(ym);

  // Recent Transactions
  const recent = [...DB.transactions].sort((a,b)=>new Date(b.date)-new Date(a.date)).slice(0,8);
  document.getElementById('recentTransactions').innerHTML = recent.length
    ? recent.map(t => renderTxnItem(t, true)).join('')
    : '<div class="empty-state"><div class="empty-state-icon">📭</div><h3>No transactions yet</h3><p>Add your first transaction to get started</p></div>';
}

function renderHealthScore(income, expense, efBalance, totalLoan) {
  const settings = DB.settings;
  const savingsRate = income > 0 ? ((income-expense)/income)*100 : 0;
  const debtRatio = income > 0 ? (totalLoan/(income*12))*100 : 100;
  const efMonths = expense > 0 ? efBalance/expense : 0;

  let savingsScore = Math.min(savingsRate/settings.savingsPct, 1) * 40;
  let debtScore = Math.max(0, 1 - debtRatio/300) * 30;
  let efScore = Math.min(efMonths/6, 1) * 30;
  const total = Math.round(savingsScore + debtScore + efScore);

  const badge = total >= 80 ? 'Excellent' : total >= 60 ? 'Good' : total >= 40 ? 'Average' : 'Poor';
  const badgeColors = { Excellent:'var(--green)', Good:'var(--teal)', Average:'var(--yellow)', Poor:'var(--red)' };

  document.getElementById('healthScore').textContent = total;
  const badgeEl = document.getElementById('healthBadge');
  badgeEl.textContent = badge;
  badgeEl.style.background = badgeColors[badge] + '20';
  badgeEl.style.color = badgeColors[badge];
  badgeEl.style.borderColor = badgeColors[badge] + '50';

  document.getElementById('hbSavings').style.width = Math.min(savingsScore/40*100,100)+'%';
  document.getElementById('hbDebt').style.width = Math.min(debtScore/30*100,100)+'%';
  document.getElementById('hbEmergency').style.width = Math.min(efScore/30*100,100)+'%';
  document.getElementById('hbSavingsVal').textContent = savingsRate.toFixed(0)+'%';
  document.getElementById('hbDebtVal').textContent = debtRatio.toFixed(0)+'%';
  document.getElementById('hbEmergencyVal').textContent = efMonths.toFixed(1)+'mo';
}

function renderDashboardCharts(ym) {
  // 1. Income vs Expense (last 6 months)
  const months6 = getLast6Months(ym);
  const ieData = months6.map(m => {
    const t = txnsForMonth(m);
    return { income: sumIncome(t), expense: sumExpense(t) };
  });
  const ieLabels = months6.map(m => {
    const [y,mo] = m.split('-');
    return ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(mo)-1];
  });

  destroyChart('incomeExpenseChart');
  charts.incomeExpenseChart = new Chart(document.getElementById('incomeExpenseChart'), {
    type:'bar',
    data: {
      labels: ieLabels,
      datasets:[
        { label:'Income', data:ieData.map(d=>d.income), backgroundColor:'rgba(16,185,129,0.7)', borderRadius:6 },
        { label:'Expense', data:ieData.map(d=>d.expense), backgroundColor:'rgba(239,68,68,0.6)', borderRadius:6 }
      ]
    },
    options: chartDefaults({ plugins:{ legend:{ display:true } } })
  });

  // 2. Expense Pie
  const txns = txnsForMonth(ym).filter(t=>t.amount<0);
  const catMap = {};
  txns.forEach(t => { catMap[t.category] = (catMap[t.category]||0) + Math.abs(t.amount); });
  const pieLabels = Object.keys(catMap).map(catName);
  const pieData = Object.values(catMap);
  const pieColors = ['#6366f1','#ec4899','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ef4444','#14b8a6','#f97316','#06b6d4'];

  destroyChart('expensePieChart');
  charts.expensePieChart = new Chart(document.getElementById('expensePieChart'), {
    type:'doughnut',
    data: { labels:pieLabels, datasets:[{ data:pieData, backgroundColor:pieColors, borderWidth:0, hoverOffset:8 }] },
    options: { ...chartDefaults(), cutout:'60%' }
  });

  // 3. Savings Trend (last 6 months)
  const savData = months6.map(m => {
    const t = txnsForMonth(m);
    return sumIncome(t) - sumExpense(t);
  });

  destroyChart('savingsTrendChart');
  charts.savingsTrendChart = new Chart(document.getElementById('savingsTrendChart'), {
    type:'line',
    data: {
      labels: ieLabels,
      datasets:[{
        label:'Savings', data: savData,
        borderColor:'#6366f1', backgroundColor:'rgba(99,102,241,0.1)',
        fill:true, tension:0.4, pointBackgroundColor:'#6366f1', pointRadius:4
      }]
    },
    options: chartDefaults()
  });

  // 4. Top Spending Categories
  const allCatMap = {};
  DB.transactions.filter(t=>t.amount<0).forEach(t => {
    allCatMap[t.category] = (allCatMap[t.category]||0) + Math.abs(t.amount);
  });
  const sorted = Object.entries(allCatMap).sort((a,b)=>b[1]-a[1]).slice(0,6);

  destroyChart('topCategoriesChart');
  charts.topCategoriesChart = new Chart(document.getElementById('topCategoriesChart'), {
    type:'bar',
    data: {
      labels: sorted.map(([k])=>catName(k)),
      datasets:[{ label:'Total Spent', data:sorted.map(([,v])=>v),
        backgroundColor:pieColors, borderRadius:6 }]
    },
    options: { ...chartDefaults({ indexAxis:'y' }), plugins:{ legend:{ display:false } } }
  });
}

// ==================== TRANSACTIONS ====================

function renderTransactions() {
  populateCategorySelects();
  populateMonthFilters();

  const search = document.getElementById('searchTxn').value.toLowerCase();
  const month = document.getElementById('filterMonth').value;
  const year = document.getElementById('filterYear').value;
  const category = document.getElementById('filterCategory').value;
  const type = document.getElementById('filterType').value;

  let txns = [...DB.transactions].sort((a,b)=>new Date(b.date)-new Date(a.date));

  if (search) txns = txns.filter(t => (t.description||'').toLowerCase().includes(search) || catName(t.category).toLowerCase().includes(search));
  if (month) txns = txns.filter(t => new Date(t.date).getMonth()+1 === parseInt(month));
  if (year) txns = txns.filter(t => new Date(t.date).getFullYear() === parseInt(year));
  if (category) txns = txns.filter(t => t.category === category);
  if (type === 'income') txns = txns.filter(t=>t.amount>0);
  if (type === 'expense') txns = txns.filter(t=>t.amount<0);

  document.getElementById('txnCount').textContent = `${txns.length} transaction${txns.length!==1?'s':''}`;
  document.getElementById('transactionList').innerHTML = txns.length
    ? txns.map(t => renderTxnItem(t, false)).join('')
    : '<div class="empty-state"><div class="empty-state-icon">📭</div><h3>No transactions found</h3><p>Try adjusting your filters</p></div>';
}

function renderTxnItem(t, compact) {
  const isIncome = t.amount > 0;
  const icon = catIcon(t.category);
  return `
    <div class="txn-item">
      <div class="txn-icon ${isIncome?'income':'expense'}">${icon}</div>
      <div>
        <div class="txn-desc">${t.description || catName(t.category)}</div>
        <div class="txn-cat">${catName(t.category)}</div>
      </div>
      <div class="txn-date">${fmtDate(t.date)}</div>
      <div>
        <div class="txn-amount ${isIncome?'income':'expense'}">${isIncome?'+':'-'}${fmtFull(t.amount)}</div>
        ${!compact ? `<div class="txn-actions">
          <button class="btn-icon" onclick="editTransaction('${t.id}')" title="Edit">✏️</button>
          <button class="btn-icon" onclick="deleteTransaction('${t.id}')" title="Delete">🗑️</button>
        </div>` : ''}
      </div>
    </div>`;
}

function openAddTransaction() {
  editingTxnId = null;
  document.getElementById('txnModalTitle').textContent = 'Add Transaction';
  document.getElementById('txnDate').value = today();
  document.getElementById('txnDesc').value = '';
  document.getElementById('txnAmount').value = '';
  populateCategorySelects();
  openModal('txnModal');
}

function editTransaction(id) {
  const t = DB.transactions.find(t=>t.id===id);
  if (!t) return;
  editingTxnId = id;
  document.getElementById('txnModalTitle').textContent = 'Edit Transaction';
  document.getElementById('txnDate').value = t.date;
  populateCategorySelects();
  document.getElementById('txnCategory').value = t.category;
  document.getElementById('txnDesc').value = t.description || '';
  document.getElementById('txnAmount').value = t.amount;
  openModal('txnModal');
}

function saveTransaction() {
  const date = document.getElementById('txnDate').value;
  const category = document.getElementById('txnCategory').value;
  const description = document.getElementById('txnDesc').value.trim();
  const amount = parseFloat(document.getElementById('txnAmount').value);

  if (!date || !category || isNaN(amount)) return toast('Please fill in all required fields', 'error');

  if (editingTxnId) {
    const idx = DB.transactions.findIndex(t=>t.id===editingTxnId);
    DB.transactions[idx] = { ...DB.transactions[idx], date, category, description, amount };
    toast('Transaction updated ✓');
  } else {
    DB.transactions.push({ id: uid(), date, category, description, amount });
    toast('Transaction added ✓');
  }

  saveToStorage();
  closeModal('txnModal');
  renderAll();
  if (currentPage === 'transactions') renderTransactions();
}

function deleteTransaction(id) {
  if (!confirm('Delete this transaction?')) return;
  DB.transactions = DB.transactions.filter(t=>t.id!==id);
  saveToStorage();
  renderAll();
  if (currentPage === 'transactions') renderTransactions();
  toast('Transaction deleted');
}

// ==================== ANALYTICS ====================

function renderAnalytics() {
  populateMonthFilters();
  const year = parseInt(document.getElementById('analyticsYear')?.value || new Date().getFullYear());
  const txns = txnsForYear(year);
  const income = sumIncome(txns);
  const expense = sumExpense(txns);
  const savings = income - expense;

  document.getElementById('analyticsKpi').innerHTML = `
    <div class="kpi-card kpi-green"><div class="kpi-icon">💰</div><div class="kpi-label">Yearly Income</div><div class="kpi-value">${fmt(income)}</div><div class="kpi-sub">${fmtFull(income)}</div></div>
    <div class="kpi-card kpi-red"><div class="kpi-icon">💸</div><div class="kpi-label">Yearly Expenses</div><div class="kpi-value">${fmt(expense)}</div><div class="kpi-sub">${fmtFull(expense)}</div></div>
    <div class="kpi-card kpi-teal"><div class="kpi-icon">🏦</div><div class="kpi-label">Yearly Savings</div><div class="kpi-value">${fmt(savings)}</div><div class="kpi-sub">${income>0?(savings/income*100).toFixed(1)+'%':'--%'} rate</div></div>
    <div class="kpi-card kpi-blue"><div class="kpi-icon">📊</div><div class="kpi-label">Avg Monthly Expense</div><div class="kpi-value">${fmt(expense/12)}</div><div class="kpi-sub">per month</div></div>
  `;

  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const monthData = months.map((m,i) => {
    const ym = `${year}-${String(i+1).padStart(2,'0')}`;
    const t = txnsForMonth(ym);
    return { income:sumIncome(t), expense:sumExpense(t) };
  });

  destroyChart('yearlyIEChart');
  charts.yearlyIEChart = new Chart(document.getElementById('yearlyIEChart'), {
    type:'bar',
    data:{
      labels:months,
      datasets:[
        {label:'Income',data:monthData.map(d=>d.income),backgroundColor:'rgba(16,185,129,0.7)',borderRadius:6},
        {label:'Expense',data:monthData.map(d=>d.expense),backgroundColor:'rgba(239,68,68,0.6)',borderRadius:6}
      ]
    },
    options:chartDefaults({plugins:{legend:{display:true}}})
  });

  destroyChart('monthlySpendChart');
  charts.monthlySpendChart = new Chart(document.getElementById('monthlySpendChart'), {
    type:'line',
    data:{
      labels:months,
      datasets:[{
        label:'Spending',data:monthData.map(d=>d.expense),
        borderColor:'#ef4444',backgroundColor:'rgba(239,68,68,0.1)',
        fill:true,tension:0.4,pointBackgroundColor:'#ef4444',pointRadius:4
      }]
    },
    options:chartDefaults()
  });

  destroyChart('yearlySavingsChart');
  charts.yearlySavingsChart = new Chart(document.getElementById('yearlySavingsChart'), {
    type:'bar',
    data:{
      labels:months,
      datasets:[{
        label:'Savings',data:monthData.map(d=>d.income-d.expense),
        backgroundColor:monthData.map(d=>d.income-d.expense>=0?'rgba(99,102,241,0.7)':'rgba(239,68,68,0.6)'),
        borderRadius:6
      }]
    },
    options:chartDefaults()
  });

  // Category pie for year
  const catMap = {};
  txns.filter(t=>t.amount<0).forEach(t=>{catMap[t.category]=(catMap[t.category]||0)+Math.abs(t.amount);});
  const pieColors=['#6366f1','#ec4899','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ef4444','#14b8a6','#f97316','#06b6d4'];

  destroyChart('analyticsPieChart');
  charts.analyticsPieChart = new Chart(document.getElementById('analyticsPieChart'),{
    type:'doughnut',
    data:{
      labels:Object.keys(catMap).map(catName),
      datasets:[{data:Object.values(catMap),backgroundColor:pieColors,borderWidth:0,hoverOffset:8}]
    },
    options:{...chartDefaults(),cutout:'60%'}
  });
}

// ==================== BUDGET ====================

function renderBudget() {
  const ym = document.getElementById('budgetMonthFilter')?.value || currentYM();
  document.getElementById('budgetMonthLabel').textContent = ym;

  const txns = txnsForMonth(ym).filter(t=>t.amount<0);
  const budgets = DB.budgets.filter(b=>b.month===ym);

  if (budgets.length === 0) {
    document.getElementById('budgetList').innerHTML = `
      <div class="empty-state"><div class="empty-state-icon">📋</div>
        <h3>No budgets set for this month</h3>
        <p>Click "+ Set Budget" to create spending limits</p>
      </div>`;
    return;
  }

  document.getElementById('budgetList').innerHTML = budgets.map(b => {
    const spent = txns.filter(t=>t.category===b.category).reduce((s,t)=>s+Math.abs(t.amount),0);
    const pct = b.amount > 0 ? (spent/b.amount)*100 : 0;
    const remaining = b.amount - spent;
    const cls = pct>=100?'over':pct>=80?'warn':'safe';
    const pctCls = pct>=100?'pct-over':pct>=80?'pct-warn':'pct-safe';
    return `
      <div class="budget-card">
        <div class="budget-header">
          <div class="budget-name">${catIcon(b.category)} ${catName(b.category)}</div>
          <div class="txn-actions">
            <button class="btn-icon" onclick="deleteBudget('${b.id}')">🗑️</button>
          </div>
        </div>
        <div class="budget-amounts">
          <span><span>Budget</span><strong>${fmtFull(b.amount)}</strong></span>
          <span><span>Spent</span><strong class="text-red">${fmtFull(spent)}</strong></span>
          <span><span>Remaining</span><strong class="${remaining>=0?'text-green':'text-red'}">${remaining>=0?fmtFull(remaining):'-'+fmtFull(-remaining)}</strong></span>
        </div>
        <div class="budget-bar-wrap">
          <div class="budget-bar ${cls}" style="width:${Math.min(pct,100)}%"></div>
        </div>
        <div class="budget-pct ${pctCls}">${pct.toFixed(1)}% used${pct>=100?' — Over Budget!':pct>=80?' — Near Limit':''}</div>
      </div>`;
  }).join('');
}

function openBudgetModal() {
  populateCategorySelects();
  document.getElementById('budgetMonth').value = currentYM();
  document.getElementById('budgetAmount').value = '';
  openModal('budgetModal');
}

function saveBudget() {
  const category = document.getElementById('budgetCategory').value;
  const month = document.getElementById('budgetMonth').value;
  const amount = parseFloat(document.getElementById('budgetAmount').value);

  if (!category || !month || isNaN(amount)) return toast('Fill all fields','error');

  const existing = DB.budgets.findIndex(b=>b.category===category && b.month===month);
  if (existing >= 0) {
    DB.budgets[existing].amount = amount;
  } else {
    DB.budgets.push({ id:uid(), category, month, amount });
  }

  saveToStorage();
  closeModal('budgetModal');
  renderBudget();
  toast('Budget saved ✓');
}

function deleteBudget(id) {
  DB.budgets = DB.budgets.filter(b=>b.id!==id);
  saveToStorage();
  renderBudget();
  toast('Budget removed');
}

// ==================== LOANS ====================

function calcLoanRemaining(loan) {
  const paidEMIs = loan.paidEMIs || 0;
  const r = (loan.rate/100)/12;
  const n = loan.tenure;
  if (paidEMIs >= n) return 0;
  const remaining = n - paidEMIs;
  if (r === 0) return loan.emi * remaining;
  // Outstanding principal after paidEMIs payments
  // PV of remaining payments
  const pv = loan.emi * (1 - Math.pow(1+r, -remaining)) / r;
  return Math.max(0, pv);
}

function calcLoanInterest(loan) {
  const paidEMIs = loan.paidEMIs || 0;
  const totalPaid = loan.emi * paidEMIs;
  // Principal paid
  const r = (loan.rate/100)/12;
  const n = loan.tenure;
  let principalPaid = 0;
  let balance = loan.principal;
  for (let i = 0; i < paidEMIs; i++) {
    const interest = balance * r;
    const principal = loan.emi - interest;
    principalPaid += principal;
    balance -= principal;
  }
  const interestPaid = totalPaid - principalPaid;
  const totalInterest = loan.emi * n - loan.principal;
  const interestRemaining = Math.max(0, totalInterest - interestPaid);
  return { interestPaid: Math.max(0, interestPaid), interestRemaining, totalInterest, principalPaid };
}

function renderLoans() {
  if (DB.loans.length === 0) {
    document.getElementById('loanList').innerHTML = `
      <div class="empty-state"><div class="empty-state-icon">🏦</div>
        <h3>No loans tracked</h3><p>Add your education, home, or vehicle loans</p></div>`;
    document.getElementById('loanChartsArea').innerHTML = '';
    return;
  }

  document.getElementById('loanList').innerHTML = DB.loans.map(loan => {
    const remaining = calcLoanRemaining(loan);
    const { interestPaid, interestRemaining, totalInterest, principalPaid } = calcLoanInterest(loan);
    const paidEMIs = loan.paidEMIs || 0;
    const remEMIs = loan.tenure - paidEMIs;
    const paidPct = (paidEMIs / loan.tenure) * 100;

    // Expected closure date
    const start = new Date(loan.startDate);
    const closure = new Date(start);
    closure.setMonth(closure.getMonth() + loan.tenure);
    const closureStr = closure.toLocaleDateString('en-IN',{month:'short',year:'numeric'});

    return `
      <div class="loan-card">
        <div class="loan-header">
          <div>
            <div class="loan-name">🏦 ${loan.name}</div>
            <div class="loan-status">${paidEMIs} of ${loan.tenure} EMIs paid · Closes ${closureStr}</div>
          </div>
          <div class="txn-actions">
            <button class="btn-icon" onclick="editLoan('${loan.id}')">✏️</button>
            <button class="btn-icon" onclick="deleteLoan('${loan.id}')">🗑️</button>
          </div>
        </div>
        <div class="loan-stats">
          <div class="loan-stat"><div class="loan-stat-label">Principal</div><div class="loan-stat-val">${fmtFull(loan.principal)}</div></div>
          <div class="loan-stat"><div class="loan-stat-label">EMI</div><div class="loan-stat-val">${fmtFull(loan.emi)}/mo</div></div>
          <div class="loan-stat"><div class="loan-stat-label">Outstanding</div><div class="loan-stat-val text-red">${fmtFull(remaining)}</div></div>
          <div class="loan-stat"><div class="loan-stat-label">EMIs Remaining</div><div class="loan-stat-val">${remEMIs}</div></div>
          <div class="loan-stat"><div class="loan-stat-label">Interest Paid</div><div class="loan-stat-val text-yellow">${fmtFull(interestPaid)}</div></div>
          <div class="loan-stat"><div class="loan-stat-label">Interest Left</div><div class="loan-stat-val">${fmtFull(interestRemaining)}</div></div>
        </div>
        <div class="loan-progress-wrap">
          <div style="display:flex;justify-content:space-between;font-size:0.75rem;color:var(--text-secondary);margin-bottom:6px">
            <span>Repayment Progress</span><span>${paidPct.toFixed(1)}%</span>
          </div>
          <div class="loan-progress-bar-bg">
            <div class="loan-progress-bar-fill" style="width:${paidPct}%"></div>
          </div>
        </div>
      </div>`;
  }).join('');

  // Loan charts
  renderLoanCharts();
}

function renderLoanCharts() {
  const area = document.getElementById('loanChartsArea');
  if (DB.loans.length === 0) { area.innerHTML=''; return; }

  area.innerHTML = DB.loans.map(l => `
    <div class="chart-card">
      <h3 class="chart-title">${l.name} — Principal vs Interest</h3>
      <canvas id="loanChart_${l.id}"></canvas>
    </div>`).join('');

  DB.loans.forEach(loan => {
    const { interestPaid, interestRemaining, principalPaid } = calcLoanInterest(loan);
    const remaining = calcLoanRemaining(loan);
    const principalRemaining = remaining - interestRemaining;

    const ctx = document.getElementById('loanChart_'+loan.id);
    if (!ctx) return;

    new Chart(ctx, {
      type:'doughnut',
      data:{
        labels:['Principal Paid','Interest Paid','Outstanding Principal','Outstanding Interest'],
        datasets:[{
          data:[Math.max(0,principalPaid), Math.max(0,interestPaid), Math.max(0,principalRemaining), Math.max(0,interestRemaining)],
          backgroundColor:['#10b981','#f59e0b','#6366f1','#ef4444'],
          borderWidth:0, hoverOffset:8
        }]
      },
      options:{...chartDefaults(),cutout:'55%'}
    });
  });
}

function openLoanModal(id) {
  editingLoanId = id || null;
  if (id) {
    const l = DB.loans.find(l=>l.id===id);
    document.getElementById('loanModalTitle').textContent = 'Edit Loan';
    document.getElementById('loanName').value = l.name;
    document.getElementById('loanPrincipal').value = l.principal;
    document.getElementById('loanRate').value = l.rate;
    document.getElementById('loanEMI').value = l.emi;
    document.getElementById('loanTenure').value = l.tenure;
    document.getElementById('loanStart').value = l.startDate;
    document.getElementById('loanPaid').value = l.paidEMIs || 0;
  } else {
    document.getElementById('loanModalTitle').textContent = 'Add Loan';
    ['loanName','loanPrincipal','loanRate','loanEMI','loanTenure'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('loanStart').value = today();
    document.getElementById('loanPaid').value = 0;
  }
  openModal('loanModal');
}

function editLoan(id) { openLoanModal(id); }

function saveLoan() {
  const name = document.getElementById('loanName').value.trim();
  const principal = parseFloat(document.getElementById('loanPrincipal').value);
  const rate = parseFloat(document.getElementById('loanRate').value);
  const emi = parseFloat(document.getElementById('loanEMI').value);
  const tenure = parseInt(document.getElementById('loanTenure').value);
  const startDate = document.getElementById('loanStart').value;
  const paidEMIs = parseInt(document.getElementById('loanPaid').value) || 0;

  if (!name || isNaN(principal) || isNaN(rate) || isNaN(emi) || isNaN(tenure) || !startDate)
    return toast('Fill all required fields','error');

  const data = { name, principal, rate, emi, tenure, startDate, paidEMIs };

  if (editingLoanId) {
    const idx = DB.loans.findIndex(l=>l.id===editingLoanId);
    DB.loans[idx] = { ...DB.loans[idx], ...data };
    toast('Loan updated ✓');
  } else {
    DB.loans.push({ id:uid(), ...data });
    toast('Loan added ✓');
  }

  saveToStorage();
  closeModal('loanModal');
  renderLoans();
}

function deleteLoan(id) {
  if (!confirm('Delete this loan?')) return;
  DB.loans = DB.loans.filter(l=>l.id!==id);
  saveToStorage();
  renderLoans();
  toast('Loan removed');
}

// ==================== GOALS ====================

function renderGoals() {
  if (DB.goals.length === 0) {
    document.getElementById('goalsList').innerHTML = `
      <div class="empty-state"><div class="empty-state-icon">🎯</div>
        <h3>No savings goals set</h3><p>Create goals to track your financial milestones</p></div>`;
    return;
  }

  document.getElementById('goalsList').innerHTML = DB.goals.map(g => {
    const pct = g.target > 0 ? Math.min((g.current/g.target)*100, 100) : 0;
    const remaining = Math.max(0, g.target - g.current);
    const daysLeft = Math.ceil((new Date(g.targetDate)-new Date())/(1000*60*60*24));

    return `
      <div class="goal-card">
        <div class="goal-header">
          <div class="goal-name">🎯 ${g.name}</div>
          <div class="txn-actions">
            <button class="btn-icon" onclick="editGoal('${g.id}')">✏️</button>
            <button class="btn-icon" onclick="deleteGoal('${g.id}')">🗑️</button>
          </div>
        </div>
        <div class="goal-pct">${pct.toFixed(1)}%</div>
        <div class="goal-bar-bg"><div class="goal-bar-fill" style="width:${pct}%"></div></div>
        <div class="goal-meta">
          <span>${fmtFull(g.current)} saved</span>
          <span>${fmtFull(remaining)} to go</span>
        </div>
        <div class="goal-meta mt-1">
          <span>Target: ${fmtFull(g.target)}</span>
          <span>${daysLeft > 0 ? daysLeft+' days left' : 'Target date passed'}</span>
        </div>
      </div>`;
  }).join('');
}

function openGoalModal(id) {
  editingGoalId = id || null;
  if (id) {
    const g = DB.goals.find(g=>g.id===id);
    document.getElementById('goalModalTitle').textContent = 'Edit Goal';
    document.getElementById('goalName').value = g.name;
    document.getElementById('goalTarget').value = g.target;
    document.getElementById('goalCurrent').value = g.current;
    document.getElementById('goalDate').value = g.targetDate;
    document.getElementById('goalMonthly').value = g.monthly || '';
  } else {
    document.getElementById('goalModalTitle').textContent = 'Add Goal';
    ['goalName','goalTarget','goalMonthly'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('goalCurrent').value = 0;
    document.getElementById('goalDate').value = '';
  }
  openModal('goalModal');
}

function editGoal(id) { openGoalModal(id); }

function saveGoal() {
  const name = document.getElementById('goalName').value.trim();
  const target = parseFloat(document.getElementById('goalTarget').value);
  const current = parseFloat(document.getElementById('goalCurrent').value) || 0;
  const targetDate = document.getElementById('goalDate').value;
  const monthly = parseFloat(document.getElementById('goalMonthly').value) || 0;

  if (!name || isNaN(target) || !targetDate) return toast('Fill all required fields','error');

  const data = { name, target, current, targetDate, monthly };

  if (editingGoalId) {
    const idx = DB.goals.findIndex(g=>g.id===editingGoalId);
    DB.goals[idx] = { ...DB.goals[idx], ...data };
    toast('Goal updated ✓');
  } else {
    DB.goals.push({ id:uid(), ...data });
    toast('Goal added ✓');
  }

  saveToStorage();
  closeModal('goalModal');
  renderGoals();
}

function deleteGoal(id) {
  if (!confirm('Delete this goal?')) return;
  DB.goals = DB.goals.filter(g=>g.id!==id);
  saveToStorage();
  renderGoals();
  toast('Goal removed');
}

// ==================== INVESTMENTS ====================

function renderInvestments() {
  const totalInvested = DB.investments.reduce((s,i)=>s+i.invested,0);
  const totalCurrent = DB.investments.reduce((s,i)=>s+i.currentValue,0);
  const totalPL = totalCurrent - totalInvested;
  const plPct = totalInvested > 0 ? (totalPL/totalInvested)*100 : 0;

  document.getElementById('investKpi').innerHTML = `
    <div class="kpi-card kpi-blue"><div class="kpi-icon">💰</div><div class="kpi-label">Total Invested</div><div class="kpi-value">${fmt(totalInvested)}</div></div>
    <div class="kpi-card kpi-teal"><div class="kpi-icon">📊</div><div class="kpi-label">Current Value</div><div class="kpi-value">${fmt(totalCurrent)}</div></div>
    <div class="kpi-card ${totalPL>=0?'kpi-green':'kpi-red'}">
      <div class="kpi-icon">${totalPL>=0?'📈':'📉'}</div>
      <div class="kpi-label">Total P&L</div>
      <div class="kpi-value">${totalPL>=0?'+':''}${fmt(totalPL)}</div>
      <div class="kpi-sub">${plPct>=0?'+':''}${plPct.toFixed(2)}%</div>
    </div>
    <div class="kpi-card kpi-purple"><div class="kpi-icon">🔢</div><div class="kpi-label">Holdings</div><div class="kpi-value">${DB.investments.length}</div></div>
  `;

  if (DB.investments.length === 0) {
    document.getElementById('investmentList').innerHTML = `
      <div class="empty-state"><div class="empty-state-icon">📈</div>
        <h3>No investments tracked</h3><p>Add your mutual funds, FDs, stocks, and more</p></div>`;
    return;
  }

  document.getElementById('investmentList').innerHTML = DB.investments.map(inv => {
    const pl = inv.currentValue - inv.invested;
    const plPct = inv.invested > 0 ? (pl/inv.invested)*100 : 0;
    return `
      <div class="invest-item">
        <div>
          <div class="invest-name">${inv.name}</div>
          <div class="invest-type">${inv.type}</div>
        </div>
        <div>
          <div class="invest-val">${fmtFull(inv.invested)}</div>
          <div style="font-size:0.75rem;color:var(--text-secondary)">Invested</div>
        </div>
        <div>
          <div class="invest-val">${fmtFull(inv.currentValue)}</div>
          <div class="${pl>=0?'text-green':'text-red'}" style="font-size:0.75rem">${pl>=0?'+':''}${fmtFull(pl)} (${plPct.toFixed(1)}%)</div>
        </div>
        <div class="txn-actions">
          <button class="btn-icon" onclick="editInvestment('${inv.id}')">✏️</button>
          <button class="btn-icon" onclick="deleteInvestment('${inv.id}')">🗑️</button>
        </div>
      </div>`;
  }).join('');
}

function openInvestmentModal(id) {
  editingInvestId = id || null;
  if (id) {
    const inv = DB.investments.find(i=>i.id===id);
    document.getElementById('investModalTitle').textContent = 'Edit Investment';
    document.getElementById('investName').value = inv.name;
    document.getElementById('investType').value = inv.type;
    document.getElementById('investAmount').value = inv.invested;
    document.getElementById('investCurrent').value = inv.currentValue;
    document.getElementById('investDate').value = inv.date;
  } else {
    document.getElementById('investModalTitle').textContent = 'Add Investment';
    ['investName','investAmount','investCurrent'].forEach(id=>document.getElementById(id).value='');
    document.getElementById('investDate').value = today();
  }
  openModal('investModal');
}

function editInvestment(id) { openInvestmentModal(id); }

function saveInvestment() {
  const name = document.getElementById('investName').value.trim();
  const type = document.getElementById('investType').value;
  const invested = parseFloat(document.getElementById('investAmount').value);
  const currentValue = parseFloat(document.getElementById('investCurrent').value) || invested;
  const date = document.getElementById('investDate').value;

  if (!name || isNaN(invested)) return toast('Fill required fields','error');

  const data = { name, type, invested, currentValue, date };

  if (editingInvestId) {
    const idx = DB.investments.findIndex(i=>i.id===editingInvestId);
    DB.investments[idx] = { ...DB.investments[idx], ...data };
    toast('Investment updated ✓');
  } else {
    DB.investments.push({ id:uid(), ...data });
    toast('Investment added ✓');
  }

  saveToStorage();
  closeModal('investModal');
  renderInvestments();
}

function deleteInvestment(id) {
  if (!confirm('Delete this investment?')) return;
  DB.investments = DB.investments.filter(i=>i.id!==id);
  saveToStorage();
  renderInvestments();
  toast('Investment removed');
}

// ==================== NET WORTH ====================

function calcNetWorth() {
  const nw = DB.networth;
  const investValue = DB.investments.reduce((s,i)=>s+i.currentValue,0);
  const efBalance = DB.transactions.filter(t=>t.category==='emergency_fund').reduce((s,t)=>s+t.amount,0);
  const totalLoan = DB.loans.reduce((s,l)=>s+calcLoanRemaining(l),0);
  const assets = (nw.cash||0)+(nw.bank||0)+(nw.vehicle||0)+(nw.gold||0)+investValue+Math.max(0,efBalance)+(nw.other||0);
  const liabilities = totalLoan + (nw.otherLiab||0);
  return assets - liabilities;
}

function renderNetWorth() {
  const nw = DB.networth;
  const investValue = DB.investments.reduce((s,i)=>s+i.currentValue,0);
  const efBalance = Math.max(0, DB.transactions.filter(t=>t.category==='emergency_fund').reduce((s,t)=>s+t.amount,0));
  const totalLoan = DB.loans.reduce((s,l)=>s+calcLoanRemaining(l),0);

  const assets = (nw.cash||0)+(nw.bank||0)+(nw.vehicle||0)+(nw.gold||0)+investValue+efBalance+(nw.other||0);
  const liabilities = totalLoan + (nw.otherLiab||0);
  const netWorth = assets - liabilities;

  document.getElementById('networthKpi').innerHTML = `
    <div class="kpi-card kpi-green"><div class="kpi-icon">💰</div><div class="kpi-label">Total Assets</div><div class="kpi-value">${fmt(assets)}</div><div class="kpi-sub">${fmtFull(assets)}</div></div>
    <div class="kpi-card kpi-red"><div class="kpi-icon">💸</div><div class="kpi-label">Total Liabilities</div><div class="kpi-value">${fmt(liabilities)}</div><div class="kpi-sub">${fmtFull(liabilities)}</div></div>
    <div class="kpi-card ${netWorth>=0?'kpi-teal':'kpi-red'}"><div class="kpi-icon">🌟</div><div class="kpi-label">Net Worth</div><div class="kpi-value">${fmt(netWorth)}</div><div class="kpi-sub">${fmtFull(netWorth)}</div></div>
  `;

  // Bar chart
  const assetItems = [
    { label:'Cash', val:nw.cash||0 },
    { label:'Bank', val:nw.bank||0 },
    { label:'Investments', val:investValue },
    { label:'Emergency Fund', val:efBalance },
    { label:'Vehicle', val:nw.vehicle||0 },
    { label:'Gold', val:nw.gold||0 },
    { label:'Other Assets', val:nw.other||0 },
  ].filter(a=>a.val>0);

  const liabItems = [
    ...DB.loans.map(l=>({ label:l.name, val:calcLoanRemaining(l) })),
    { label:'Other Liabilities', val:nw.otherLiab||0 }
  ].filter(l=>l.val>0);

  destroyChart('networthBarChart');
  charts.networthBarChart = new Chart(document.getElementById('networthBarChart'), {
    type:'bar',
    data:{
      labels:[...assetItems.map(a=>a.label),...liabItems.map(l=>l.label)],
      datasets:[{
        label:'Value',
        data:[...assetItems.map(a=>a.val),...liabItems.map(l=>-l.val)],
        backgroundColor:[...assetItems.map(()=>'rgba(16,185,129,0.7)'),...liabItems.map(()=>'rgba(239,68,68,0.6)')],
        borderRadius:6
      }]
    },
    options:{...chartDefaults({indexAxis:'y'}),plugins:{legend:{display:false}}}
  });

  // Growth chart from history
  const history = DB.networth.history || [];
  const histLabels = history.map(h=>h.date);
  const histVals = history.map(h=>h.value);

  destroyChart('networthGrowthChart');
  charts.networthGrowthChart = new Chart(document.getElementById('networthGrowthChart'), {
    type:'line',
    data:{
      labels:[...histLabels, 'Now'],
      datasets:[{
        label:'Net Worth',
        data:[...histVals, netWorth],
        borderColor:'#6366f1', backgroundColor:'rgba(99,102,241,0.1)',
        fill:true, tension:0.4, pointBackgroundColor:'#6366f1', pointRadius:4
      }]
    },
    options:chartDefaults()
  });

  // Detail grid
  document.getElementById('nwDetailGrid').innerHTML = `
    <div class="nw-section">
      <h3>✅ Assets</h3>
      ${assetItems.map(a=>`<div class="nw-item"><span>${a.label}</span><span class="nw-item-val text-green">${fmtFull(a.val)}</span></div>`).join('')}
      <div class="nw-item" style="font-weight:700;margin-top:4px"><span>Total Assets</span><span class="nw-item-val text-green">${fmtFull(assets)}</span></div>
    </div>
    <div class="nw-section">
      <h3>❌ Liabilities</h3>
      ${liabItems.map(l=>`<div class="nw-item"><span>${l.label}</span><span class="nw-item-val text-red">${fmtFull(l.val)}</span></div>`).join('')}
      <div class="nw-item" style="font-weight:700;margin-top:4px"><span>Total Liabilities</span><span class="nw-item-val text-red">${fmtFull(liabilities)}</span></div>
    </div>`;
}

function openNetWorthModal() {
  const nw = DB.networth;
  document.getElementById('nwCash').value = nw.cash||0;
  document.getElementById('nwBank').value = nw.bank||0;
  document.getElementById('nwVehicle').value = nw.vehicle||0;
  document.getElementById('nwGold').value = nw.gold||0;
  document.getElementById('nwOther').value = nw.other||0;
  document.getElementById('nwOtherLiab').value = nw.otherLiab||0;
  openModal('nwModal');
}

function saveNetWorth() {
  const prev = calcNetWorth();
  DB.networth.cash = parseFloat(document.getElementById('nwCash').value)||0;
  DB.networth.bank = parseFloat(document.getElementById('nwBank').value)||0;
  DB.networth.vehicle = parseFloat(document.getElementById('nwVehicle').value)||0;
  DB.networth.gold = parseFloat(document.getElementById('nwGold').value)||0;
  DB.networth.other = parseFloat(document.getElementById('nwOther').value)||0;
  DB.networth.otherLiab = parseFloat(document.getElementById('nwOtherLiab').value)||0;

  // Record history snapshot
  if (!DB.networth.history) DB.networth.history = [];
  const now = new Date().toLocaleDateString('en-IN',{month:'short',year:'2-digit'});
  const lastEntry = DB.networth.history[DB.networth.history.length-1];
  if (!lastEntry || lastEntry.date !== now) {
    DB.networth.history.push({ date:now, value:prev });
    if (DB.networth.history.length > 24) DB.networth.history.shift();
  }

  saveToStorage();
  closeModal('nwModal');
  renderNetWorth();
  toast('Assets updated ✓');
}

// ==================== BILLS ====================

function renderBills() {
  const today = new Date().getDate();
  const now = new Date();

  if (DB.bills.length === 0) {
    document.getElementById('billsSections').innerHTML = `
      <div class="empty-state"><div class="empty-state-icon">📄</div>
        <h3>No bills tracked</h3><p>Add your recurring bills and subscriptions</p></div>`;
    return;
  }

  const overdue = DB.bills.filter(b => b.day < today);
  const upcoming = DB.bills.filter(b => b.day >= today && b.day <= today + 7);
  const upcoming30 = DB.bills.filter(b => b.day > today + 7);

  function billRow(b) {
    const daysLeft = b.day - today;
    const badge = b.day < today ? 'overdue' : b.day <= today+7 ? 'soon' : 'ok';
    const badgeText = b.day < today ? 'Overdue' : daysLeft === 0 ? 'Today' : `${daysLeft}d`;
    return `
      <div class="bill-item">
        <div>
          <div class="bill-name">${b.name}<span class="bill-badge ${badge}">${badgeText}</span></div>
          <div class="bill-due">Due: ${b.day}${['st','nd','rd'][((b.day+90)%100-10)%10-1]||'th'} of every month · ${b.category}</div>
        </div>
        <div style="display:flex;align-items:center;gap:12px">
          <div class="bill-amt">${fmtFull(b.amount)}</div>
          <div class="txn-actions">
            <button class="btn-icon" onclick="editBill('${b.id}')">✏️</button>
            <button class="btn-icon" onclick="deleteBill('${b.id}')">🗑️</button>
          </div>
        </div>
      </div>`;
  }

  const totalMonthly = DB.bills.reduce((s,b)=>s+b.amount,0);

  document.getElementById('billsSections').innerHTML = `
    <div class="kpi-grid" style="margin-bottom:16px">
      <div class="kpi-card kpi-blue"><div class="kpi-icon">📋</div><div class="kpi-label">Total Bills</div><div class="kpi-value">${DB.bills.length}</div></div>
      <div class="kpi-card kpi-red"><div class="kpi-icon">💸</div><div class="kpi-label">Monthly Total</div><div class="kpi-value">${fmt(totalMonthly)}</div></div>
      <div class="kpi-card kpi-yellow"><div class="kpi-icon">⚠️</div><div class="kpi-label">Overdue</div><div class="kpi-value">${overdue.length}</div></div>
      <div class="kpi-card kpi-green"><div class="kpi-icon">📅</div><div class="kpi-label">Due This Week</div><div class="kpi-value">${upcoming.length}</div></div>
    </div>
    ${overdue.length ? `<div class="bills-group overdue"><h3 style="color:var(--red-light)">⚠️ Overdue Bills</h3>${overdue.map(billRow).join('')}</div>` : ''}
    ${upcoming.length ? `<div class="bills-group upcoming"><h3 style="color:var(--yellow-light)">📅 Due This Week</h3>${upcoming.map(billRow).join('')}</div>` : ''}
    ${upcoming30.length ? `<div class="bills-group"><h3>📄 Upcoming Bills</h3>${upcoming30.map(billRow).join('')}</div>` : ''}
  `;
}

function openBillModal(id) {
  editingBillId = id || null;
  if (id) {
    const b = DB.bills.find(b=>b.id===id);
    document.getElementById('billModalTitle').textContent = 'Edit Bill';
    document.getElementById('billName').value = b.name;
    document.getElementById('billAmount').value = b.amount;
    document.getElementById('billDay').value = b.day;
    document.getElementById('billCategory').value = b.category;
  } else {
    document.getElementById('billModalTitle').textContent = 'Add Bill';
    ['billName','billAmount','billDay'].forEach(id=>document.getElementById(id).value='');
  }
  openModal('billModal');
}

function editBill(id) { openBillModal(id); }

function saveBill() {
  const name = document.getElementById('billName').value.trim();
  const amount = parseFloat(document.getElementById('billAmount').value);
  const day = parseInt(document.getElementById('billDay').value);
  const category = document.getElementById('billCategory').value;

  if (!name || isNaN(amount) || isNaN(day)) return toast('Fill all required fields','error');

  const data = { name, amount, day, category };

  if (editingBillId) {
    const idx = DB.bills.findIndex(b=>b.id===editingBillId);
    DB.bills[idx] = { ...DB.bills[idx], ...data };
    toast('Bill updated ✓');
  } else {
    DB.bills.push({ id:uid(), ...data });
    toast('Bill added ✓');
  }

  saveToStorage();
  closeModal('billModal');
  renderBills();
}

function deleteBill(id) {
  if (!confirm('Delete this bill?')) return;
  DB.bills = DB.bills.filter(b=>b.id!==id);
  saveToStorage();
  renderBills();
  toast('Bill removed');
}

// ==================== CATEGORIES ====================

function renderCategories() {
  document.getElementById('categoriesList').innerHTML = DB.categories.map(c => `
    <div class="cat-item">
      <div style="display:flex;align-items:center;gap:10px">
        <span>${catIcon(c.id)}</span>
        <span>${c.name}</span>
        <span class="cat-tag">${c.type}</span>
      </div>
      <div class="txn-actions">
        ${!DEFAULT_CATEGORIES.find(d=>d.id===c.id) ? `
          <button class="btn-icon" onclick="editCategory('${c.id}')">✏️</button>
          <button class="btn-icon" onclick="deleteCategory('${c.id}')">🗑️</button>
        ` : '<span style="font-size:0.7rem;color:var(--text-muted)">default</span>'}
      </div>
    </div>`).join('');
}

function openCategoryModal(id) {
  editingCatId = id || null;
  if (id) {
    const c = DB.categories.find(c=>c.id===id);
    document.getElementById('catModalTitle').textContent = 'Edit Category';
    document.getElementById('catName').value = c.name;
    document.getElementById('catType').value = c.type;
  } else {
    document.getElementById('catModalTitle').textContent = 'Add Category';
    document.getElementById('catName').value = '';
    document.getElementById('catType').value = 'expense';
  }
  openModal('categoryModal');
}

function editCategory(id) { openCategoryModal(id); }

function saveCategory() {
  const name = document.getElementById('catName').value.trim();
  const type = document.getElementById('catType').value;

  if (!name) return toast('Enter a category name','error');

  if (editingCatId) {
    const idx = DB.categories.findIndex(c=>c.id===editingCatId);
    DB.categories[idx] = { ...DB.categories[idx], name, type };
    toast('Category updated ✓');
  } else {
    const id = name.toLowerCase().replace(/\s+/g,'_');
    if (DB.categories.find(c=>c.id===id)) return toast('Category already exists','error');
    DB.categories.push({ id, name, type });
    toast('Category added ✓');
  }

  saveToStorage();
  closeModal('categoryModal');
  renderCategories();
  populateCategorySelects();
}

function deleteCategory(id) {
  if (DEFAULT_CATEGORIES.find(c=>c.id===id)) return toast('Cannot delete default category','error');
  if (!confirm('Delete this category?')) return;
  DB.categories = DB.categories.filter(c=>c.id!==id);
  saveToStorage();
  renderCategories();
  populateCategorySelects();
  toast('Category removed');
}

// ==================== SETTINGS ====================

function loadSettings() {
  const s = DB.settings;
  document.getElementById('settingSalary').value = s.salary || '';
  document.getElementById('settingSavingsPct').value = s.savingsPct || 20;
  document.getElementById('settingEmergency').value = s.emergency || 100000;
  document.getElementById('settingName').value = s.name || '';
}

function saveSettings() {
  DB.settings.salary = parseFloat(document.getElementById('settingSalary').value) || 0;
  DB.settings.savingsPct = parseFloat(document.getElementById('settingSavingsPct').value) || 20;
  DB.settings.emergency = parseFloat(document.getElementById('settingEmergency').value) || 100000;
  DB.settings.name = document.getElementById('settingName').value.trim();
  saveToStorage();
  toast('Settings saved ✓');
  renderDashboard();
}

// ==================== EXPORT / IMPORT ====================

function exportCSV() {
  const rows = [['Date','Category','Description','Amount']];
  DB.transactions.forEach(t => {
    rows.push([t.date, catName(t.category), t.description||'', t.amount]);
  });
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
  downloadFile('finflow_transactions.csv', 'text/csv', csv);
  toast('CSV exported ✓');
}

function exportJSON() {
  const data = JSON.stringify(DB, null, 2);
  downloadFile('finflow_backup.json', 'application/json', data);
  toast('Backup exported ✓');
}

function importJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data.transactions) throw new Error('Invalid backup file');
      Object.keys(data).forEach(k => { if (DB.hasOwnProperty(k)) DB[k] = data[k]; });
      saveToStorage();
      renderAll();
      populateCategorySelects();
      populateMonthFilters();
      loadSettings();
      toast('Backup restored ✓');
    } catch(err) {
      toast('Invalid backup file', 'error');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function downloadFile(name, type, content) {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function clearAllData() {
  if (!confirm('⚠️ This will permanently delete ALL your data. Are you sure?')) return;
  if (!confirm('Final confirmation: Delete everything?')) return;
  Object.keys(DB).forEach(k => localStorage.removeItem('ff_' + k));
  location.reload();
}

// ==================== CHART HELPERS ====================

function chartDefaults(extra = {}) {
  return {
    responsive: true,
    maintainAspectRatio: true,
    ...extra,
    plugins: {
      legend: { display: false, labels:{ color:'#94a3b8', font:{ family:'Inter' } } },
      tooltip: {
        backgroundColor:'rgba(15,22,41,0.95)',
        borderColor:'rgba(255,255,255,0.08)',
        borderWidth:1,
        titleColor:'#f1f5f9',
        bodyColor:'#94a3b8',
        callbacks: {
          label: ctx => ' ₹' + Math.abs(ctx.parsed.y ?? ctx.parsed ?? 0).toLocaleString('en-IN')
        }
      },
      ...(extra.plugins || {})
    },
    scales: extra.indexAxis === undefined ? {
      x: { ticks:{ color:'#475569', font:{ family:'Inter', size:11 } }, grid:{ color:'rgba(255,255,255,0.04)' } },
      y: { ticks:{ color:'#475569', font:{ family:'Inter', size:11 }, callback: v => fmt(v) }, grid:{ color:'rgba(255,255,255,0.04)' } }
    } : {
      x: { ticks:{ color:'#475569', font:{ family:'Inter', size:11 }, callback: v => fmt(v) }, grid:{ color:'rgba(255,255,255,0.04)' } },
      y: { ticks:{ color:'#475569', font:{ family:'Inter', size:11 } }, grid:{ color:'rgba(255,255,255,0.04)' } }
    }
  };
}

function destroyChart(id) {
  if (charts[id]) { charts[id].destroy(); delete charts[id]; }
}

function getLast6Months(fromYM) {
  const [y, m] = fromYM.split('-').map(Number);
  const result = [];
  for (let i = 5; i >= 0; i--) {
    let mo = m - i;
    let yr = y;
    while (mo <= 0) { mo += 12; yr--; }
    result.push(`${yr}-${String(mo).padStart(2,'0')}`);
  }
  return result;
}

// ==================== MODAL HELPERS ====================

function openModal(id) {
  document.getElementById(id)?.classList.add('open');
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
}

// Close on overlay click
document.querySelectorAll('.modal-overlay').forEach(ov => {
  ov.addEventListener('click', e => { if (e.target === ov) ov.classList.remove('open'); });
});

// ==================== TOAST ====================

function toast(msg, type='success') {
  const el = document.getElementById('toast');
  el.textContent = (type==='success' ? '✓ ' : '⚠ ') + msg;
  el.className = 'toast ' + type + ' show';
  setTimeout(() => el.classList.remove('show'), 2800);
}

// ==================== UTILITY ====================

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// ==================== BOOT ====================

document.addEventListener('DOMContentLoaded', init);
