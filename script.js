
const tg = window.Telegram?.WebApp;

if (tg) {
    tg.ready();
    tg.expand();
}

// ==============================
// ЛОКАЛЬНЫЕ ДАННЫЕ
// ==============================

function loadStorage(key, fallback) {
    try {
        const data = JSON.parse(localStorage.getItem(key));
        return data ?? fallback;
    } catch {
        return fallback;
    }
}

function saveStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function saveSavingsData() {
    saveStorage("controlSavings", savingsGoals);
    saveStorage("controlSavingsHistory", savingsHistory);
}

let transactions = loadStorage("controlTransactions", []);

// ==============================
// НАКОПЛЕНИЯ — ЛОКАЛЬНЫЕ ДАННЫЕ
// ==============================

let savingsGoals = loadStorage("controlSavings", []);

let savingsHistory = loadStorage("controlSavingsHistory", []);

let accounts = loadStorage("controlAccounts", [
    {
        id: "cash-default",
        name: "Наличные",
        account_type: "cash",
        currency: "RUB"
    },
    {
        id: "bank-default",
        name: "Банковский счёт",
        account_type: "bank",
        currency: "RUB"
    }
]);

if (!accounts.some(account => account.id === "cash-default")) {
    accounts.push({
        id: "cash-default",
        name: "Наличные",
        account_type: "cash",
        currency: "RUB"
    });
}

if (
    !accounts.some(account => account.id === "bank-default") &&
    transactions.some(transaction => transaction.account_id === "bank-default")
) {
    accounts.push({
        id: "bank-default",
        name: "Банковский счёт",
        account_type: "bank",
        currency: "RUB"
    });
}

saveStorage("controlAccounts", accounts);

// ==============================
// КАТЕГОРИИ
// ==============================

const defaultCategories = [
    { id: "i1", type: "income", name: "Зарплата", emoji: "💰", color: "#A5C9AD" },
    { id: "i2", type: "income", name: "Подработка", emoji: "💼", color: "#8DB8D8" },
    { id: "i3", type: "income", name: "Подарок", emoji: "🎁", color: "#B6A0D8" },

    { id: "e1", type: "expense", name: "Продукты", emoji: "🍔", color: "#D8B879" },
    { id: "e2", type: "expense", name: "Транспорт", emoji: "🚗", color: "#8DB8D8" },
    { id: "e3", type: "expense", name: "Развлечения", emoji: "🎮", color: "#B6A0D8" },
    { id: "e4", type: "expense", name: "Покупки", emoji: "🛍️", color: "#D49B9B" },
    { id: "e5", type: "expense", name: "Другое", emoji: "📦", color: "#83C5BE" }
];

let categories = loadStorage("controlCategories", null);

if (!Array.isArray(categories)) {
    categories = defaultCategories;
    saveStorage("controlCategories", categories);
}


// ==============================
// РЕГУЛЯРНЫЕ ПЛАТЕЖИ
// ==============================

let recurringPayments = loadStorage("controlRecurringPayments", []);
let editingRecurringId = null;
let selectedRecurringEmoji = "💳";

const recurringModal = document.getElementById("recurringModal");
const recurringName = document.getElementById("recurringName");
const recurringType = document.getElementById("recurringType");
const recurringAmount = document.getElementById("recurringAmount");
const recurringCategory = document.getElementById("recurringCategory");
const recurringAccount = document.getElementById("recurringAccount");
const recurringFrequency = document.getElementById("recurringFrequency");
const recurringNextDate = document.getElementById("recurringNextDate");

function saveRecurringPayments() {
    saveStorage("controlRecurringPayments", recurringPayments);
}

function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function parseLocalDate(value) {
    const [year, month, day] = value.split("-").map(Number);
    return new Date(year, month - 1, day, 12, 0, 0, 0);
}

function addRecurringPeriod(dateString, frequency) {
    const date = parseLocalDate(dateString);
    const originalDay = date.getDate();

    if (frequency === "daily") {
        date.setDate(date.getDate() + 1);
    } else if (frequency === "weekly") {
        date.setDate(date.getDate() + 7);
    } else if (frequency === "monthly") {
        date.setDate(1);
        date.setMonth(date.getMonth() + 1);

        const lastDay = new Date(
            date.getFullYear(),
            date.getMonth() + 1,
            0
        ).getDate();

        date.setDate(Math.min(originalDay, lastDay));
    } else if (frequency === "yearly") {
        const month = date.getMonth();
        date.setFullYear(date.getFullYear() + 1);

        if (date.getMonth() !== month) {
            date.setDate(0);
        }
    }

    return getLocalDateString(date);
}

function fillRecurringOptions() {
    if (!recurringCategory || !recurringAccount) return;

    const type = recurringType.value;

    recurringCategory.innerHTML =
        '<option value="">Выбери категорию</option>';

    categories
        .filter(category => category.type === type)
        .forEach(category => {
            const option = document.createElement("option");
            option.value = category.id;
            option.textContent = `${category.emoji} ${category.name}`;
            recurringCategory.appendChild(option);
        });

    recurringAccount.innerHTML =
        '<option value="">Выбери счёт</option>';

    accounts.forEach(account => {
        const option = document.createElement("option");
        option.value = account.id;
        option.textContent = account.name;
        recurringAccount.appendChild(option);
    });
}

function openRecurringModal(payment = null) {
    editingRecurringId = payment?.id || null;

    document.getElementById("recurringModalTitle").textContent =
        payment ? "Редактировать платёж" : "Новый платёж";

    recurringName.value = payment?.name || "";
    recurringType.value = payment?.type || "expense";
    recurringAmount.value = payment?.amount ?? "";
    recurringFrequency.value = payment?.frequency || "monthly";
    recurringNextDate.value =
        payment?.nextDate || getLocalDateString();

    selectedRecurringEmoji = payment?.emoji || "💳";

    document.querySelectorAll(".recurring-emoji").forEach(button => {
        button.classList.toggle(
            "selected",
            button.textContent.trim() === selectedRecurringEmoji
        );
    });

    fillRecurringOptions();

    if (payment) {
        recurringCategory.value = payment.categoryId;
        recurringAccount.value = payment.accountId;
    }

    recurringModal.hidden = false;
}

let currentRecurringFilter = "upcoming";

function renderRecurring() {
    const list = document.getElementById("financeRecurringList");
    const notice = document.getElementById("financeRecurringNotice");

    if (!list) return;

    list.innerHTML = "";
    if (notice) notice.innerHTML = "";

    const today = getLocalDateString();

    const formatMoney = value =>
        `${Number(value || 0).toLocaleString("ru-RU")} ₽`;

    const formatDate = value => {
        if (!value) return "Дата не указана";

        const date = parseLocalDate(value);

        return date.toLocaleDateString("ru-RU", {
            day: "numeric",
            month: "long"
        });
    };

    const frequencyNames = {
        daily: "Каждый день",
        weekly: "Каждую неделю",
        monthly: "Каждый месяц",
        yearly: "Каждый год"
    };

    const monthlyMultipliers = {
        daily: 30.4375,
        weekly: 4.345,
        monthly: 1,
        yearly: 1 / 12
    };

    const monthlyTotal = recurringPayments
        .filter(payment => payment.type === "expense")
        .reduce((total, payment) => {
            const multiplier =
                monthlyMultipliers[payment.frequency] || 0;

            return total +
                (Number(payment.amount) || 0) * multiplier;
        }, 0);

    const summary = document.createElement("div");
    summary.className = "recurring-summary";

    const summaryLabel = document.createElement("small");
    summaryLabel.textContent = "ЗАПЛАНИРОВАНО В МЕСЯЦ";

    const summaryAmount = document.createElement("strong");
    summaryAmount.textContent = formatMoney(monthlyTotal);

    const summaryCount = document.createElement("span");
    summaryCount.textContent =
        `${recurringPayments.length} активных платежа`;

    summary.append(summaryLabel, summaryAmount, summaryCount);
    list.appendChild(summary);

    const tabs = document.createElement("div");
    tabs.className = "recurring-tabs";

    [
        { id: "upcoming", title: "Предстоящие" },
        { id: "all", title: "Все платежи" }
    ].forEach(tab => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = tab.title;
        button.className =
            currentRecurringFilter === tab.id ? "active" : "";

        button.addEventListener("click", () => {
            currentRecurringFilter = tab.id;
            renderRecurring();
        });

        tabs.appendChild(button);
    });

    list.appendChild(tabs);

    const sortedPayments = recurringPayments
        .slice()
        .sort((a, b) =>
            String(a.nextDate).localeCompare(String(b.nextDate))
        );

    const visiblePayments = sortedPayments.filter(payment => {
        if (currentRecurringFilter === "all") return true;
        return payment.nextDate >= today;
    });

    sortedPayments.forEach(payment => {
        if (!payment.nextDate) return;

        const difference = Math.round(
            (parseLocalDate(payment.nextDate) -
             parseLocalDate(today)) / 86400000
        );

        if (difference >= 0 && difference <= 2 && notice) {
            const warning = document.createElement("div");
            warning.className = "recurring-notice";
            warning.textContent =
                `Скоро платёж: ${payment.emoji} ${payment.name} — ` +
                formatMoney(payment.amount);

            notice.appendChild(warning);
        }
    });

    if (!visiblePayments.length) {
        const empty = document.createElement("p");
        empty.className = "category-empty";
        empty.textContent = recurringPayments.length
            ? "Предстоящих платежей пока нет"
            : "Регулярных платежей пока нет. Добавь первый платёж.";

        list.appendChild(empty);
        return;
    }

    visiblePayments.forEach(payment => {
        const card = document.createElement("div");
        card.className = "recurring-card";

        const info = document.createElement("div");
        info.className = "recurring-info";

        const title = document.createElement("strong");
        title.textContent = payment.name;

        const date = document.createElement("small");
        date.textContent = formatDate(payment.nextDate);

        const frequency = document.createElement("small");
        frequency.textContent =
            frequencyNames[payment.frequency] || "Регулярный платёж";

        info.append(title, date, frequency);

        const amount = document.createElement("strong");
        amount.className = payment.type === "income"
            ? "operation-income"
            : "operation-expense";

        amount.textContent =
            `${payment.type === "income" ? "+" : "−"}` +
            formatMoney(payment.amount);

        const actions = document.createElement("div");
        actions.className = "recurring-actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "✎";
        editButton.dataset.recurringAction = "edit";
        editButton.dataset.id = payment.id;
        editButton.title = "Редактировать";

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "×";
        deleteButton.dataset.recurringAction = "delete";
        deleteButton.dataset.id = payment.id;
        deleteButton.title = "Удалить";

        actions.append(editButton, deleteButton);
        card.append(info, amount, actions);
        list.appendChild(card);
    });
}

// Выбор иконки
document.querySelectorAll(".recurring-emoji").forEach(button => {
    button.addEventListener("click", () => {
        selectedRecurringEmoji = button.textContent.trim();

        document.querySelectorAll(".recurring-emoji").forEach(item => {
            item.classList.toggle("selected", item === button);
        });
    });
});

