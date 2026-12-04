
const tg = window.Telegram?.WebApp;

if (tg) {
    tg.ready();
    tg.expand();
}

const API_URL = "https://control-backend-1g03.onrender.com";

let authToken = null;

// ==============================
// АВТОРИЗАЦИЯ
// ==============================

async function authorize() {
    if (!tg?.initData) {
        console.warn("CONTROL открыт вне Telegram");
        return false;
    }

    try {
        const response = await fetch(`${API_URL}/auth/telegram`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ init_data: tg.initData })
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (!data.access_token) {
            throw new Error("Токен не получен");
        }

        authToken = data.access_token;
        return true;

    } catch (error) {
        console.error("Ошибка авторизации:", error);
        return false;
    }
}

function showAuthStatus(success) {
    let status = document.getElementById("controlAuthStatus");

    if (!status) {
        status = document.createElement("div");
        status.id = "controlAuthStatus";

        status.style.cssText = `
            position: fixed;
            top: 10px;
            left: 10px;
            right: 10px;
            z-index: 99999;
            padding: 10px;
            border-radius: 10px;
            background: #25282e;
            color: white;
            text-align: center;
            font-size: 13px;
        `;

        document.body.prepend(status);
    }

    status.textContent = success
        ? "CONTROL подключён к серверу"
        : "Нет подключения к серверу";

    status.style.border = success
        ? "1px solid #6b9b78"
        : "1px solid #b66b6b";
            setTimeout(() => {
        status.remove();
    }, 5000);
}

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

    if (!homePage || !contentPage || !pageTitle || !pageContent) {
        console.error("Не найдены основные элементы навигации");
        return;
    }

    homePage.hidden = true;
    contentPage.hidden = false;
    pageTitle.textContent = pageNames[page];

    const financePage = document.getElementById("financePage");
    const oldPlaceholder = document.getElementById("pagePlaceholder");

    if (oldPlaceholder) {
        oldPlaceholder.remove();
    }

    if (financePage) {
        financePage.hidden = page !== "finance";

        if (page === "finance") {
            showFinanceMenu();
        }
    }

    if (page !== "finance") {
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
    const categories = document.getElementById("financeCategories");
    const other = document.getElementById("financeOtherSection");

    navigation.hidden = true;
    overview.hidden = section !== "overview";
    categories.hidden = section !== "categories";
    other.hidden = section === "overview" || section === "categories";

    if (section === "overview") {
        pageTitle.textContent = "Финансы / Обзор";
    } else if (section === "categories") {
        pageTitle.textContent = "Финансы / Категории";
    } else {
        const names = {
            operations: "Операции",
            accounts: "Счета",
            recurring: "Регулярные платежи",
            analytics: "Аналитика"
        };

        document.getElementById("financeOtherTitle").textContent =
            names[section] || "Раздел";

        pageTitle.textContent = "Финансы / " + (names[section] || "Раздел");
    }

    window.scrollTo(0, 0);
}

document.querySelectorAll(".finance-nav-card").forEach(button => {
    button.addEventListener("click", () => {
        openFinanceSection(button.dataset.financePage);
    });
});

document.getElementById("financeBack").addEventListener("click", showFinanceMenu);
document.getElementById("financeOtherBack").addEventListener("click", showFinanceMenu);



document.querySelectorAll(".module").forEach(module => {
    module.addEventListener("click", () => {
        openPage(module.dataset.page);
    });
});

document.getElementById("backButton")?.addEventListener("click", () => {
    if (contentPage && homePage) {
        contentPage.hidden = true;
        homePage.hidden = false;
        window.scrollTo(0, 0);
    }
});

document.getElementById("settingsButton")?.addEventListener("click", () => {
    openPage("settings");
});

// ==============================
// ФИНАНСЫ
// ==============================

let transactions = [];

try {
    const saved = JSON.parse(
        localStorage.getItem("controlTransactions") || "[]"
    );

    transactions = Array.isArray(saved) ? saved : [];
} catch (error) {
    console.error("Ошибка загрузки операций:", error);
}

const transactionAmount = document.getElementById("transactionAmount");
const transactionCategory = document.getElementById("transactionCategory");
const transactionModal = document.getElementById("transactionModal");

const transactionAccount = document.getElementById("transactionAccount");

let accounts = [];


