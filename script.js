const form = document.getElementById('transaction-form');
const typeEl = document.getElementById('type');
const dateEl = document.getElementById('date');
const descriptionEl = document.getElementById('description');
const amountEl = document.getElementById('amount');
const categoryEl = document.getElementById('category');
const submitBtn = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');

const transactionList = document.getElementById('transaction-list');
const balanceEl = document.getElementById('balance');
const totalIncomeEl = document.getElementById('total-income');
const totalExpenseEl = document.getElementById('total-expense');
const filterMonthEl = document.getElementById('filter-month');
const filterCategoryEl = document.getElementById('filter-category');
const exportBtn = document.getElementById('export-btn');

const chartContainer = document.getElementById('chart-container');
const chartCanvas = document.getElementById('expense-chart');

let transactions = JSON.parse(localStorage.getItem('transactions')) || [];
let editingId = null;
let expenseChart = null;

const CATEGORY_COLORS = {
  'Makanan': '#ef5350',
  'Transportasi': '#42a5f5',
  'Tagihan': '#ffa726',
  'Belanja': '#ab47bc',
  'Gaji/Bonus': '#66bb6a',
  'Lainnya': '#78909c'
};

function getTodayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now - offset).toISOString().slice(0, 10);
}

function formatDisplayDate(isoDate) {
  if (!isoDate) return '-';
  const [year, month, day] = isoDate.split('-');
  return `${day}/${month}/${year}`;
}

function formatRupiah(number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0
  }).format(number);
}

function resetFormState() {
  form.reset();
  dateEl.value = getTodayISO();
  editingId = null;
  submitBtn.textContent = 'Tambah Transaksi';
  submitBtn.classList.remove('editing-mode');
  cancelEditBtn.classList.add('hidden');
}

function getFilteredTransactions() {
  const selectedMonth = filterMonthEl.value;
  const selectedCategory = filterCategoryEl.value;

  return transactions
    .filter((item) => {
      const matchMonth = !selectedMonth || (item.isoDate && item.isoDate.startsWith(selectedMonth));
      const matchCategory = selectedCategory === 'all' || item.category === selectedCategory;
      return matchMonth && matchCategory;
    })
    .sort((a, b) => (b.isoDate || '').localeCompare(a.isoDate || '') || b.id - a.id);
}

function updateChart(filteredTransactions) {
  const expenseTotals = {};
  let totalExpense = 0;

  filteredTransactions.forEach((item) => {
    if (item.type === 'expense') {
      expenseTotals[item.category] = (expenseTotals[item.category] || 0) + item.amount;
      totalExpense += item.amount;
    }
  });

  const labels = Object.keys(expenseTotals);
  const data = Object.values(expenseTotals);

  if (labels.length === 0 || totalExpense === 0) {
    chartContainer.classList.add('hidden');
    if (expenseChart) {
      expenseChart.destroy();
      expenseChart = null;
    }
    return;
  }

  chartContainer.classList.remove('hidden');
  const backgroundColors = labels.map((cat) => CATEGORY_COLORS[cat] || '#90a4ae');

  if (expenseChart) {
    expenseChart.data.labels = labels;
    expenseChart.data.datasets[0].data = data;
    expenseChart.data.datasets[0].backgroundColor = backgroundColors;
    expenseChart.update();
  } else {
    expenseChart = new Chart(chartCanvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: backgroundColors,
          borderWidth: 2,
          borderColor: '#f8f9fa'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: {
            position: 'right',
            labels: {
              boxWidth: 12,
              font: { size: 12 }
            }
          },
          tooltip: {
            callbacks: {
              label: (context) => {
                const value = context.parsed;
                const total = context.dataset.data.reduce((sum, val) => sum + val, 0);
                const percentage = ((value / total) * 100).toFixed(1);
                return ` ${formatRupiah(value)} (${percentage}%)`;
              }
            }
          }
        }
      }
    });
  }
}