// При смене типа обновляем категории
recurringType?.addEventListener("change", () => {
    fillRecurringOptions();
});

// Открытие формы
document.getElementById("addRecurring")?.addEventListener("click", () => {
    openRecurringModal();
});

// Закрытие формы
document.getElementById("closeRecurringModal")?.addEventListener("click", () => {
    recurringModal.hidden = true;
});

// Сохранение платежа
document.getElementById("saveRecurring")?.addEventListener("click", () => {
    const name = recurringName.value.trim();
    const type = recurringType.value;
    const amount = Number(recurringAmount.value);
    const categoryId = recurringCategory.value;
    const accountId = recurringAccount.value;
    const frequency = recurringFrequency.value;
    const nextDate = recurringNextDate.value;

    const category = categories.find(item =>
        item.id === categoryId && item.type === type
    );

    const account = accounts.find(item =>
        String(item.id) === String(accountId)
    );

    if (!name) {
        alert("Введи название платежа");
        return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Укажи корректную сумму");
        return;
    }

    if (!category || !account || !nextDate) {
        alert("Заполни категорию, счёт и дату");
        return;
    }

    if (editingRecurringId) {
        const payment = recurringPayments.find(
            item => item.id === editingRecurringId
        );

        if (!payment) return;

        payment.name = name;
        payment.type = type;
        payment.amount = amount;
        payment.categoryId = categoryId;
        payment.accountId = accountId;
        payment.frequency = frequency;
        payment.nextDate = nextDate;
        payment.emoji = selectedRecurringEmoji;
    } else {
        recurringPayments.push({
            id: `recurring-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name,
            type,
            amount,
            categoryId,
            accountId,
            frequency,
            nextDate,
            emoji: selectedRecurringEmoji
        });
    }

    saveRecurringPayments();
    recurringModal.hidden = true;
    renderRecurring();
});

// Редактирование и удаление
document.getElementById("financeRecurringList")?.addEventListener("click", event => {
    const button = event.target.closest("[data-recurring-action]");
    if (!button) return;

    const payment = recurringPayments.find(
        item => item.id === button.dataset.id
    );

    if (!payment) return;

    if (button.dataset.recurringAction === "edit") {
        openRecurringModal(payment);
    }

    if (button.dataset.recurringAction === "delete") {
        if (!confirm(`Удалить регулярный платёж «${payment.name}»?`)) {
            return;
        }

        recurringPayments = recurringPayments.filter(
            item => item.id !== payment.id
        );

        saveRecurringPayments();
        renderRecurring();
    }
});

// ==============================
// АВТОМАТИЧЕСКАЯ ОБРАБОТКА ПЛАТЕЖЕЙ
// ==============================

function processRecurringPayments() {
    const today = getLocalDateString();
    let transactionsChanged = false;
    let recurringChanged = false;

    recurringPayments.forEach(payment => {
        if (!payment.nextDate || !payment.frequency) return;

        let safetyCounter = 0;

        while (payment.nextDate <= today && safetyCounter < 1000) {
            const dueDate = payment.nextDate;

            const transactionId =
                `recurring-transaction-${payment.id}-${dueDate}`;

            const alreadyAdded = transactions.some(
                item => item.id === transactionId
            );

            if (!alreadyAdded) {
                const category = categories.find(
                    item => item.id === payment.categoryId
                );

                const account = accounts.find(
                    item => String(item.id) === String(payment.accountId)
                );

                if (!category || !account) {
                    break;
                }

                const transactionDate = parseLocalDate(dueDate);

                transactions.push({
                    id: transactionId,
                    type: payment.type,
                    amount: Number(payment.amount),
                    category_id: payment.categoryId,
                    category: category.name,
                    account_id: payment.accountId,
                    date: transactionDate.toISOString(),
                    recurring_id: payment.id
                });

                transactionsChanged = true;
            }

            payment.nextDate = addRecurringPeriod(
                payment.nextDate,
                payment.frequency
            );

            recurringChanged = true;
            safetyCounter++;
        }
    });

    if (transactionsChanged) {
        saveStorage("controlTransactions", transactions);
        updateFinance();
    }

    if (recurringChanged) {
        saveRecurringPayments();
    }
}


let currentCategoryType = "income";
let editingCategoryId = null;
let selectedEmoji = "💰";
let selectedColor = "#A5C9AD";

const categoryList = document.getElementById("financeCategoryList");
const categoryModal = document.getElementById("categoryModal");
const categoryNameInput = document.getElementById("categoryName");
const categoryModalTitle = document.getElementById("categoryModalTitle");

// ==============================
// ОТОБРАЖЕНИЕ КАТЕГОРИЙ
// ==============================

function renderCategories() {
    if (!categoryList) return;

    categoryList.innerHTML = "";

    const filtered = categories.filter(
        category => category.type === currentCategoryType
    );

    if (!filtered.length) {
        const empty = document.createElement("p");
        empty.className = "category-empty";
        empty.textContent = "Категорий пока нет";
        categoryList.appendChild(empty);
        return;
    }

    filtered.forEach(category => {
        const row = document.createElement("div");
        row.className = "category-row";

        const icon = document.createElement("div");
        icon.className = "category-row-icon";
        icon.textContent = category.emoji;
        icon.style.background = `${category.color}20`;
        icon.style.color = category.color;

        const name = document.createElement("strong");
        name.className = "category-row-name";
        name.textContent = category.name;

        const actions = document.createElement("div");
        actions.className = "category-actions";

        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "✎";
        editButton.dataset.action = "edit";
        editButton.dataset.id = category.id;

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "×";
        deleteButton.dataset.action = "delete";
        deleteButton.dataset.id = category.id;

        actions.append(editButton, deleteButton);
        row.append(icon, name, actions);
        categoryList.appendChild(row);
    });
}

// ==============================
// ВКЛАДКИ КАТЕГОРИЙ
// ==============================

document.querySelectorAll(".category-tab").forEach(button => {
    button.addEventListener("click", () => {
        currentCategoryType = button.dataset.categoryType;

        document.querySelectorAll(".category-tab").forEach(tab => {
            tab.classList.toggle("active", tab === button);
        });

        renderCategories();
    });
});

// ==============================
// ОТКРЫТИЕ РЕДАКТОРА
// ==============================

function openCategoryModal(category = null) {
    if (!categoryModal) return;

    editingCategoryId = category?.id || null;

    categoryModalTitle.textContent = category
        ? "Редактировать категорию"
        : "Новая категория";

    categoryNameInput.value = category?.name || "";

    selectedEmoji = category?.emoji || "💰";
    selectedColor = category?.color || "#A5C9AD";

    document.querySelectorAll(".emoji-option").forEach(button => {
        button.classList.toggle(
            "selected",
            button.textContent.trim() === selectedEmoji
        );
    });

    document.querySelectorAll(".category-color").forEach(button => {
        button.classList.toggle(
            "selected",
            button.dataset.color === selectedColor
        );
    });

    categoryModal.hidden = false;
    categoryNameInput.focus();
}

document.getElementById("addCategory")?.addEventListener("click", () => {
    openCategoryModal();
});

document.getElementById("closeCategoryModal")?.addEventListener("click", () => {
    categoryModal.hidden = true;
});

// ==============================
// ВЫБОР ЭМОДЗИ
// ==============================

document.querySelectorAll(".emoji-option").forEach(button => {
    button.addEventListener("click", () => {
        selectedEmoji = button.textContent.trim();

        document.querySelectorAll(".emoji-option").forEach(item => {
            item.classList.toggle("selected", item === button);
        });
    });
});

// ==============================
// ВЫБОР ЦВЕТА
// ==============================

document.querySelectorAll(".category-color").forEach(button => {
    button.addEventListener("click", () => {
        selectedColor = button.dataset.color;

        document.querySelectorAll(".category-color").forEach(item => {
            item.classList.toggle("selected", item === button);
        });
    });
});

// ==============================
// СОХРАНЕНИЕ КАТЕГОРИИ
// ==============================

document.getElementById("saveCategory")?.addEventListener("click", () => {
    const name = categoryNameInput.value.trim();

    if (!name) {
        alert("Введи название категории");
        return;
    }

    const duplicate = categories.some(category =>
        category.type === currentCategoryType &&
        category.name.toLowerCase() === name.toLowerCase() &&
        category.id !== editingCategoryId
    );

    if (duplicate) {
        alert("Такая категория уже существует");
        return;
    }

    if (editingCategoryId) {
        const category = categories.find(
            item => item.id === editingCategoryId
        );

        if (category) {
            const oldName = category.name;

            category.name = name;
            category.emoji = selectedEmoji;
            category.color = selectedColor;

            transactions.forEach(transaction => {
                if (transaction.category_id === category.id) {
                    transaction.category = name;
                } else if (
                    !transaction.category_id &&
                    transaction.category === oldName
                ) {
                    transaction.category = name;
                }
            });

            saveStorage("controlTransactions", transactions);
        }
    } else {
        categories.push({
            id: `category-${Date.now()}`,
            type: currentCategoryType,
            name,
            emoji: selectedEmoji,
            color: selectedColor
        });
    }

    saveStorage("controlCategories", categories);

    categoryModal.hidden = true;
    renderCategories();
    updateCategories();
    updateFinance();
});

// ==============================
// РЕДАКТИРОВАНИЕ И УДАЛЕНИЕ
// ==============================

categoryList?.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const category = categories.find(
        item => item.id === button.dataset.id
    );

    if (!category) return;

    if (button.dataset.action === "edit") {
        openCategoryModal(category);
    }

    if (button.dataset.action === "delete") {
        const confirmed = confirm(
            `Удалить категорию «${category.name}»?`
        );

        if (!confirmed) return;

        categories = categories.filter(
            item => item.id !== category.id
        );

        saveStorage("controlCategories", categories);

        renderCategories();
        updateCategories();
        updateFinance();
    }
});


// ==============================
// ФИНАНСОВАЯ АНАЛИТИКА
// ==============================

function renderFinanceAnalytics() {
    const summary = document.getElementById("financeAnalyticsSummary");
    const chart = document.getElementById("financeAnalyticsChart");
    const categoryBlock =
        document.getElementById("financeAnalyticsCategories");

    if (!summary || !chart || !categoryBlock) return;

    summary.innerHTML = "";
    chart.innerHTML = "";
    categoryBlock.innerHTML = "";

    const formatMoney = value =>
        `${Math.round(value).toLocaleString("ru-RU")} ₽`;

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    const currentMonthTransactions = transactions.filter(item => {
        const date = new Date(item.date);

        return !Number.isNaN(date.getTime()) &&
            date.getFullYear() === currentYear &&
            date.getMonth() === currentMonth;
    });

    let income = 0;
    let expense = 0;

    currentMonthTransactions.forEach(item => {
        const amount = Number(item.amount) || 0;

        if (item.type === "income") income += amount;
        if (item.type === "expense") expense += amount;
    });

    const balance = income - expense;

    const summaryHeader = document.createElement("div");
    summaryHeader.className = "analytics-period";

    const periodLabel = document.createElement("span");
    periodLabel.textContent = "ФИНАНСОВАЯ АНАЛИТИКА";

    const period = document.createElement("strong");
    period.textContent = now.toLocaleDateString("ru-RU", {
        month: "long",
        year: "numeric"
    });

    summaryHeader.append(periodLabel, period);
    summary.appendChild(summaryHeader);

    const balanceCard = document.createElement("div");
    balanceCard.className = "analytics-balance-card";

    const balanceLabel = document.createElement("small");
    balanceLabel.textContent = "ОБЩИЙ ИТОГ ЗА ПЕРИОД";

    const balanceValue = document.createElement("strong");
    balanceValue.textContent = formatMoney(balance);
    balanceValue.className = balance >= 0
        ? "analytics-positive"
        : "analytics-negative";

    balanceCard.append(balanceLabel, balanceValue);
    summary.appendChild(balanceCard);

    const stats = document.createElement("div");
    stats.className = "analytics-stats";

    [
        {
            title: "Доходы",
            value: income,
            sign: "+",
            className: "analytics-positive"
        },
        {
            title: "Расходы",
            value: expense,
            sign: "−",
            className: "analytics-negative"
        }
    ].forEach(item => {
        const card = document.createElement("div");
        card.className = "analytics-stat-card";

        const label = document.createElement("small");
        label.textContent = item.title;

        const value = document.createElement("strong");
        value.className = item.className;
        value.textContent = item.sign + formatMoney(item.value);

        card.append(label, value);
        stats.appendChild(card);
    });

    summary.appendChild(stats);

    // ДИНАМИКА ЗА ПОСЛЕДНИЕ 6 МЕСЯЦЕВ

    const chartTitle = document.createElement("h3");
    chartTitle.textContent = "Динамика финансов";
    chart.appendChild(chartTitle);

    const months = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date(currentYear, currentMonth - i, 1);

        months.push({
            year: date.getFullYear(),
            month: date.getMonth(),
            label: date.toLocaleDateString("ru-RU", {
                month: "short"
            }),
            income: 0,
            expense: 0
        });
    }

    transactions.forEach(item => {
        const date = new Date(item.date);

        if (Number.isNaN(date.getTime())) return;

        const month = months.find(value =>
            value.year === date.getFullYear() &&
            value.month === date.getMonth()
        );

        if (!month) return;

        const amount = Number(item.amount) || 0;

        if (item.type === "income") month.income += amount;
        if (item.type === "expense") month.expense += amount;
    });

    const maxValue = Math.max(
        1,
        ...months.flatMap(item => [item.income, item.expense])
    );

    const chartLegend = document.createElement("div");
    chartLegend.className = "analytics-legend";
    chartLegend.innerHTML = `
        <span><i class="legend-income"></i> Доходы</span>
        <span><i class="legend-expense"></i> Расходы</span>
    `;
    chart.appendChild(chartLegend);

    months.forEach(month => {
        const row = document.createElement("div");
        row.className = "analytics-month";

        const label = document.createElement("span");
        label.className = "analytics-month-label";
        label.textContent = month.label;

        const bars = document.createElement("div");
        bars.className = "analytics-bars";

        [
            { value: month.income, className: "analytics-income-bar" },
            { value: month.expense, className: "analytics-expense-bar" }
        ].forEach(item => {
            const track = document.createElement("div");
            track.className = "analytics-bar-track";

            const bar = document.createElement("div");
            bar.className = item.className;
            bar.style.width =
                `${item.value / maxValue * 100}%`;

            track.appendChild(bar);
            bars.appendChild(track);
        });

        row.append(label, bars);
        chart.appendChild(row);
    });

    // РАСХОДЫ ПО КАТЕГОРИЯМ ЗА ТЕКУЩИЙ МЕСЯЦ

    const categoryTitle = document.createElement("h3");
    categoryTitle.textContent = "Расходы по категориям";
    categoryBlock.appendChild(categoryTitle);

    const totals = {};

    currentMonthTransactions
        .filter(item => item.type === "expense")
        .forEach(item => {
            const category = categories.find(
                cat => cat.id === item.category_id
            );

            const name = category?.name || item.category || "Другое";

            if (!totals[name]) {
                totals[name] = {
                    name,
                    emoji: category?.emoji || "📦",
                    color: category?.color || "#8DB8D8",
                    amount: 0
                };
            }

            totals[name].amount += Number(item.amount) || 0;
        });

    const sorted = Object.values(totals)
        .sort((a, b) => b.amount - a.amount);

    if (!sorted.length) {
        const empty = document.createElement("p");
        empty.className = "category-empty";
        empty.textContent =
            "В этом месяце пока нет расходов для анализа";

        categoryBlock.appendChild(empty);
        return;
    }

    sorted.forEach(item => {
        const row = document.createElement("div");
        row.className = "analytics-category";

        const info = document.createElement("div");
        info.className = "analytics-category-info";

        const name = document.createElement("strong");
        name.textContent = `${item.emoji} ${item.name}`;

        const amount = document.createElement("span");
        amount.textContent = formatMoney(item.amount);

        info.append(name, amount);

        const track = document.createElement("div");
        track.className = "analytics-category-track";

        const fill = document.createElement("div");
        fill.className = "analytics-category-fill";
        fill.style.width =
            `${expense > 0 ? item.amount / expense * 100 : 0}%`;
        fill.style.background = item.color;

        track.appendChild(fill);
        row.append(info, track);
        categoryBlock.appendChild(row);
    });
}



// ==============================
// КАЛЕНДАРЬ — ЛОКАЛЬНЫЕ СОБЫТИЯ
// ==============================

let calendarEvents = loadStorage("controlCalendarEvents", []);
if (!Array.isArray(calendarEvents)) calendarEvents = [];

let calendarViewDate = new Date();
let calendarSelectedDate = getLocalDateString();
let editingCalendarEventId = null;

const calendarGrid = document.getElementById("calendarGrid");
const calendarMonthLabel = document.getElementById("calendarMonthLabel");
const calendarSelectedDateLabel = document.getElementById("calendarSelectedDate");
const calendarEventsList = document.getElementById("calendarEvents");
const calendarEventModal = document.getElementById("calendarEventModal");
const calendarEventTitle = document.getElementById("calendarEventTitle");
const calendarEventDate = document.getElementById("calendarEventDate");
const calendarEventTime = document.getElementById("calendarEventTime");
const calendarEventDescription = document.getElementById("calendarEventDescription");

function saveCalendarEvents() {
    saveStorage("controlCalendarEvents", calendarEvents);
}

function formatCalendarDate(dateString, options = {}) {
    const date = parseLocalDate(dateString);
    return date.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        ...options
    });
}

function renderCalendar() {
    if (!calendarGrid || !calendarMonthLabel) return;

    const year = calendarViewDate.getFullYear();
    const month = calendarViewDate.getMonth();

    calendarMonthLabel.textContent = calendarViewDate.toLocaleDateString("ru-RU", {
        month: "long",
        year: "numeric"
    });

    calendarGrid.innerHTML = "";

    const firstDay = new Date(year, month, 1);
    const mondayOffset = (firstDay.getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const totalCells = Math.ceil((mondayOffset + daysInMonth) / 7) * 7;
    const today = getLocalDateString();

    for (let index = 0; index < totalCells; index++) {
        const date = new Date(year, month, 1 - mondayOffset + index);
        const dateString = getLocalDateString(date);
        const dayEvents = calendarEvents.some(item => item.date === dateString);
        const dayTasks = Array.isArray(tasks) && tasks.some(
            item => item.dueDate === dateString && !item.completed
        );

        const button = document.createElement("button");
        button.type = "button";
        button.className = "calendar-day";
        button.textContent = String(date.getDate());

        if (date.getMonth() !== month) button.classList.add("outside");
        if (dateString === today) button.classList.add("today");
        if (dateString === calendarSelectedDate) button.classList.add("selected");
        if (dayEvents || dayTasks) button.classList.add("has-events");
        if (dayEvents && dayTasks) button.classList.add("has-events-and-tasks");
        else if (dayTasks) button.classList.add("has-tasks");

        button.setAttribute("aria-label", formatCalendarDate(dateString));
        button.addEventListener("click", () => {
            calendarSelectedDate = dateString;
            calendarViewDate = new Date(date.getFullYear(), date.getMonth(), 1);
            renderCalendar();
        });

        calendarGrid.appendChild(button);
    }

    renderCalendarEvents();
    renderTasks();
}

function renderCalendarEvents() {
    if (!calendarEventsList || !calendarSelectedDateLabel) return;

    calendarSelectedDateLabel.textContent = formatCalendarDate(
        calendarSelectedDate,
        { weekday: "long" }
    );

    calendarEventsList.innerHTML = "";

    const dayEvents = calendarEvents
        .filter(item => item.date === calendarSelectedDate)
        .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));

    if (!dayEvents.length) {
        const empty = document.createElement("div");
        empty.className = "calendar-empty";
        empty.textContent = "На этот день пока ничего не запланировано. Добавь событие, чтобы не забыть о важном.";
        calendarEventsList.appendChild(empty);
        return;
    }

    dayEvents.forEach(item => {
        const card = document.createElement("article");
        card.className = "calendar-event-card";

        const time = document.createElement("div");
        time.className = "calendar-event-time";
        time.textContent = item.time || "Весь день";

        const main = document.createElement("div");
        main.className = "calendar-event-main";

        const title = document.createElement("strong");
        title.textContent = item.title;

        main.appendChild(title);

        if (item.description) {
            const description = document.createElement("p");
            description.textContent = item.description;
            main.appendChild(description);
        }

        const actions = document.createElement("div");
        actions.className = "calendar-event-actions";

        const edit = document.createElement("button");
        edit.type = "button";
        edit.textContent = "✎";
        edit.title = "Редактировать";
        edit.addEventListener("click", () => openCalendarEventModal(item));

        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "×";
        remove.title = "Удалить";
        remove.addEventListener("click", () => {
            if (!confirm(`Удалить событие «${item.title}»?`)) return;
            calendarEvents = calendarEvents.filter(event => event.id !== item.id);
            saveCalendarEvents();
            renderCalendar();
        });

        actions.append(edit, remove);
        card.append(time, main, actions);
        calendarEventsList.appendChild(card);
    });
}

function openCalendarEventModal(item = null) {
    editingCalendarEventId = item?.id || null;

    document.getElementById("calendarModalTitle").textContent = item
        ? "Редактировать событие"
        : "Новое событие";

    calendarEventTitle.value = item?.title || "";
    calendarEventDate.value = item?.date || calendarSelectedDate;
    calendarEventTime.value = item?.time || "";
    calendarEventDescription.value = item?.description || "";

    calendarEventModal.hidden = false;
    calendarEventTitle.focus();
}

document.getElementById("calendarPrevMonth")?.addEventListener("click", () => {
    calendarViewDate = new Date(
        calendarViewDate.getFullYear(),
        calendarViewDate.getMonth() - 1,
        1
    );
    renderCalendar();
});

document.getElementById("calendarNextMonth")?.addEventListener("click", () => {
    calendarViewDate = new Date(
        calendarViewDate.getFullYear(),
        calendarViewDate.getMonth() + 1,
        1
    );
    renderCalendar();
});

document.getElementById("calendarToday")?.addEventListener("click", () => {
    const today = new Date();
    calendarViewDate = new Date(today.getFullYear(), today.getMonth(), 1);
    calendarSelectedDate = getLocalDateString(today);
    renderCalendar();
});

document.getElementById("addCalendarEvent")?.addEventListener("click", () => {
    openCalendarEventModal();
});

document.getElementById("closeCalendarModal")?.addEventListener("click", () => {
    calendarEventModal.hidden = true;
});

calendarEventModal?.addEventListener("click", event => {
    if (event.target === calendarEventModal) {
        calendarEventModal.hidden = true;
    }
});

document.getElementById("saveCalendarEvent")?.addEventListener("click", () => {
    const title = calendarEventTitle.value.trim();
    const date = calendarEventDate.value;
    const time = calendarEventTime.value;
    const description = calendarEventDescription.value.trim();

    if (!title) {
        alert("Введи название события");
        calendarEventTitle.focus();
        return;
    }

    if (!date) {
        alert("Выбери дату события");
        return;
    }

    if (editingCalendarEventId) {
        const item = calendarEvents.find(event => event.id === editingCalendarEventId);
        if (!item) return;

        item.title = title;
        item.date = date;
        item.time = time;
        item.description = description;
        item.updatedAt = new Date().toISOString();
    } else {
        calendarEvents.push({
            id: `calendar-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            title,
            date,
            time,
            description,
            createdAt: new Date().toISOString()
        });
    }

    calendarSelectedDate = date;
    const selected = parseLocalDate(date);
    calendarViewDate = new Date(selected.getFullYear(), selected.getMonth(), 1);

    saveCalendarEvents();
    calendarEventModal.hidden = true;
    renderCalendar();
});


