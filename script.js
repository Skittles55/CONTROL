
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

let transactions = loadStorage("controlTransactions", []);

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

if (!accounts.some(account => account.id === "bank-default")) {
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
// НАВИГАЦИЯ
// ==============================

const homePage = document.getElementById("homePage");
const contentPage = document.getElementById("contentPage");
const pageTitle = document.getElementById("pageTitle");
const pageContent = document.getElementById("pageContent");

const pageNames = {
    finance: "Финансы",
    calendar: "Календарь",
    tasks: "Задачи",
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
    const oldPlaceholder = document.getElementById("pagePlaceholder");

    oldPlaceholder?.remove();

    financePage.hidden = page !== "finance";

    if (page === "finance") {
        showFinanceMenu();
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

    pageTitle.textContent = "Финансы";
}



function openFinanceSection(section) {
    const navigation = document.querySelector(".finance-navigation");
    const overview = document.getElementById("financeOverview");
    const categoryPage = document.getElementById("financeCategories");
    const other = document.getElementById("financeOtherSection");

    const sections = {
        operations: "financeOperationsContent",
        accounts: "financeAccountsContent",
        recurring: "financeRecurringContent",
        analytics: "financeAnalyticsContent"
    };

    navigation.hidden = true;
    overview.hidden = true;
    categoryPage.hidden = true;
    other.hidden = true;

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

    } else if (sections[section]) {
        other.hidden = false;
        document.getElementById(sections[section]).hidden = false;

        const names = {
            operations: "Операции",
            accounts: "Счета",
            recurring: "Регулярные платежи",
            analytics: "Аналитика"
        };

        document.getElementById("financeOtherTitle").textContent = names[section];
        pageTitle.textContent = "Финансы / " + names[section];

        if (section === "operations") {
            renderOperations();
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

const transactionAccount = document.getElementById("transactionAccount");
const accountOptions = document.getElementById("accountOptions");

let selectedAccountId = accounts[0]?.id || null;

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
            <small>Локальный счёт · ${account.currency || "RUB"}</small>
        `;

        button.querySelector("strong").textContent = account.name;

        button.addEventListener("click", () => {
            selectAccount(account.id);
        });

        accountOptions.appendChild(button);
    });

    if (selectedAccountId) {
        selectAccount(selectedAccountId);
    }
}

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
        .sort((a, b) => new Date(b.date) - new Date(a.date));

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
        renderOperations();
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

    const balance = totalIncome - totalExpense;

    const values = {
        balance,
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

renderCategories();
updateCategories();
updateFinance();

console.log("CONTROL успешно загружен");
