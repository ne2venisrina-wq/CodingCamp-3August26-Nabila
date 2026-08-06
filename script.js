// ─── State ───────────────────────────────────────────────────────────────────
let transactions = JSON.parse(localStorage.getItem('transactions')) || [];
let expenseChart = null;

// ─── DOM References ───────────────────────────────────────────────────────────
const expenseForm         = document.getElementById('expense-form');
const expenseInput        = document.getElementById('expense-input');
const amountInput         = document.getElementById('amount-input');
const typeInput           = document.getElementById('type-input');
const categoryInput       = document.getElementById('category-input');
const categoryGroup       = document.getElementById('category-group');
const customCatGroup      = document.getElementById('custom-category-group');
const customCatInput      = document.getElementById('custom-category-input');
const incomeSourceGroup   = document.getElementById('income-source-group');
const incomeSourceInput   = document.getElementById('income-source-input');
const transactionList     = document.getElementById('transaction-list');
const totalExpenseEl      = document.getElementById('total-expense');
const totalIncomeEl       = document.getElementById('total-income');
const balanceEl           = document.getElementById('balance');
const sortSelect          = document.getElementById('sort-select');
const themeToggle         = document.getElementById('theme-toggle');
const emptyRow            = document.getElementById('empty-row');
const notification        = document.getElementById('notification');
const chartEmptyMsg       = document.getElementById('chart-empty-msg');
const btnExpense          = document.getElementById('btn-expense');
const btnIncome           = document.getElementById('btn-income');
const submitBtn           = document.getElementById('submit-btn');

// ─── Init ─────────────────────────────────────────────────────────────────────
(function init() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    // Restore saved custom categories
    const customCategories = JSON.parse(localStorage.getItem('customCategories')) || [];
    customCategories.forEach(cat => addCategoryOption(cat));

    renderAll();
})();

// ─── Type Toggle (Income / Expense) ──────────────────────────────────────────
btnExpense.addEventListener('click', function () {
    setType('expense');
});

btnIncome.addEventListener('click', function () {
    setType('income');
});

function setType(type) {
    typeInput.value = type;

    if (type === 'expense') {
        btnExpense.classList.add('active');
        btnIncome.classList.remove('active');
        categoryGroup.style.display = 'block';
        incomeSourceGroup.style.display = 'none';
        submitBtn.innerHTML = '<i class="fas fa-plus"></i> Add Expense';
        submitBtn.className = 'btn-primary btn-expense';
        expenseInput.placeholder = 'e.g. Lunch, Bus fare, Netflix...';
    } else {
        btnIncome.classList.add('active');
        btnExpense.classList.remove('active');
        categoryGroup.style.display = 'none';
        customCatGroup.style.display = 'none';
        customCatInput.value = '';
        incomeSourceGroup.style.display = 'block';
        submitBtn.innerHTML = '<i class="fas fa-plus"></i> Add Income';
        submitBtn.className = 'btn-primary btn-income';
        expenseInput.placeholder = 'e.g. Monthly salary, Freelance job...';
    }
}

// ─── Form Submit ──────────────────────────────────────────────────────────────
expenseForm.addEventListener('submit', function (e) {
    e.preventDefault();

    const description = expenseInput.value.trim();
    const amount      = parseFloat(amountInput.value);
    const type        = typeInput.value; // 'income' or 'expense'

    if (!description || isNaN(amount) || amount <= 0) {
        showNotification('Please enter a valid name and amount.', 'error');
        return;
    }

    let category;

    if (type === 'income') {
        // For income, use the income source as the category label
        category = incomeSourceInput.value;
    } else {
        category = categoryInput.value;
        // Handle custom expense category
        if (category === 'Custom') {
            const customName = customCatInput.value.trim();
            if (!customName) {
                showNotification('Please enter a custom category name.', 'error');
                return;
            }
            category = customName;
            saveCustomCategory(customName);
        }
    }

    const transaction = {
        id:          Date.now(),
        description: description,
        amount:      amount,
        type:        type,       // 'income' or 'expense'
        category:    category
    };

    transactions.push(transaction);
    saveTransactions();
    renderAll();
    clearInputs();
    showNotification(
        type === 'income' ? 'Income added!' : 'Expense added!',
        'success'
    );
});