// ==============================
// ЗАДАЧИ — ЛОКАЛЬНОЕ ХРАНЕНИЕ
// ==============================

let tasks = loadStorage("controlTasks", []);
if (!Array.isArray(tasks)) tasks = [];
let currentTaskFilter = "all";
let editingTaskId = null;

const tasksList = document.getElementById("tasksList");
const taskModal = document.getElementById("taskModal");
const taskTitleInput = document.getElementById("taskTitle");
const taskDescriptionInput = document.getElementById("taskDescription");
const taskDueDateInput = document.getElementById("taskDueDate");
const taskDueTimeInput = document.getElementById("taskDueTime");
const taskPriorityInput = document.getElementById("taskPriority");

function saveTasks() {
    saveStorage("controlTasks", tasks);
}

function formatTaskDate(dateString) {
    if (!dateString) return "Без срока";
    const date = new Date(`${dateString}T00:00:00`);
    if (Number.isNaN(date.getTime())) return "Некорректная дата";
    const today = getLocalDateString();
    const tomorrow = getLocalDateString(new Date(Date.now() + 86400000));
    if (dateString === today) return "Сегодня";
    if (dateString === tomorrow) return "Завтра";
    return date.toLocaleDateString("ru-RU", { day:"numeric", month:"short", year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined });
}