async function loadAccounts() {
    const accountOptions = document.getElementById("accountOptions");

    if (!authToken || !transactionAccount || !accountOptions) return;

    try {
        accountOptions.innerHTML = "<p>Загружаем счета...</p>";

        const headers = {
            "Authorization": `Bearer ${authToken}`,
            "Content-Type": "application/json"
        };

        // Загружаем существующие счета
        let response = await fetch(`${API_URL}/finance/accounts`, {
            headers
        });

        if (!response.ok) {
            throw new Error(`Ошибка загрузки счетов: HTTP ${response.status}`);
        }

        const data = await response.json();
        accounts = Array.isArray(data) ? data : data.accounts || [];

        // Проверяем, существует ли наличный счёт
        const cashExists = accounts.some(account =>
            account.account_type === "cash" ||
            account.name === "Наличные"
        );

        // Создаём наличные только один раз
        if (!cashExists) {
            const createResponse = await fetch(`${API_URL}/finance/accounts`, {
                method: "POST",
                headers,
                body: JSON.stringify({
                    name: "Наличные",
                    account_type: "cash",
                    initial_balance: 0,
                    currency: "RUB"
                })
            });

            if (!createResponse.ok) {
                throw new Error(
                    `Не удалось создать наличный счёт: HTTP ${createResponse.status}`
                );
            }

            // Обновляем список счетов
            response = await fetch(`${API_URL}/finance/accounts`, {
                headers
            });

            if (!response.ok) {
                throw new Error(`Ошибка повторной загрузки: HTTP ${response.status}`);
            }

            const updatedData = await response.json();
            accounts = Array.isArray(updatedData)
                ? updatedData
                : updatedData.accounts || [];
        }

        // Рисуем карточки счетов
        accountOptions.innerHTML = "";

        accounts.forEach(account => {
            const isCash =
                account.account_type === "cash" ||
                account.name === "Наличные";

            const button = document.createElement("button");
            button.type = "button";
            button.className = "account-option";
            button.dataset.accountId = account.id;

            button.innerHTML = `
                <span class="account-icon">
                    ${isCash ? "◈" : "▣"}
                </span>
                <span class="account-check"></span>
                <strong>${isCash ? "Наличные" : account.name}</strong>
                <small>${isCash ? "Наличный счёт" : "Банковский счёт"} · ${account.currency || "RUB"}</small>
            `;

            button.addEventListener("click", () => {
                selectAccount(account.id);
            });

            accountOptions.appendChild(button);
        });

        // По умолчанию выбираем основную карту
        const defaultAccount =
            accounts.find(account => account.account_type === "card") ||
            accounts.find(account => account.name === "Основной счёт") ||
            accounts[0];

        if (defaultAccount) {
            selectAccount(defaultAccount.id);
        }

        console.log("Счета загружены:", accounts);

    } catch (error) {
        console.error("Ошибка загрузки счетов:", error);
        accountOptions.textContent = "Не удалось загрузить счета";
    }
}


let selectedAccountId = null;

function selectAccount(accountId) {
    selectedAccountId = accountId;
    transactionAccount.value = String(accountId);

    document.querySelectorAll(".account-option").forEach(button => {
        const selected = button.dataset.accountId === String(accountId);

        button.classList.toggle("selected", selected);

        const check = button.querySelector(".account-check");

        if (check) {
            check.textContent = selected ? "✓" : "";
        }
    });
}



let currentTransactionType = "income";

const incomeCategories = [
    "Зарплата",
    "Подработка",
    "Подарок"
];

const expenseCategories = [
    "Продукты",
    "Транспорт",
    "Развлечения",
    "Покупки",
    "Другое"
];

function updateCategories() {
    if (!transactionCategory) return;

    const categories = currentTransactionType === "income"
        ? incomeCategories
        : expenseCategories;

    transactionCategory.innerHTML =
        '<option value="">Выбери категорию</option>';

    categories.forEach(category => {
        const option = document.createElement("option");
        option.value = category;
        option.textContent = category;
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
    let income = 0;
    let expense = 0;

    const filteredTransactions = getTransactionsByPeriod();

    filteredTransactions.forEach(item => {
        const amount = Number(item.amount) || 0;

        if (item.type === "income") {
            income += amount;
        } else if (item.type === "expense") {
            expense += amount;
        }
    });

    let totalIncome = 0;
let totalExpense = 0;

transactions.forEach(item => {
    const amount = Number(item.amount) || 0;

    if (item.type === "income") {
        totalIncome += amount;
    } else if (item.type === "expense") {
        totalExpense += amount;
    }
});

const balance = totalIncome - totalExpense;

    const values = {
        balance: balance,
        income: income,
        expense: expense,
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

    if (filteredTransactions.length === 0) {
    list.textContent = "За выбранный период операций нет";
    return;
}

filteredTransactions.slice().reverse().forEach(item => {
        const row = document.createElement("div");

        row.style.display = "flex";
        row.style.justifyContent = "space-between";
        row.style.padding = "12px 0";
        row.style.borderBottom = "1px solid #303238";

        const name = document.createElement("span");
        name.textContent = item.category;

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

    if (transactionAmount) {
        transactionAmount.value = "";
    }

    transactionModal.hidden = false;
}

document.getElementById("addIncome")?.addEventListener("click", () => {
    openTransaction("income");
});

document.getElementById("addExpense")?.addEventListener("click", () => {
    openTransaction("expense");
});

document.getElementById("closeModal")?.addEventListener("click", () => {
    if (transactionModal) {
        transactionModal.hidden = true;
    }
});


document.getElementById("saveTransaction")?.addEventListener("click", () => {
    const amount = Number(transactionAmount?.value);
    const category = transactionCategory?.value;
    const accountId = selectedAccountId;

    if (!Number.isFinite(amount) || amount <= 0 || !category) {
        alert("Укажи корректную сумму и категорию");
        return;
    }

    if (!accountId) {
        alert("Выбери счёт для операции");
        return;
    }

    transactions.push({
        type: currentTransactionType,
        amount: amount,
        category: category,
        account_id: accountId,
        date: new Date().toISOString()
    });

    localStorage.setItem(
        "controlTransactions",
        JSON.stringify(transactions)
    );

    updateFinance();

    if (transactionModal) {
        transactionModal.hidden = true;
    }
});


const financePeriod = document.getElementById("financePeriod");
const periodButtons = document.querySelectorAll(".period-option");

periodButtons.forEach(button => {
    button.addEventListener("click", () => {
        const period = button.dataset.period;

        financePeriod.value = period;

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

updateFinance();

// ==============================
// ЗАПУСК
// ==============================

console.log("CONTROL успешно загружен");


authorize().then(async success => {
    showAuthStatus(success);

    const accountOptions = document.getElementById("accountOptions");

    if (!success) {
        if (accountOptions) {
            accountOptions.textContent =
                "Открой CONTROL через Telegram для загрузки счетов";
        }
        return;
    }

    await loadAccounts();

    console.log("CONTROL: авторизация успешна");
});
