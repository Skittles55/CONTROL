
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
    if (!tg || !tg.initData) {
        console.error("CONTROL необходимо открыть через Telegram");
        return false;
    }

    try {
        const response = await fetch(`${API_URL}/auth/telegram`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                init_data: tg.initData
            })
        });

        if (!response.ok) {
            throw new Error("Ошибка авторизации: " + response.status);
        }

        const data = await response.json();

        if (!data.access_token) {
            throw new Error("Сервер не вернул токен авторизации");
        }

        authToken = data.access_token;

        return true;

    } catch (error) {
        console.error("Ошибка авторизации CONTROL:", error);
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
            padding: 12px;
            border-radius: 10px;
            background: #25282e;
            color: white;
            text-align: center;
            font-size: 14px;
        `;

        document.body.prepend(status);
    }

    status.textContent = success
        ? "CONTROL подключён к серверу"
        : "Не удалось подключиться к серверу";

    status.style.border = success
        ? "1px solid #6b9b78"
        : "1px solid #b66b6b";
}

// ==============================
// ЭЛЕМЕНТЫ ИНТЕРФЕЙСА
// ==============================

const homePage = document.getElementById("homePage");
const contentPage = document.getElementById("contentPage");
const pageTitle = document.getElementById("pageTitle");
const pageContent = document.getElementById("pageContent");
const backButton = document.getElementById("backButton");
const settingsButton = document.getElementById("settingsButton");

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

// ==============================
// НАВИГАЦИЯ
// ==============================

function openPage(page) {
    if (!pageNames[page]) return;

    homePage.hidden = true;
    contentPage.hidden = false;

    pageTitle.textContent = pageNames[page];

    const financePage = document.getElementById("financePage");

    if (page === "finance") {
        financePage.hidden = false;

        pageContent
            .querySelectorAll(".placeholder")
            .forEach(el => el.remove());

    } else {
        financePage.hidden = true;

        let placeholder = document.getElementById("pagePlaceholder");

        if (!placeholder) {
            placeholder = document.createElement("p");
            placeholder.id = "pagePlaceholder";
            placeholder.className = "placeholder";
            pageContent.appendChild(placeholder);
        }

        placeholder.textContent =
            "Раздел «" + pageNames[page] + "» пока находится в разработке.";
    }

    window.scrollTo(0, 0);
}

document.querySelectorAll(".module").forEach((module) => {
    module.addEventListener("click", () => {
        openPage(module.dataset.page);
    });
});

if (backButton) {
    backButton.addEventListener("click", () => {
        contentPage.hidden = true;
        homePage.hidden = false;

        window.scrollTo(0, 0);
    });
}

if (settingsButton) {
    settingsButton.addEventListener("click", () => {
        openPage("settings");
    });
}

// ==============================
// ФИНАНСЫ — ТЕКУЩАЯ ЛОКАЛЬНАЯ ВЕРСИЯ
// ==============================

let transactions = [];

try {
    const savedTransactions = JSON.parse(
        localStorage.getItem("controlTransactions") || "[]"
    );

    transactions = Array.isArray(savedTransactions)
        ? savedTransactions
        : [];
} catch (error) {
    console.error("Ошибка загрузки операций:", error);
}

const transactionAmount = document.getElementById("transactionAmount");
const transactionCategory = document.getElementById("transactionCategory");
const transactionType = document.getElementById("transactionType");
const transactionModal = document.getElementById("transactionModal");
const saveTransaction = document.getElementById("saveTransaction");


let financeAccounts = [];
let financeCategories = [];

async function loadFinanceData() {
    try {
        const headers = {
            Authorization: `Bearer ${authToken}`
        };

        const [accountsResponse, categoriesResponse] = await Promise.all([
            fetch(`${API_URL}/finance/accounts`, { headers }),
            fetch(`${API_URL}/finance/categories`, { headers })
        ]);

        if (!accountsResponse.ok || !categoriesResponse.ok) {
            throw new Error("Не удалось загрузить финансовые данные");
        }

        financeAccounts = await accountsResponse.json();
        financeCategories = await categoriesResponse.json();

        transactionCategory.innerHTML =
            '<option value="">Выбери категорию</option>';

        financeCategories.forEach((category) => {
            const option = document.createElement("option");
            option.value = category.id;
            option.textContent = category.name;
            option.dataset.type = category.category_type;
            transactionCategory.appendChild(option);
        });

        console.log("Финансовые данные загружены");
    } catch (error) {
        console.error("Ошибка загрузки финансовых данных:", error);
    }
}


function updateFinance() {
    let income = 0;
    let expense = 0;

    transactions.forEach((item) => {
        const amount = Number(item.amount) || 0;

        if (item.type === "income") {
            income += amount;
        } else {
            expense += amount;
        }
    });

    const balanceValue = (income - expense).toLocaleString("ru-RU");

    const elements = {
        financeBalance: balanceValue + " ₽",
        financeIncome: "+" + income.toLocaleString("ru-RU") + " ₽",
        financeExpense: "−" + expense.toLocaleString("ru-RU") + " ₽",
        balance: balanceValue + " ₽",
        income: "+" + income.toLocaleString("ru-RU") + " ₽",
        expense: "−" + expense.toLocaleString("ru-RU") + " ₽"
    };

    Object.entries(elements).forEach(([id, value]) => {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    });

    const list = document.getElementById("transactions");

    if (!list) return;

    list.innerHTML = "";

    if (transactions.length === 0) {
        list.textContent = "Операций пока нет";
        return;
    }

    transactions.slice().reverse().forEach((item) => {
        const row = document.createElement("div");

        row.style.display = "flex";
        row.style.justifyContent = "space-between";
        row.style.padding = "12px 0";
        row.style.borderBottom = "1px solid #303238";

        const name = document.createElement("span");
        name.textContent = item.category;

        const amount = document.createElement("strong");

        amount.textContent =
            (item.type === "income" ? "+" : "−") +
            Number(item.amount).toLocaleString("ru-RU") + " ₽";

        amount.style.color =
            item.type === "income" ? "#a5c9ad" : "#d49b9b";

        row.append(name, amount);
        list.appendChild(row);
    });
}

updateFinance();

if (saveTransaction) {
    
saveTransaction.addEventListener("click", async () => {
    const amount = Number(transactionAmount?.value);
    const categoryId = Number(transactionCategory?.value);
    const category = financeCategories.find(
        item => item.id === categoryId
    );

    const account = financeAccounts.find(item => item.is_active);

    if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !category ||
        !account ||
        !authToken
    ) {
        alert("Проверь сумму, категорию и наличие счёта");
        return;
    }

    try {
        const response = await fetch(`${API_URL}/finance/transactions`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${authToken}`
            },
            body: JSON.stringify({
                account_id: account.id,
                category_id: category.id,
                transaction_type: category.category_type,
                amount: amount,
                occurred_at: new Date().toISOString(),
                comment: null
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(JSON.stringify(error));
        }

        const savedTransaction = await response.json();

        transactions.push({
            type: savedTransaction.transaction_type,
            amount: Number(savedTransaction.amount),
            category: category.name
        });

        localStorage.setItem(
            "controlTransactions",
            JSON.stringify(transactions)
        );

        updateFinance();

        transactionAmount.value = "";
        transactionCategory.value = "";
        transactionModal.hidden = true;

        alert("Операция сохранена");

    } catch (error) {
        console.error("Ошибка сохранения операции:", error);
        alert("Не удалось сохранить операцию. Проверь подключение.");
    }
});