function renderTasks() {
    if (!tasksList) return;
    tasksList.innerHTML = "";

    const completedCount = tasks.filter(task => task.completed).length;
    const activeCount = tasks.length - completedCount;
    const progress = tasks.length ? Math.round(completedCount / tasks.length * 100) : 0;
    document.getElementById("tasksRemaining").textContent = String(activeCount);
    document.getElementById("tasksProgressText").textContent = `${progress}%`;
    document.getElementById("tasksProgressFill").style.width = `${progress}%`;
    document.getElementById("tasksProgressCaption").textContent = tasks.length
        ? `Выполнено ${completedCount} из ${tasks.length} задач`
        : "Добавь первую задачу, чтобы начать планирование";

    let visible = tasks.filter(task => {
        if (currentTaskFilter === "active") return !task.completed;
        if (currentTaskFilter === "completed") return task.completed;
        return true;
    });

    visible.sort((a, b) => {
        if (Boolean(a.completed) !== Boolean(b.completed)) return a.completed ? 1 : -1;
        const aDate = a.dueDate || "9999-12-31";
        const bDate = b.dueDate || "9999-12-31";
        if (aDate !== bDate) return aDate.localeCompare(bDate);
        const rank = { high:0, normal:1, low:2 };
        return (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1);
    });

    if (!visible.length) {
        const empty = document.createElement("div");
        empty.className = "task-empty";
        empty.textContent = currentTaskFilter === "completed"
            ? "Здесь появятся выполненные задачи."
            : currentTaskFilter === "active"
                ? "Активных задач нет. Можно немного выдохнуть или добавить новую."
                : "Пока задач нет. Нажми «Новая задача», чтобы добавить первую.";
        tasksList.appendChild(empty);
        return;
    }

    const priorityNames = { high:"Высокий", normal:"Обычный", low:"Низкий" };
    visible.forEach(task => {
        const card = document.createElement("article");
        card.className = `task-card${task.completed ? " completed" : ""}`;

        const check = document.createElement("button");
        check.type = "button";
        check.className = "task-check";
        check.textContent = task.completed ? "✓" : "";
        check.title = task.completed ? "Вернуть в активные" : "Отметить выполненной";
        check.addEventListener("click", () => {
            task.completed = !task.completed;
            task.completedAt = task.completed ? new Date().toISOString() : null;
            saveTasks();
            renderTasks();
            renderCalendar();
        });

        const main = document.createElement("div");
        main.className = "task-main";
        const titleRow = document.createElement("div");
        titleRow.className = "task-title-row";
        const title = document.createElement("strong");
        title.className = "task-title";
        title.textContent = task.title;
        const priority = document.createElement("span");
        priority.className = `task-priority ${task.priority || "normal"}`;
        priority.textContent = priorityNames[task.priority] || "Обычный";
        titleRow.append(title, priority);

        const meta = document.createElement("div");
        meta.className = "task-meta";
        const due = document.createElement("span");
        due.textContent = `◷ ${formatTaskDate(task.dueDate)}${task.dueTime ? ` · ${task.dueTime}` : ""}`;
        meta.appendChild(due);
        main.append(titleRow, meta);
        if (task.description) {
            const description = document.createElement("p");
            description.className = "task-description";
            description.textContent = task.description;
            main.appendChild(description);
        }

        const actions = document.createElement("div");
        actions.className = "task-actions";
        const edit = document.createElement("button");
        edit.type = "button"; edit.textContent = "✎"; edit.title = "Редактировать";
        edit.addEventListener("click", () => openTaskModal(task));
        const remove = document.createElement("button");
        remove.type = "button"; remove.textContent = "×"; remove.title = "Удалить";
        remove.addEventListener("click", () => {
            if (!confirm(`Удалить задачу «${task.title}»?`)) return;
            tasks = tasks.filter(item => item.id !== task.id);
            saveTasks();
            renderTasks();
            renderCalendar();
        });
        actions.append(edit, remove);
        card.append(check, main, actions);
        tasksList.appendChild(card);
    });
}

function openTaskModal(task = null) {
    editingTaskId = task?.id || null;
    document.getElementById("taskModalTitle").textContent = task ? "Редактировать задачу" : "Новая задача";
    taskTitleInput.value = task?.title || "";
    taskDescriptionInput.value = task?.description || "";
    taskDueDateInput.value = task?.dueDate || calendarSelectedDate;
    taskDueTimeInput.value = task?.dueTime || "";
    taskPriorityInput.value = task?.priority || "normal";
    taskModal.hidden = false;
    taskTitleInput.focus();
}

document.getElementById("addTask")?.addEventListener("click", () => openTaskModal());
document.getElementById("closeTaskModal")?.addEventListener("click", () => { taskModal.hidden = true; });
taskModal?.addEventListener("click", event => { if (event.target === taskModal) taskModal.hidden = true; });
document.getElementById("saveTask")?.addEventListener("click", () => {
    const title = taskTitleInput.value.trim();
    if (!title) { alert("Введи название задачи"); taskTitleInput.focus(); return; }
    const data = {
        title,
        description: taskDescriptionInput.value.trim(),
        dueDate: taskDueDateInput.value,
        dueTime: taskDueTimeInput.value,
        priority: taskPriorityInput.value
    };
    if (editingTaskId) {
        const task = tasks.find(item => item.id === editingTaskId);
        if (!task) return;
        Object.assign(task, data, { updatedAt:new Date().toISOString() });
    } else {
        tasks.push({ id:`task-${Date.now()}-${Math.random().toString(36).slice(2,8)}`, ...data, completed:false, createdAt:new Date().toISOString() });
    }
    saveTasks();
    taskModal.hidden = true;
    renderTasks();
    renderCalendar();
});

document.querySelectorAll("[data-task-filter]").forEach(button => {
    button.addEventListener("click", () => {
        currentTaskFilter = button.dataset.taskFilter;
        document.querySelectorAll("[data-task-filter]").forEach(item => item.classList.toggle("active", item === button));
        renderTasks();
    });
});


// ==============================
// ЦЕЛИ — ЛОКАЛЬНОЕ ХРАНЕНИЕ
// ==============================

let goals = loadStorage("controlGoals", []);
if (!Array.isArray(goals)) goals = [];
let currentGoalFilter = "all";
let editingGoalId = null;
const goalsList = document.getElementById("goalsList");
const goalModal = document.getElementById("goalModal");
const goalTitleInput = document.getElementById("goalTitle");
const goalDescriptionInput = document.getElementById("goalDescription");
const goalDeadlineInput = document.getElementById("goalDeadline");
const goalProgressInput = document.getElementById("goalProgress");

function saveGoals() { saveStorage("controlGoals", goals); }

function formatGoalDeadline(value) {
    if (!value) return "Без срока";
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return "Дата не указана";
    const today = getLocalDateString();
    if (value === today) return "Срок сегодня";
    const tomorrow = getLocalDateString(new Date(Date.now() + 86400000));
    if (value === tomorrow) return "Срок завтра";
    return `До ${date.toLocaleDateString("ru-RU", { day:"numeric", month:"long", year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined })}`;
}

