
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
            const openingBalance = Number(account.opening_balance) || 0;

const cashAccount = accounts.find(
    item => String(item.id) === "cash-default"
);

if (cashAccount) {
    cashAccount.opening_balance =
        (Number(cashAccount.opening_balance) || 0) + openingBalance;
}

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
        savings: "financeSavingsContent",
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
            savings: "Накопления",
            recurring: "Регулярные платежи",
            analytics: "Аналитика"
        };

        document.getElementById("financeOtherTitle").textContent = names[section];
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

const hasTransactions = transactions.some(
    item => String(item.account_id) === String(account.id)
);

const hasSavingsOperations = savingsHistory.some(
    item => String(item.account_id) === String(account.id)
);

if (hasTransactions || hasSavingsOperations) {
    const confirmed = confirm(
        `На счёте «${account.name}» есть операции.\n\nПри удалении они будут перенесены в «Наличные». Общий баланс сохранится. Продолжить?`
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

renderCategories();
updateCategories();
updateFinance();

console.log("CONTROL успешно загружен");