function updateUI() {
  transactionList.innerHTML = '';
  let totalIncome = 0;
  let totalExpense = 0;

  const filtered = getFilteredTransactions();

  if (filtered.length === 0) {
    transactionList.innerHTML = '<p class="empty-state">Tidak ada transaksi untuk filter ini.</p>';
  }

  filtered.forEach((item) => {
    const isIncome = item.type === 'income';
    if (isIncome) {
      totalIncome += item.amount;
    } else {
      totalExpense += item.amount;
    }

    const li = document.createElement('li');
    li.className = isIncome ? 'income-item' : 'expense-item';

    const sign = isIncome ? '+' : '-';
    const amountClass = isIncome ? 'amount-income' : 'amount-expense';
    const displayDate = item.isoDate ? formatDisplayDate(item.isoDate) : item.date;

    li.innerHTML = `
      <div class="item-info">
        <strong>${item.description}</strong>
        <span>${item.category} • ${displayDate}</span>
      </div>
      <div class="item-actions">
        <strong class="${amountClass}">${sign} ${formatRupiah(item.amount)}</strong>
        <button type="button" class="edit-btn" onclick="startEditTransaction(${item.id})">Edit</button>
        <button type="button" class="delete-btn" onclick="deleteTransaction(${item.id})">Hapus</button>
      </div>
    `;
    transactionList.appendChild(li);
  });

  const balance = totalIncome - totalExpense;

  balanceEl.textContent = formatRupiah(balance);
  totalIncomeEl.textContent = formatRupiah(totalIncome);
  totalExpenseEl.textContent = formatRupiah(totalExpense);

  updateChart(filtered);
  localStorage.setItem('transactions', JSON.stringify(transactions));
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const type = typeEl.value;
  const isoDate = dateEl.value || getTodayISO();
  const date = formatDisplayDate(isoDate);
  const description = descriptionEl.value.trim();
  const amount = parseFloat(amountEl.value);
  const category = categoryEl.value;

  if (editingId !== null) {
    transactions = transactions.map((item) =>
      item.id === editingId
        ? { ...item, type, isoDate, date, description, amount, category }
        : item
    );
  } else {
    transactions.push({
      id: Date.now(),
      type,
      description,
      amount,
      category,
      date,
      isoDate
    });
  }

  updateUI();
  resetFormState();
});

function startEditTransaction(id) {
  const target = transactions.find((item) => item.id === id);
  if (!target) return;

  editingId = id;
  typeEl.value = target.type;
  dateEl.value = target.isoDate || getTodayISO();
  descriptionEl.value = target.description;
  amountEl.value = target.amount;
  categoryEl.value = target.category;

  submitBtn.textContent = 'Simpan Perubahan';
  submitBtn.classList.add('editing-mode');
  cancelEditBtn.classList.remove('hidden');

  form.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function deleteTransaction(id) {
  if (editingId === id) {
    resetFormState();
  }
  transactions = transactions.filter((item) => item.id !== id);
  updateUI();
}

cancelEditBtn.addEventListener('click', resetFormState);

exportBtn.addEventListener('click', () => {
  const dataToExport = getFilteredTransactions();
  if (dataToExport.length === 0) {
    alert('Tidak ada data transaksi untuk diekspor.');
    return;
  }

  const headers = ['Tanggal', 'Tipe', 'Kategori', 'Keterangan', 'Jumlah (Rp)'];
  const rows = dataToExport.map((item) => [
    item.isoDate ? formatDisplayDate(item.isoDate) : item.date,
    item.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
    item.category,
    `"${item.description.replace(/"/g, '""')}"`,
    item.amount
  ]);

  const csvContent = 'data:text/csv;charset=utf-8,'
    + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  const fileTag = filterMonthEl.value || 'semua-periode';
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `laporan-keuangan-${fileTag}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
});

filterMonthEl.addEventListener('change', updateUI);
filterCategoryEl.addEventListener('change', updateUI);

// Inisialisasi awal
dateEl.value = getTodayISO();
updateUI();