function renderGoals() {
    if (!goalsList) return;
    goalsList.innerHTML = "";
    const completed = goals.filter(goal => Number(goal.progress) >= 100).length;
    const active = goals.length - completed;
    const average = goals.length ? Math.round(goals.reduce((sum, goal) => sum + Math.min(100, Math.max(0, Number(goal.progress) || 0)), 0) / goals.length) : 0;
    document.getElementById("goalsActiveCount").textContent = String(active);
    document.getElementById("goalsOverallProgress").textContent = `${average}%`;
    document.getElementById("goalsOverallFill").style.width = `${average}%`;
    document.getElementById("goalsSummaryCaption").textContent = goals.length ? `Достигнуто ${completed} из ${goals.length} целей` : "Добавь первую цель, чтобы начать.";

    const visible = goals.filter(goal => {
        const done = Number(goal.progress) >= 100;
        if (currentGoalFilter === "active") return !done;
        if (currentGoalFilter === "completed") return done;
        return true;
    }).sort((a, b) => {
        const aDone = Number(a.progress) >= 100, bDone = Number(b.progress) >= 100;
        if (aDone !== bDone) return aDone ? 1 : -1;
        const aDate = a.deadline || "9999-12-31", bDate = b.deadline || "9999-12-31";
        return aDate.localeCompare(bDate);
    });

    if (!visible.length) {
        const empty = document.createElement("div");
        empty.className = "goal-empty";
        empty.textContent = currentGoalFilter === "completed" ? "Достигнутые цели появятся здесь." : currentGoalFilter === "active" ? "Активных целей пока нет." : "Пока целей нет. Добавь первую и начни отслеживать прогресс.";
        goalsList.appendChild(empty);
        return;
    }

    visible.forEach(goal => {
        const progress = Math.min(100, Math.max(0, Number(goal.progress) || 0));
        const card = document.createElement("article");
        card.className = `goal-card${progress >= 100 ? " completed" : ""}`;
        const top = document.createElement("div"); top.className = "goal-card-top";
        const titleWrap = document.createElement("div"); titleWrap.className = "goal-card-title-wrap";
        const title = document.createElement("h4"); title.textContent = goal.title;
        const status = document.createElement("span"); status.className = `goal-status${progress >= 100 ? " done" : ""}`; status.textContent = progress >= 100 ? "Достигнута" : "В процессе";
        titleWrap.append(title, status);
        const actions = document.createElement("div"); actions.className = "goal-actions";
        const edit = document.createElement("button"); edit.type = "button"; edit.textContent = "✎"; edit.title = "Редактировать"; edit.addEventListener("click", () => openGoalModal(goal));
        const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "×"; remove.title = "Удалить"; remove.addEventListener("click", () => {
            if (!confirm(`Удалить цель «${goal.title}»?`)) return;
            goals = goals.filter(item => item.id !== goal.id); saveGoals(); renderGoals();
        });
        actions.append(edit, remove); top.append(titleWrap, actions); card.appendChild(top);
        if (goal.description) { const desc = document.createElement("p"); desc.className = "goal-description"; desc.textContent = goal.description; card.appendChild(desc); }
        const meta = document.createElement("div"); meta.className = "goal-meta"; meta.textContent = `◷ ${formatGoalDeadline(goal.deadline)}`; card.appendChild(meta);
        const progressHead = document.createElement("div"); progressHead.className = "goal-progress-heading";
        const progressLabel = document.createElement("span"); progressLabel.textContent = "ПРОГРЕСС";
        const progressValue = document.createElement("strong"); progressValue.textContent = `${progress}%`; progressHead.append(progressLabel, progressValue); card.appendChild(progressHead);
        const track = document.createElement("div"); track.className = "goal-progress-track"; const fill = document.createElement("div"); fill.style.width = `${progress}%`; track.appendChild(fill); card.appendChild(track);
        goalsList.appendChild(card);
    });
}

function openGoalModal(goal = null) {
    editingGoalId = goal?.id || null;
    document.getElementById("goalModalTitle").textContent = goal ? "Редактировать цель" : "Новая цель";
    goalTitleInput.value = goal?.title || "";
    goalDescriptionInput.value = goal?.description || "";
    goalDeadlineInput.value = goal?.deadline || "";
    goalProgressInput.value = String(goal?.progress ?? 0);
    goalModal.hidden = false; goalTitleInput.focus();
}

document.getElementById("addGoal")?.addEventListener("click", () => openGoalModal());
document.getElementById("closeGoalModal")?.addEventListener("click", () => { goalModal.hidden = true; });
goalModal?.addEventListener("click", event => { if (event.target === goalModal) goalModal.hidden = true; });
document.getElementById("saveGoal")?.addEventListener("click", () => {
    const title = goalTitleInput.value.trim();
    if (!title) { alert("Введи название цели"); goalTitleInput.focus(); return; }
    const rawProgress = Number(goalProgressInput.value);
    if (!Number.isFinite(rawProgress) || rawProgress < 0 || rawProgress > 100) { alert("Прогресс должен быть от 0 до 100%"); goalProgressInput.focus(); return; }
    const data = { title, description:goalDescriptionInput.value.trim(), deadline:goalDeadlineInput.value, progress:Math.round(rawProgress) };
    if (editingGoalId) {
        const goal = goals.find(item => item.id === editingGoalId); if (!goal) return;
        Object.assign(goal, data, { updatedAt:new Date().toISOString() });
    } else {
        goals.push({ id:`goal-${Date.now()}-${Math.random().toString(36).slice(2,8)}`, ...data, createdAt:new Date().toISOString() });
    }
    saveGoals(); goalModal.hidden = true; renderGoals();
});

document.querySelectorAll("[data-goal-filter]").forEach(button => {
    button.addEventListener("click", () => {
        currentGoalFilter = button.dataset.goalFilter;
        document.querySelectorAll("[data-goal-filter]").forEach(item => item.classList.toggle("active", item === button));
        renderGoals();
    });
});


// ==============================
// НАВИГАЦИЯ
// ==============================

const homePage = document.getElementById("homePage");
const contentPage = document.getElementById("contentPage");
const pageTitle = document.getElementById("pageTitle");
const pageContent = document.getElementById("pageContent");

const pageNames = {
    finance: "Финансы",
    calendar: "Календарь",
    goals: "Цели",
    notes: "Заметки",
    analytics: "Аналитика",
    habits: "Привычки",
    settings: "Настройки"
};

function openPage(page) {
    if (!pageNames[page]) return;

    homePage.hidden = true;
    contentPage.hidden = false;
    pageTitle.textContent = pageNames[page];

    const financePage = document.getElementById("financePage");
    const calendarPage = document.getElementById("calendarPage");
    const goalsPageElement = document.getElementById("goalsPage");
    const oldPlaceholder = document.getElementById("pagePlaceholder");

    oldPlaceholder?.remove();

    financePage.hidden = page !== "finance";
    if (calendarPage) calendarPage.hidden = page !== "calendar";
    if (goalsPageElement) goalsPageElement.hidden = page !== "goals";

    if (page === "finance") {
        showFinanceMenu();
    } else if (page === "calendar") {
        renderCalendar();
        renderTasks();
    } else if (page === "goals") {
        renderGoals();
    } else {
        const placeholder = document.createElement("p");
        placeholder.id = "pagePlaceholder";
        placeholder.className = "placeholder";
        placeholder.textContent =
            `Раздел «${pageNames[page]}» пока находится в разработке.`;

        pageContent.appendChild(placeholder);
    }

    window.scrollTo(0, 0);
}


function showFinanceMenu() {
    document.querySelector(".finance-navigation").hidden = false;
    document.getElementById("financeOverview").hidden = true;
    document.getElementById("financeCategories").hidden = true;
    document.getElementById("financeOtherSection").hidden = true;
    document.getElementById("financeRecurringContent").hidden = true;
    document.getElementById("financeAnalyticsContent").hidden = true;

    pageTitle.textContent = "Финансы";
}



function openFinanceSection(section) {
    const navigation = document.querySelector(".finance-navigation");
    const overview = document.getElementById("financeOverview");
    const categoryPage = document.getElementById("financeCategories");
    const other = document.getElementById("financeOtherSection");
    const recurring = document.getElementById("financeRecurringContent");
    const analytics = document.getElementById("financeAnalyticsContent");

    const sections = {
        operations: "financeOperationsContent",
        accounts: "financeAccountsContent",
        savings: "financeSavingsContent"
    };

    navigation.hidden = true;
    overview.hidden = true;
    categoryPage.hidden = true;
    other.hidden = true;
    recurring.hidden = true;
    analytics.hidden = true;

    Object.values(sections).forEach(id => {
        document.getElementById(id).hidden = true;
    });

    if (section === "overview") {
        overview.hidden = false;
        pageTitle.textContent = "Финансы / Обзор";
        updateFinance();

    } else if (section === "categories") {
        categoryPage.hidden = false;
        pageTitle.textContent = "Финансы / Категории";
        renderCategories();

    } else if (section === "recurring") {
        recurring.hidden = false;
        pageTitle.textContent = "Финансы / Регулярные платежи";
        renderRecurring();

    } else if (section === "analytics") {
        analytics.hidden = false;
        pageTitle.textContent = "Финансы / Аналитика";
        renderFinanceAnalytics();

    } else if (sections[section]) {
        other.hidden = false;

        const content = document.getElementById(sections[section]);
        content.hidden = false;

        const names = {
            operations: "Операции",
            accounts: "Счета",
            savings: "Накопления"
        };

        document.getElementById("financeOtherTitle").textContent =
            names[section];

        pageTitle.textContent = "Финансы / " + names[section];

        if (section === "operations") {
            renderOperations();
        }

        if (section === "accounts") {
            renderFinanceAccounts();
        }

        if (section === "savings") {
            renderSavings();
        }
    }

    window.scrollTo(0, 0);
}



document.querySelectorAll(".finance-nav-card").forEach(button => {
    button.addEventListener("click", () => {
        openFinanceSection(button.dataset.financePage);
    });
});

document.getElementById("financeBack")?.addEventListener("click", showFinanceMenu);
document.getElementById("financeOtherBack")?.addEventListener("click", showFinanceMenu);
document.getElementById("financeOverviewBack")?.addEventListener("click", showFinanceMenu);

document.querySelectorAll(".module").forEach(module => {
    module.addEventListener("click", () => {
        openPage(module.dataset.page);
    });
});

document.getElementById("backButton")?.addEventListener("click", () => {
    contentPage.hidden = true;
    homePage.hidden = false;
    window.scrollTo(0, 0);
});

document.getElementById("settingsButton")?.addEventListener("click", () => {
    openPage("settings");
});

// ==============================
// СЧЕТА — ЛОКАЛЬНЫЕ
// ==============================
// ==============================
// СЧЕТА — БАЛАНСЫ И ВЫБОР
// ==============================

const transactionAccount = document.getElementById("transactionAccount");
const accountOptions = document.getElementById("accountOptions");

let selectedAccountId = accounts[0]?.id || null;

// Баланс отдельного счёта
function getAccountBalance(accountId) {
    const account = accounts.find(
        item => String(item.id) === String(accountId)
    );

    if (!account) return 0;

    let balance = Number(account.opening_balance) || 0;

    transactions.forEach(transaction => {
        // Старые операции без счёта учитываем в наличных
        const transactionAccountId = transaction.account_id;

        const belongsToAccount =
            String(transactionAccountId) === String(accountId) ||
            (!transactionAccountId && account.id === "cash-default");

        if (!belongsToAccount) return;

        const amount = Number(transaction.amount) || 0;

        if (transaction.type === "income") balance += amount;
        if (transaction.type === "expense") balance -= amount;
    });
// Учитываем переводы в накопления и обратно
savingsHistory.forEach(operation => {
    if (String(operation.account_id) !== String(accountId)) return;

    const amount = Number(operation.amount) || 0;

    if (operation.type === "deposit") {
        balance -= amount;
    }

    if (operation.type === "withdrawal") {
        balance += amount;
    }
});
    return balance;
}