// ─── Custom Expense Category ──────────────────────────────────────────────────
categoryInput.addEventListener('change', function () {
    if (this.value === 'Custom') {
        customCatGroup.style.display = 'block';
        customCatInput.focus();
    } else {
        customCatGroup.style.display = 'none';
        customCatInput.value = '';
    }
});

function saveCustomCategory(name) {
    const existing = JSON.parse(localStorage.getItem('customCategories')) || [];
    if (!existing.includes(name)) {
        existing.push(name);
        localStorage.setItem('customCategories', JSON.stringify(existing));
        addCategoryOption(name);
    }
    categoryInput.value = name;
    customCatGroup.style.display = 'none';
    customCatInput.value = '';
}

function addCategoryOption(name) {
    const exists = Array.from(categoryInput.options).some(o => o.value === name);
    if (exists) return;
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    const customOption = categoryInput.querySelector('option[value="Custom"]');
    categoryInput.insertBefore(option, customOption);
}

// ─── Sort ─────────────────────────────────────────────────────────────────────
sortSelect.addEventListener('change', renderAll);

function getSorted() {
    const sorted = [...transactions];
    switch (sortSelect.value) {
        case 'amount-asc':
            return sorted.sort((a, b) => a.amount - b.amount);
        case 'amount-desc':
            return sorted.sort((a, b) => b.amount - a.amount);
        case 'category':
            return sorted.sort((a, b) => a.category.localeCompare(b.category));
        default:
            return sorted.sort((a, b) => b.id - a.id); // newest first
    }
}

// ─── Render ───────────────────────────────────────────────────────────────────
function renderAll() {
    renderTransactions();
    updateSummary();
    updateChart();
}