// ==============================
// ЗАПУСК
// ==============================

console.log("CONTROL успешно загружен");

authorize().then((success) => {
    showAuthStatus(success);

    const status = document.getElementById("controlAuthStatus");

    if (success) {
        status.textContent = "CONTROL подключён к серверу. Токен получен.";

        loadFinanceData();
        
        fetch(`${API_URL}/finance/accounts`, {
    headers: {
        Authorization: `Bearer ${authToken}`
    }
})
.then(async (response) => {
    if (!response.ok) {
        status.textContent = `Ошибка проверки счетов: HTTP ${response.status}`;
        return;
    }

    const accounts = await response.json();

    if (!Array.isArray(accounts)) {
        status.textContent = "Ошибка: сервер вернул неверный формат";
        return;
    }

    status.textContent = accounts.length > 0
        ? `PostgreSQL: найдено счетов — ${accounts.length}`
        : "PostgreSQL доступен, счетов пока нет";
})
.catch((error) => {
    console.error("Ошибка проверки счетов:", error);
    status.textContent = "Ошибка запроса счетов";
});

    } else {
        status.textContent = "Ошибка подключения. Токен не получен.";
    }

    console.log(
        success
            ? "CONTROL: авторизация успешна"
            : "CONTROL: авторизация не пройдена"
    );
});