// Общий баланс всех счетов
function getTotalAccountsBalance() {
    return accounts.reduce(
        (total, account) => total + getAccountBalance(account.id),
        0
    );
}

// Баланс наличных
function getCashBalance() {
    return accounts
        .filter(account => account.account_type === "cash")
        .reduce((total, account) => total + getAccountBalance(account.id), 0);
}

// Баланс всех банков
function getBankBalance() {
    return accounts
        .filter(account => account.account_type === "bank")
        .reduce((total, account) => total + getAccountBalance(account.id), 0);
}

// Общая сумма во всех накоплениях
function getTotalSavingsBalance() {
    return savingsGoals.reduce(
        (total, goal) => total + (Number(goal.current_amount) || 0),
        0
    );
}

// Общий баланс: счета + накопления
function getOverallBalance() {
    return getTotalAccountsBalance() + getTotalSavingsBalance();
}

// Отображение счетов при добавлении операции
function renderAccounts() {
    if (!accountOptions) return;

    accountOptions.innerHTML = "";

    accounts.forEach(account => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "account-option";
        button.dataset.accountId = account.id;

        button.innerHTML = `
            <span class="account-icon">◈</span>
            <span class="account-check"></span>
            <strong></strong>
            <small></small>
        `;

        button.querySelector("strong").textContent = account.name;

        button.querySelector("small").textContent =
            `${getAccountBalance(account.id).toLocaleString("ru-RU")} ₽`;

        button.addEventListener("click", () => {
            selectAccount(account.id);
        });

        accountOptions.appendChild(button);
    });

    if (selectedAccountId && accounts.some(
        account => String(account.id) === String(selectedAccountId)
    )) {
        selectAccount(selectedAccountId);
    } else {
        selectedAccountId = accounts[0]?.id || null;

        if (selectedAccountId) {
            selectAccount(selectedAccountId);
        }
    }
}

// Выбор счёта
function selectAccount(accountId) {
    selectedAccountId = accountId;

    if (transactionAccount) {
        transactionAccount.value = String(accountId);
    }

    document.querySelectorAll(".account-option").forEach(button => {
        const selected = button.dataset.accountId === String(accountId);

        button.classList.toggle("selected", selected);

        const check = button.querySelector(".account-check");
        if (check) check.textContent = selected ? "✓" : "";
    });
}

renderAccounts();


// ==============================
// ОТОБРАЖЕНИЕ ЭКРАНА СЧЕТОВ
// ==============================

function renderFinanceAccounts() {
    const list = document.getElementById("financeAccountsList");
    const totalElement = document.getElementById("accountsTotalBalance");

    if (!list || !totalElement) return;

    list.innerHTML = "";

    totalElement.textContent =
        `${getTotalAccountsBalance().toLocaleString("ru-RU")} ₽`;

    // ЛОГОТИПЫ БАНКОВ
    const bankLogos = {
        "Сбербанк": "https://www.sberbank.ru/favicon.ico",
        "Т-Банк": "https://www.tbank.ru/favicon.ico",
        "Альфа-Банк": "https://alfabank.ru/favicon.ico",
        "ВТБ": "https://www.vtb.ru/favicon.ico",
        "Газпромбанк": "https://www.gazprombank.ru/favicon.ico",
        "Совкомбанк": "https://sovcombank.ru/favicon.ico",
        "Райффайзенбанк": "https://www.raiffeisen.ru/favicon.ico",
        "Россельхозбанк": "https://www.rshb.ru/favicon.ico",
        "МТС Банк": "https://www.mtsbank.ru/favicon.ico",
        "ОЗОН Банк": "https://finance.ozon.ru/favicon.ico",
        "Яндекс Банк": "https://bank.yandex.ru/favicon.ico",
        "Почта Банк": "https://www.pochtabank.ru/favicon.ico",
        "ПСБ": "https://www.psbank.ru/favicon.ico",
        "Банк Санкт-Петербург": "https://www.bspb.ru/favicon.ico",
        "Точка": "https://tochka.com/favicon.ico"
    };

    // НАЛИЧНЫЕ
    const cashSection = document.createElement("div");
    cashSection.className = "finance-account-section";

    cashSection.innerHTML = `
        <h3>Наличные</h3>
        <div class="finance-account-card">
            <span class="finance-account-icon">💵</span>
            <div class="finance-account-info">
                <strong>Наличные</strong>
                <small>Наличные деньги</small>
            </div>
            <strong class="finance-account-balance">
                ${getCashBalance().toLocaleString("ru-RU")} ₽
            </strong>
        </div>
    `;

    list.appendChild(cashSection);

    // БАНКОВСКИЕ СЧЕТА
    const bankSection = document.createElement("div");
    bankSection.className = "finance-account-section";

    const bankTitle = document.createElement("h3");
    bankTitle.textContent = "Банковские счета";

    bankSection.appendChild(bankTitle);

    const bankAccounts = accounts.filter(
        account => account.account_type === "bank"
    );

    if (!bankAccounts.length) {
        const empty = document.createElement("p");
        empty.textContent = "Банковских счетов пока нет";
        bankSection.appendChild(empty);
    }

    bankAccounts.forEach(account => {
        const card = document.createElement("div");
        card.className = "finance-account-card";

        const icon = document.createElement("img");
        icon.className = "finance-account-icon";
        icon.alt = account.name;

        const logoUrl = bankLogos[account.bank || account.name];

        if (logoUrl) {
            icon.src = logoUrl;
        } else {
            icon.hidden = true;
        }

        icon.onerror = () => {
            icon.hidden = true;
        };

        const info = document.createElement("div");
        info.className = "finance-account-info";

        const name = document.createElement("strong");
        name.textContent = account.name;

        const subtitle = document.createElement("small");
        subtitle.textContent = "Банковский счёт";

        info.append(name, subtitle);

        const balance = document.createElement("strong");
        balance.className = "finance-account-balance";
        balance.textContent =
            `${getAccountBalance(account.id).toLocaleString("ru-RU")} ₽`;

        
const actions = document.createElement("div");
actions.className = "finance-account-actions";

const editButton = document.createElement("button");
editButton.type = "button";
editButton.textContent = "✎";
editButton.title = "Редактировать";
editButton.dataset.editAccount = account.id;

const deleteButton = document.createElement("button");
deleteButton.type = "button";
deleteButton.textContent = "×";
deleteButton.title = "Удалить";
deleteButton.dataset.deleteAccount = account.id;

actions.append(editButton, deleteButton);

card.append(icon, info, balance, actions);
bankSection.appendChild(card);

    });

    list.appendChild(bankSection);
}


 // ==============================
// СОЗДАНИЕ И РЕДАКТИРОВАНИЕ СЧЕТОВ
// ==============================

const accountModal = document.getElementById("accountModal");
const accountBank = document.getElementById("accountBank");
const accountName = document.getElementById("accountName");
const accountOpeningBalance = document.getElementById("accountOpeningBalance");
const accountModalTitle = document.getElementById("accountModalTitle");

let editingAccountId = null;

document.getElementById("addFinanceAccount")?.addEventListener("click", () => {
    editingAccountId = null;

    accountModalTitle.textContent = "Новый счёт";
    accountBank.value = "Сбербанк";
accountName.value = "Сбербанк";
accountOpeningBalance.value = "0";

    accountModal.hidden = false;
});

document.getElementById("closeAccountModal")?.addEventListener("click", () => {
    accountModal.hidden = true;
});

accountBank?.addEventListener("change", () => {
    if (!editingAccountId) {
        accountName.value = accountBank.value;
    }
});

document.getElementById("saveFinanceAccount")?.addEventListener("click", () => {
    const bank = accountBank.value;
    const name = accountName.value.trim();
    const openingBalance = Number(accountOpeningBalance.value);

    if (!name) {
        alert("Введи название счёта");
        return;
    }

    if (!Number.isFinite(openingBalance) || openingBalance < 0) {
        alert("Укажи корректный начальный баланс");
        return;
    }

    const duplicate = accounts.some(account =>
        account.account_type === "bank" &&
        account.name.toLowerCase() === name.toLowerCase() &&
        account.id !== editingAccountId
    );

    if (duplicate) {
        alert("Счёт с таким названием уже существует");
        return;
    }

    if (editingAccountId) {
        const account = accounts.find(
            item => item.id === editingAccountId
        );

        if (account) {
            account.name = name;
            account.bank = bank;
            account.opening_balance = openingBalance;
        }
    } else {
        accounts.push({
            id: `bank-${Date.now()}`,
            name,
            bank,
            account_type: "bank",
            currency: "RUB",
            opening_balance: openingBalance
        });
    }

    saveStorage("controlAccounts", accounts);

    accountModal.hidden = true;

    renderAccounts();
    renderFinanceAccounts();
    updateFinance();
});


// ==============================
// РЕДАКТИРОВАНИЕ И УДАЛЕНИЕ СЧЕТОВ
// ==============================

document.getElementById("financeAccountsList")?.addEventListener("click", event => {
    const editButton = event.target.closest("[data-edit-account]");
    const deleteButton = event.target.closest("[data-delete-account]");

    if (editButton) {
        const account = accounts.find(
            item => String(item.id) === editButton.dataset.editAccount
        );

        if (!account) return;

        editingAccountId = account.id;
        accountModalTitle.textContent = "Редактировать счёт";
        accountBank.value = account.bank || "Другой банк";
        accountName.value = account.name;
        accountOpeningBalance.value = account.opening_balance || 0;

        accountModal.hidden = false;
    }

    if (deleteButton) {
        const account = accounts.find(
            item => String(item.id) === deleteButton.dataset.deleteAccount
        );

        if (!account) return;

const openingBalance = Number(account.opening_balance) || 0;

const hasTransactions = transactions.some(
    item => String(item.account_id) === String(account.id)
);

const hasSavingsOperations = savingsHistory.some(
    item => String(item.account_id) === String(account.id)
);

if (hasTransactions || hasSavingsOperations || openingBalance !== 0) {
    const confirmed = confirm(
        `При удалении счёта «${account.name}» его начальный баланс и операции будут перенесены в «Наличные». Общий баланс сохранится. Продолжить?`
    );

    if (!confirmed) return;

    transactions.forEach(transaction => {
        if (String(transaction.account_id) === String(account.id)) {
            transaction.account_id = "cash-default";
        }
    });

    savingsHistory.forEach(operation => {
        if (String(operation.account_id) === String(account.id)) {
            operation.account_id = "cash-default";
        }
    });

    const cashAccount = accounts.find(
        item => String(item.id) === "cash-default"
    );

    if (cashAccount) {
        cashAccount.opening_balance =
            (Number(cashAccount.opening_balance) || 0) + openingBalance;
    }

    saveStorage("controlTransactions", transactions);
    saveSavingsData();
} else {
    if (!confirm(`Удалить счёт «${account.name}»?`)) return;
}

accounts = accounts.filter(
    item => String(item.id) !== String(account.id)
);

if (selectedAccountId === account.id) {
    selectedAccountId = "cash-default";
}

saveStorage("controlAccounts", accounts);

renderAccounts();
renderFinanceAccounts();
updateFinance();
    }
});