function renderTransactions() {
    Array.from(transactionList.querySelectorAll('tr:not(#empty-row)')).forEach(r => r.remove());

    const sorted = getSorted();

    if (sorted.length === 0) {
        emptyRow.style.display = '';
        return;
    }
    emptyRow.style.display = 'none';

    sorted.forEach(function (t) {
        const row = document.createElement('tr');

        // Support old transactions that used category='Income' before the type field existed
        const isIncome = t.type === 'income' || t.category === 'Income';

        row.setAttribute('data-id', t.id);
        row.classList.add(isIncome ? 'income-row' : 'expense-row');

        row.innerHTML = `
            <td>${escapeHTML(t.description)}</td>
            <td>
                <span class="type-badge ${isIncome ? 'badge-income' : 'badge-expense'}">
                    ${isIncome ? '▲ Income' : '▼ Expense'}
                </span>
            </td>
            <td>
                <span class="category-badge">${escapeHTML(t.category)}</span>
            </td>
            <td class="${isIncome ? 'income-color' : 'expense-color'}">
                ${isIncome ? '+' : '-'}$${t.amount.toFixed(2)}
            </td>
            <td>
                <button class="delete-btn icon-btn" title="Delete transaction">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;

        row.querySelector('.delete-btn').addEventListener('click', function () {
            deleteTransaction(t.id);
        });

        transactionList.appendChild(row);
    });
}

function updateSummary() {
    let totalIncome   = 0;
    let totalExpenses = 0;

    transactions.forEach(function (t) {
        // Support old records that used category='Income'
        const isIncome = t.type === 'income' || t.category === 'Income';
        if (isIncome) {
            totalIncome += t.amount;
        } else {
            totalExpenses += t.amount;
        }
    });

    const currentBalance = totalIncome - totalExpenses;

    totalIncomeEl.textContent  = `$${totalIncome.toFixed(2)}`;
    totalExpenseEl.textContent = `$${totalExpenses.toFixed(2)}`;
    balanceEl.textContent      = `$${currentBalance.toFixed(2)}`;
    balanceEl.className = 'balance-amount ' + (currentBalance >= 0 ? 'positive' : 'negative');
}

// ─── Pie Chart (expense categories + income as one slice) ────────────────────
function updateChart() {
    const canvas = document.getElementById('expense-chart');

    if (transactions.length === 0) {
        canvas.style.display = 'none';
        chartEmptyMsg.style.display = 'block';
        if (expenseChart) {
            expenseChart.destroy();
            expenseChart = null;
        }
        return;
    }

    canvas.style.display = 'block';
    chartEmptyMsg.style.display = 'none';

    // Aggregate expense transactions by category
    const categoryTotals = {};
    let totalIncome = 0;

    transactions.forEach(function (t) {
        const isIncome = t.type === 'income' || (t.type === undefined && t.category === 'Income');
        if (isIncome) {
            totalIncome += t.amount;
        } else {
            categoryTotals[t.category] = (categoryTotals[t.category] || 0) + t.amount;
        }
    });

    // Build labels and data:
    // - Each expense category gets its own slice
    // - All income combined into one "Income" slice
    const labels = [];
    const data   = [];
    const colors = [];

    // Expense slices first
    const expenseColors = [
        '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0',
        '#9966FF', '#FF9F40', '#C9CBCF', '#FF69B4', '#00CED1'
    ];
    let colorIdx = 0;
    Object.entries(categoryTotals).forEach(function ([cat, amount]) {
        labels.push(cat);
        data.push(amount);
        colors.push(expenseColors[colorIdx % expenseColors.length]);
        colorIdx++;
    });

    // Income as one combined slice (always green)
    if (totalIncome > 0) {
        labels.push('Income');
        data.push(totalIncome);
        colors.push('#10b981');
    }

    if (expenseChart) {
        expenseChart.data.labels                      = labels;
        expenseChart.data.datasets[0].data            = data;
        expenseChart.data.datasets[0].backgroundColor = colors;
        expenseChart.update();
    } else {
        expenseChart = new Chart(canvas, {
            type: 'pie',
            data: {
                labels: labels,
                datasets: [{
                    data:            data,
                    backgroundColor: colors,
                    borderWidth:     2,
                    borderColor:     '#fff'
                }]
            },
            options: {
                responsive:          true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 16,
                            font:    { size: 13 },
                            color:   getCSSVar('--text-color'),
                            // Mark income legend with a different style
                            generateLabels: function (chart) {
                                const data = chart.data;
                                return data.labels.map(function (label, i) {
                                    return {
                                        text:        label === 'Income' ? 'Income' : label,
                                        fillStyle:   data.datasets[0].backgroundColor[i],
                                        strokeStyle: '#fff',
                                        lineWidth:   2,
                                        index:       i
                                    };
                                });
                            }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function (ctx) {
                                const total = ctx.dataset.data.reduce((a, b) => a + b, 0);
                                const pct   = ((ctx.parsed / total) * 100).toFixed(1);
                                const tag   = ctx.label === 'Income' ? ' (income)' : ' (expense)';
                                return ` ${ctx.label}${tag}: $${ctx.parsed.toFixed(2)} (${pct}%)`;
                            }
                        }
                    }
                }
            }
        });
    }
}



// ─── Delete ───────────────────────────────────────────────────────────────────
function deleteTransaction(id) {
    transactions = transactions.filter(t => t.id !== id);
    saveTransactions();
    renderAll();
    showNotification('Transaction deleted.', 'info');
}

// ─── Dark / Light Mode ────────────────────────────────────────────────────────
themeToggle.addEventListener('click', function () {
    const current = document.documentElement.getAttribute('data-theme');
    const next    = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    updateThemeIcon(next);

    if (expenseChart) {
        expenseChart.destroy();
        expenseChart = null;
        updateChart();
    }
});

function updateThemeIcon(theme) {
    const icon = themeToggle.querySelector('i');
    icon.className = theme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function saveTransactions() {
    localStorage.setItem('transactions', JSON.stringify(transactions));
}

function clearInputs() {
    expenseInput.value = '';
    amountInput.value  = '';
    // Reset expense category, keep type as-is so user can add multiple of same type
    if (typeInput.value === 'expense') {
        categoryInput.value = 'Food';
        customCatGroup.style.display = 'none';
        customCatInput.value = '';
    } else {
        incomeSourceInput.value = 'Salary';
    }
}

function showNotification(message, type = 'success') {
    notification.textContent = message;
    notification.className   = `notification ${type}`;
    void notification.offsetWidth; // force reflow so animation restarts
    notification.classList.add('show');
    setTimeout(() => notification.classList.remove('show'), 2500);
}

function escapeHTML(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function getCSSVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
