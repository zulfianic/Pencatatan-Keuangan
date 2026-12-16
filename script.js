const form = document.getElementById('transaction-form');
const typeEl = document.getElementById('type');
const dateEl = document.getElementById('date');
const descriptionEl = document.getElementById('description');
const amountEl = document.getElementById('amount');
const categoryEl = document.getElementById('category');
const submitBtn = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const manualDetails = document.querySelector('.manual-details');

const transactionList = document.getElementById('transaction-list');
const balanceEl = document.getElementById('balance');
const totalIncomeEl = document.getElementById('total-income');
const totalExpenseEl = document.getElementById('total-expense');
const filterMonthEl = document.getElementById('filter-month');
const filterCategoryEl = document.getElementById('filter-category');
const exportBtn = document.getElementById('export-btn');

const chartContainer = document.getElementById('chart-container');
const chartCanvas = document.getElementById('expense-chart');

// Elemen Gemini AI
const toggleApiBtn = document.getElementById('toggle-api-btn');
const apiSettings = document.getElementById('api-settings');
const apiKeyInput = document.getElementById('api-key-input');
const saveApiBtn = document.getElementById('save-api-btn');
const aiPromptEl = document.getElementById('ai-prompt');
const aiSubmitBtn = document.getElementById('ai-submit-btn');
const aiStatusEl = document.getElementById('ai-status');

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

// Manajemen API Key di localStorage
apiKeyInput.value = localStorage.getItem('gemini_api_key') || '';
if (!apiKeyInput.value) {
  apiSettings.classList.remove('hidden');
}

toggleApiBtn.addEventListener('click', () => {
  apiSettings.classList.toggle('hidden');
});

saveApiBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();
  if (key) {
    localStorage.setItem('gemini_api_key', key);
    apiSettings.classList.add('hidden');
    aiStatusEl.textContent = 'API Key tersimpan di browser ini.';
  } else {
    localStorage.removeItem('gemini_api_key');
    aiStatusEl.textContent = 'API Key dihapus.';
  }
});

// Ekstraksi Transaksi Otomatis dengan Gemini (Auto-Fallback Model)
async function parseWithGemini(userText) {
  const apiKey = localStorage.getItem('gemini_api_key');
  if (!apiKey) {
    apiSettings.classList.remove('hidden');
    throw new Error('Masukkan Gemini API Key terlebih dahulu di pengaturan atas.');
  }

  const today = getTodayISO();
  const systemPrompt = `Ekstrak semua transaksi keuangan dari teks pengguna ke dalam array JSON.
Tanggal hari ini adalah ${today}. Jika pengguna menyebut "kemarin", kurangi 1 hari dari ${today}.