// ==============================
// НАКОПЛЕНИЯ — ОТОБРАЖЕНИЕ
// ==============================

function renderSavings() {
    const list = document.getElementById("financeSavingsList");
    const totalElement = document.getElementById("savingsTotalBalance");
    const countElement = document.getElementById("savingsGoalsCount");

    if (!list || !totalElement || !countElement) return;

    list.innerHTML = "";

    const total = getTotalSavingsBalance();

    initSavingsSimulator();

   // ==============================
// СИМУЛЯТОР НАКОПЛЕНИЙ
// ==============================

function initSavingsSimulator() {
    const amountInput = document.getElementById("simulatorMonthlyAmount");
    const resultElement = document.getElementById("simulatorResult");
    const depositsElement = document.getElementById("simulatorDeposits");
    const initialElement = document.getElementById("simulatorInitial");
    const periodLabel = document.getElementById("simulatorPeriodLabel");
    const description = document.getElementById("simulatorDescription");
    const periodButtons = document.querySelectorAll("[data-simulator-years]");

    if (
        !amountInput ||
        !resultElement ||
        !depositsElement ||
        !initialElement ||
        !periodLabel ||
        !description
    ) return;

    const formatMoney = value =>
        `${Math.round(value).toLocaleString("ru-RU")} ₽`;

    function update() {
        const monthlyAmount = Math.max(0, Number(amountInput.value) || 0);

        const activeButton = document.querySelector(
            "[data-simulator-years].active"
        );

        const years = Number(activeButton?.dataset.simulatorYears || 3);
        const initialAmount = getTotalSavingsBalance();
        const futureDeposits = monthlyAmount * years * 12;

        resultElement.textContent =
            formatMoney(initialAmount + futureDeposits);

        depositsElement.textContent = formatMoney(futureDeposits);
        initialElement.textContent = formatMoney(initialAmount);

        periodLabel.textContent =
            `${years} ${years === 1 ? "ГОД" : years < 5 ? "ГОДА" : "ЛЕТ"}`;

        description.textContent =
            `При пополнении ${formatMoney(monthlyAmount)} ежемесячно, без доходности`;
    }

    if (!amountInput.dataset.simulatorInitialized) {
        amountInput.addEventListener("input", update);
        amountInput.dataset.simulatorInitialized = "true";

        periodButtons.forEach(button => {
            button.addEventListener("click", () => {
                periodButtons.forEach(item => {
                    item.classList.remove("active");
                });

                button.classList.add("active");
                update();
            });
        });
    }

    update();
}

    totalElement.textContent =
        `${total.toLocaleString("ru-RU")} ₽`;

    countElement.textContent =
        `${savingsGoals.length} активных накоплений`;

    if (!savingsGoals.length) {
        const empty = document.createElement("p");
        empty.className = "category-empty";
        empty.textContent = "Пока нет накоплений. Создай свою первую цель!";
        list.appendChild(empty);
        return;
    }

    savingsGoals.forEach(goal => {
        const current = Number(goal.current_amount) || 0;
        const target = Number(goal.target_amount) || 0;

        const progress = target > 0
            ? Math.min((current / target) * 100, 100)
            : 0;

        const card = document.createElement("div");
        card.className = "savings-card";

        card.innerHTML = `
            <div class="savings-card-header">
                <strong class="savings-name"></strong>
                <span class="savings-progress-text">
                    ${Math.round(progress)}%
                </span>
            </div>

            <p class="savings-description"></p>

            <div class="savings-progress-track">
                <div class="savings-progress-fill"
                     style="width: ${progress}%"></div>
            </div>

            <div class="savings-card-amounts">
                <strong>${current.toLocaleString("ru-RU")} ₽</strong>
                <span>из ${target.toLocaleString("ru-RU")} ₽</span>
            </div>

            <div class="savings-actions">
                <button type="button" data-savings-action="deposit">
                    Пополнить
                </button>
                <button type="button" data-savings-action="withdraw">
                    Снять
                </button>
                <button type="button" data-savings-action="history">
                    История
                </button>
                <button type="button" data-savings-action="edit">
                    ✎
                </button>
                <button type="button" data-savings-action="delete">
                    ×
                </button>
            </div>
        `;

        card.querySelector(".savings-name").textContent = goal.name;
        card.querySelector(".savings-description").textContent =
            goal.description || "Без описания";

        card.querySelectorAll("[data-savings-action]").forEach(button => {
            button.dataset.savingsId = goal.id;
        });

        list.appendChild(card);
    });
}

// ==============================
// СОЗДАНИЕ И РЕДАКТИРОВАНИЕ НАКОПЛЕНИЙ
// ==============================

const savingsModal = document.getElementById("savingsModal");
const savingsName = document.getElementById("savingsName");
const savingsDescription = document.getElementById("savingsDescription");
const savingsTarget = document.getElementById("savingsTarget");
const savingsDeadline = document.getElementById("savingsDeadline");

let editingSavingsId = null;

document.getElementById("addSavings")?.addEventListener("click", () => {
    editingSavingsId = null;

    document.getElementById("savingsModalTitle").textContent =
        "Новое накопление";

    savingsName.value = "";
    savingsDescription.value = "";
    savingsTarget.value = "";
    savingsDeadline.value = "";

    savingsModal.hidden = false;
});

document.getElementById("closeSavingsModal")?.addEventListener("click", () => {
    savingsModal.hidden = true;
});

document.getElementById("saveSavings")?.addEventListener("click", () => {
    const name = savingsName.value.trim();
    const description = savingsDescription.value.trim();
    const target = Number(savingsTarget.value);
    const deadline = savingsDeadline.value;

    if (!name) {
        alert("Введи название накопления");
        return;
    }

    if (!Number.isFinite(target) || target <= 0) {
        alert("Укажи корректную целевую сумму");
        return;
    }

    if (editingSavingsId) {
        const goal = savingsGoals.find(
            item => String(item.id) === String(editingSavingsId)
        );

        if (!goal) return;

        goal.name = name;
        goal.description = description;
        goal.target_amount = target;
        goal.deadline = deadline;
    } else {
        savingsGoals.push({
            id: `savings-${Date.now()}`,
            name,
            description,
            target_amount: target,
            current_amount: 0,
            deadline,
            created_at: new Date().toISOString()
        });
    }

    saveSavingsData();
    savingsModal.hidden = true;

    renderSavings();
    updateFinance();
});

// ==============================
// РЕДАКТИРОВАНИЕ И УДАЛЕНИЕ НАКОПЛЕНИЙ
// ==============================

document.getElementById("financeSavingsList")?.addEventListener("click", event => {
    const button = event.target.closest("[data-savings-action]");
    if (!button) return;

    const goal = savingsGoals.find(
        item => String(item.id) === String(button.dataset.savingsId)
    );

    if (!goal) return;

    const action = button.dataset.savingsAction;

    // РЕДАКТИРОВАНИЕ
    if (action === "edit") {
        editingSavingsId = goal.id;

        document.getElementById("savingsModalTitle").textContent =
            "Редактировать накопление";

        savingsName.value = goal.name || "";
        savingsDescription.value = goal.description || "";
        savingsTarget.value = goal.target_amount || "";
        savingsDeadline.value = goal.deadline || "";

        savingsModal.hidden = false;
    }

    // УДАЛЕНИЕ
    if (action === "delete") {
        const current = Number(goal.current_amount) || 0;

        if (current > 0) {
            alert("Сначала сними все деньги с накопления");
            return;
        }

        if (!confirm(`Удалить накопление «${goal.name}»?`)) {
            return;
        }

        savingsGoals = savingsGoals.filter(
            item => String(item.id) !== String(goal.id)
        );

        savingsHistory = savingsHistory.filter(
            item => String(item.savings_id) !== String(goal.id)
        );

        saveSavingsData();
        renderSavings();
        updateFinance();
    }
});

// ==============================
// ПОПОЛНЕНИЕ И СНЯТИЕ НАКОПЛЕНИЙ
// ==============================

const savingsOperationModal = document.getElementById("savingsOperationModal");
const savingsOperationAmount = document.getElementById("savingsOperationAmount");
const savingsOperationAccount = document.getElementById("savingsOperationAccount");

let activeSavingsGoalId = null;
let currentSavingsOperationType = null;

// Открытие окна пополнения или снятия
function openSavingsOperation(goal, type) {
    activeSavingsGoalId = goal.id;
    currentSavingsOperationType = type;

    document.getElementById("savingsOperationTitle").textContent =
        type === "deposit" ? "Пополнение" : "Снятие";

    savingsOperationAmount.value = "";
    savingsOperationAccount.innerHTML = "";

    accounts.forEach(account => {
        const option = document.createElement("option");
        option.value = account.id;
        option.textContent =
            `${account.name} — ${getAccountBalance(account.id).toLocaleString("ru-RU")} ₽`;

        savingsOperationAccount.appendChild(option);
    });

    savingsOperationModal.hidden = false;
}

// Закрытие окна
document.getElementById("closeSavingsOperationModal")?.addEventListener("click", () => {
    savingsOperationModal.hidden = true;
});

// Обработка кнопок накоплений
document.getElementById("financeSavingsList")?.addEventListener("click", event => {
    const button = event.target.closest("[data-savings-action]");
    if (!button) return;

    const action = button.dataset.savingsAction;

    if (action !== "deposit" && action !== "withdraw") return;

    const goal = savingsGoals.find(
        item => String(item.id) === String(button.dataset.savingsId)
    );

    if (!goal) return;

    openSavingsOperation(
        goal,
        action === "deposit" ? "deposit" : "withdraw"
    );
});

// Сохранение операции
document.getElementById("saveSavingsOperation")?.addEventListener("click", () => {
    const amount = Number(savingsOperationAmount.value);
    const accountId = savingsOperationAccount.value;

    const goal = savingsGoals.find(
        item => String(item.id) === String(activeSavingsGoalId)
    );

    if (!goal) return;

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Укажи корректную сумму");
        return;
    }

    const accountBalance = getAccountBalance(accountId);
    const savingsBalance = Number(goal.current_amount) || 0;

    if (currentSavingsOperationType === "deposit") {
        if (accountBalance < amount) {
            alert("На выбранном счёте недостаточно денег");
            return;
        }

        goal.current_amount = savingsBalance + amount;
    } else {
        if (savingsBalance < amount) {
            alert("В накоплении недостаточно денег");
            return;
        }

        goal.current_amount = savingsBalance - amount;
    }

    savingsHistory.push({
        id: `savings-operation-${Date.now()}`,
        savings_id: goal.id,
        type: currentSavingsOperationType,
        amount,
        account_id: accountId,
        date: new Date().toISOString()
    });

    saveSavingsData();

    savingsOperationModal.hidden = true;

    renderSavings();
    updateFinance();
});

// ==============================
// ИСТОРИЯ НАКОПЛЕНИЙ
// ==============================

const savingsHistoryModal = document.getElementById("savingsHistoryModal");
const savingsHistoryList = document.getElementById("savingsHistoryList");

function renderSavingsHistory(goal) {
    if (!savingsHistoryList) return;

    savingsHistoryList.innerHTML = "";

    const history = savingsHistory
        .filter(item => String(item.savings_id) === String(goal.id))
        .slice()
        .sort((a, b) => new Date(b.date) - new Date(a.date));

    if (!history.length) {
        savingsHistoryList.textContent = "Истории пока нет";
        return;
    }

    history.forEach(operation => {
        const row = document.createElement("div");
        row.className = "savings-history-row";

        const info = document.createElement("div");

        const title = document.createElement("strong");
        title.textContent = operation.type === "deposit"
            ? "Пополнение"
            : "Снятие";

        const account = accounts.find(
            item => String(item.id) === String(operation.account_id)
        );

        const details = document.createElement("small");
        const date = new Date(operation.date);

        const dateText = !Number.isNaN(date.getTime())
            ? date.toLocaleString("ru-RU")
            : "Дата неизвестна";

        details.textContent =
            `${dateText} · ${account?.name || "Счёт не найден"}`;

        info.append(title, details);

        const amount = document.createElement("strong");
        const value = Number(operation.amount) || 0;

        amount.textContent =
            `${operation.type === "deposit" ? "+" : "−"}${value.toLocaleString("ru-RU")} ₽`;

        amount.className = operation.type === "deposit"
            ? "operation-income"
            : "operation-expense";

        row.append(info, amount);
        savingsHistoryList.appendChild(row);
    });
}

// Открытие истории
document.getElementById("financeSavingsList")?.addEventListener("click", event => {
    const button = event.target.closest('[data-savings-action="history"]');
    if (!button) return;

    const goal = savingsGoals.find(
        item => String(item.id) === String(button.dataset.savingsId)
    );

    if (!goal) return;

    renderSavingsHistory(goal);
    savingsHistoryModal.hidden = false;
});

// Закрытие истории
document.getElementById("closeSavingsHistoryModal")?.addEventListener("click", () => {
    savingsHistoryModal.hidden = true;
});



// ==============================
// ОПЕРАЦИИ
// ==============================

const transactionAmount = document.getElementById("transactionAmount");
const transactionCategory = document.getElementById("transactionCategory");
const transactionModal = document.getElementById("transactionModal");

let currentTransactionType = "income";


// ==============================
// ПОЛНАЯ ИСТОРИЯ ОПЕРАЦИЙ
// ==============================

let currentOperationFilter = "all";

function renderOperations() {
    const list = document.getElementById("financeOperationsList");
    if (!list) return;

    list.innerHTML = "";

    const filtered = transactions
        .filter(item => {
            return currentOperationFilter === "all" ||
                item.type === currentOperationFilter;
        })
        .slice()
        .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
    if (!filtered.length) {
        const empty = document.createElement("p");
        empty.className = "category-empty";
        empty.textContent = "Операций пока нет";
        list.appendChild(empty);
        return;
    }

    filtered.forEach(item => {
        const row = document.createElement("div");
        row.className = "operation-row";

        const info = document.createElement("div");
        info.className = "operation-info";

        const category = categories.find(
            cat => cat.id === item.category_id
        );

        const name = document.createElement("strong");
        name.textContent = category
            ? `${category.emoji} ${category.name}`
            : item.category || "Операция";

        const account = accounts.find(
            acc => String(acc.id) === String(item.account_id)
        );

        const details = document.createElement("small");
        const date = item.date ? new Date(item.date) : null;

        const dateText = date && !Number.isNaN(date.getTime())
            ? date.toLocaleString("ru-RU", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            })
            : "Дата неизвестна";

        details.textContent =
            `${dateText} · ${account?.name || "Счёт не указан"}`;

        info.append(name, details);

        const right = document.createElement("div");
        right.className = "operation-right";

        const amount = document.createElement("strong");
        const number = Number(item.amount) || 0;

        amount.textContent =
            `${item.type === "income" ? "+" : "−"}${number.toLocaleString("ru-RU")} ₽`;

        amount.className = item.type === "income"
            ? "operation-income"
            : "operation-expense";

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "×";
        deleteButton.className = "operation-delete";
        deleteButton.dataset.operationId = item.id;
        deleteButton.title = "Удалить операцию";

        right.append(amount, deleteButton);
        row.append(info, right);
        list.appendChild(row);
    });
}

// Фильтры операций
document.querySelectorAll("[data-operation-filter]").forEach(button => {
    button.addEventListener("click", () => {
        currentOperationFilter = button.dataset.operationFilter;

        document.querySelectorAll("[data-operation-filter]").forEach(item => {
            item.classList.toggle("active", item === button);
        });

        renderOperations();
    });
});

// Удаление операции
document.getElementById("financeOperationsList")?.addEventListener("click", event => {
    const button = event.target.closest("[data-operation-id]");
    if (!button) return;

    const confirmed = confirm("Удалить эту операцию?");
    if (!confirmed) return;

    transactions = transactions.filter(
        item => String(item.id) !== button.dataset.operationId
    );

    saveStorage("controlTransactions", transactions);

    renderOperations();
    updateFinance();
});


function updateCategories() {
    if (!transactionCategory) return;

    const filtered = categories.filter(
        category => category.type === currentTransactionType
    );

    transactionCategory.innerHTML =
        '<option value="">Выбери категорию</option>';

    filtered.forEach(category => {
        const option = document.createElement("option");
        option.value = category.id;
        option.textContent = `${category.emoji} ${category.name}`;
        transactionCategory.appendChild(option);
    });
}

function getTransactionsByPeriod() {
    const period = document.getElementById("financePeriod")?.value || "month";

    const now = new Date();
    const start = new Date(now);

    if (period === "day") {
        start.setHours(0, 0, 0, 0);
    } else if (period === "week") {
        start.setHours(0, 0, 0, 0);
        const day = start.getDay() || 7;
        start.setDate(start.getDate() - day + 1);
    } else if (period === "month") {
        start.setDate(1);
        start.setHours(0, 0, 0, 0);
    } else if (period === "year") {
        start.setMonth(0, 1);
        start.setHours(0, 0, 0, 0);
    } else {
        return transactions;
    }

    return transactions.filter(item => {
        if (!item.date) return false;

        const date = new Date(item.date);

        return !Number.isNaN(date.getTime()) &&
            date >= start &&
            date <= now;
    });
}

function updateFinance() {
        renderAccounts();
        renderOperations();
        renderFinanceAccounts();
    const filtered = getTransactionsByPeriod();

    let income = 0;
    let expense = 0;
    let totalIncome = 0;
    let totalExpense = 0;

    filtered.forEach(item => {
        const amount = Number(item.amount) || 0;

        if (item.type === "income") income += amount;
        if (item.type === "expense") expense += amount;
    });

    transactions.forEach(item => {
        const amount = Number(item.amount) || 0;

        if (item.type === "income") totalIncome += amount;
        if (item.type === "expense") totalExpense += amount;
    });

    const balance = getOverallBalance();
const cashBalance = getCashBalance();
const bankBalance = getBankBalance();

    const values = {
    balance,
    cashBalance,
    bankBalance,
    income,
    expense,
    financeBalance: balance,
    financeIncome: income,
    financeExpense: expense
};

    Object.entries(values).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (!element) return;

        const formatted = Math.abs(value).toLocaleString("ru-RU");

        if (id.toLowerCase().includes("income")) {
            element.textContent = `+${formatted} ₽`;
        } else if (id.toLowerCase().includes("expense")) {
            element.textContent = `−${formatted} ₽`;
        } else {
            element.textContent =
                `${value < 0 ? "−" : ""}${formatted} ₽`;
        }
    });

    const list = document.getElementById("transactions");
    if (!list) return;

    list.innerHTML = "";

    if (!filtered.length) {
        list.textContent = "За выбранный период операций нет";
        return;
    }

    filtered.slice().reverse().forEach(item => {
        const row = document.createElement("div");
        row.style.display = "flex";
        row.style.justifyContent = "space-between";
        row.style.alignItems = "center";
        row.style.padding = "12px 0";
        row.style.borderBottom = "1px solid #303238";

        const category = categories.find(
            cat => cat.id === item.category_id
        );

        const name = document.createElement("span");
        name.textContent = category
            ? `${category.emoji} ${category.name}`
            : item.category || "Операция";

        const amount = document.createElement("strong");
        const number = Number(item.amount) || 0;

        amount.textContent =
            `${item.type === "income" ? "+" : "−"}${number.toLocaleString("ru-RU")} ₽`;

        amount.style.color =
            item.type === "income" ? "#a5c9ad" : "#d49b9b";

        row.append(name, amount);
        list.appendChild(row);
    });
}

function openTransaction(type) {
    if (!transactionModal) return;

    currentTransactionType = type;
    updateCategories();

    const title = document.getElementById("modalTitle");

    if (title) {
        title.textContent = type === "income"
            ? "Новый доход"
            : "Новый расход";
    }

    if (transactionAmount) transactionAmount.value = "";

    transactionModal.hidden = false;
}

document.getElementById("addIncome")?.addEventListener("click", () => {
    openTransaction("income");
});

document.getElementById("addExpense")?.addEventListener("click", () => {
    openTransaction("expense");
});

document.getElementById("closeModal")?.addEventListener("click", () => {
    transactionModal.hidden = true;
});

document.getElementById("saveTransaction")?.addEventListener("click", () => {
    const amount = Number(transactionAmount?.value);
    const categoryId = transactionCategory?.value;
    const category = categories.find(item => item.id === categoryId);

    if (!Number.isFinite(amount) || amount <= 0 || !category) {
        alert("Укажи корректную сумму и категорию");
        return;
    }

    if (!selectedAccountId) {
        alert("Выбери счёт для операции");
        return;
    }

    transactions.push({
        id: `transaction-${Date.now()}`,
        type: currentTransactionType,
        amount,
        category_id: category.id,
        category: category.name,
        account_id: selectedAccountId,
        date: new Date().toISOString()
    });

    saveStorage("controlTransactions", transactions);

    updateFinance();
    transactionModal.hidden = true;
});

// ==============================
// ПЕРИОДЫ
// ==============================

const financePeriod = document.getElementById("financePeriod");
const periodButtons = document.querySelectorAll(".period-option");

periodButtons.forEach(button => {
    button.addEventListener("click", () => {
        financePeriod.value = button.dataset.period;

        periodButtons.forEach(item => {
            item.classList.toggle("active", item === button);
        });

        updateFinance();
    });
});

financePeriod?.addEventListener("change", () => {
    periodButtons.forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.period === financePeriod.value
        );
    });

    updateFinance();
});

// ==============================
// ЗАПУСК
// ==============================

processRecurringPayments();

renderCategories();
updateCategories();
updateFinance();

console.log("CONTROL успешно загружен");