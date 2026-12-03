
const tg = window.Telegram?.WebApp;

if (tg) {
    tg.ready();
    tg.expand();
}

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

function openPage(page) {
    if (!pageNames[page]) return;

    homePage.hidden = true;
    contentPage.hidden = false;

    pageTitle.textContent = pageNames[page];

    const financePage = document.getElementById("financePage");

    if (page === "finance") {
        financePage.hidden = false;
        pageContent.querySelectorAll(".placeholder").forEach(el => el.remove());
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

backButton.addEventListener("click", () => {
    contentPage.hidden = true;
    homePage.hidden = false;

    window.scrollTo(0, 0);
});

settingsButton.addEventListener("click", () => {
    openPage("settings");
});

console.log("CONTROL успешно загружен");

const transactionModal = document.getElementById("transactionModal");
const modalTitle = document.getElementById("modalTitle");
const transactionAmount = document.getElementById("transactionAmount");
const transactionCategory = document.getElementById("transactionCategory");

let transactionType = "income";

document.getElementById("addIncome").addEventListener("click", () => {
    transactionType = "income";
    modalTitle.textContent = "Новый доход";
    transactionModal.hidden = false;
});

document.getElementById("addExpense").addEventListener("click", () => {
    transactionType = "expense";
    modalTitle.textContent = "Новый расход";
    transactionModal.hidden = false;
});

document.getElementById("closeModal").addEventListener("click", () => {
    transactionModal.hidden = true;
});

let transactions = JSON.parse(
    localStorage.getItem("controlTransactions") || "[]"
);

function updateFinance() {
    let income = 0;
    let expense = 0;

    transactions.forEach((item) => {
        if (item.type === "income") {
            income += item.amount;
        } else {
            expense += item.amount;
        }
    });

    document.getElementById("financeBalance").textContent =
        (income - expense).toLocaleString("ru-RU") + " ₽";

    document.getElementById("financeIncome").textContent =
        "+" + income.toLocaleString("ru-RU") + " ₽";

    document.getElementById("financeExpense").textContent =
        "−" + expense.toLocaleString("ru-RU") + " ₽";
        document.getElementById("balance").textContent =
            (income - expense).toLocaleString("ru-RU") + " ₽";

        document.getElementById("income").textContent =
            "+" + income.toLocaleString("ru-RU") + " ₽";

        document.getElementById("expense").textContent =
             "−" + expense.toLocaleString("ru-RU") + " ₽";
   

    const list = document.getElementById("transactions");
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
            item.amount.toLocaleString("ru-RU") + " ₽";

        amount.style.color =
            item.type === "income" ? "#a5c9ad" : "#d49b9b";

        row.append(name, amount);
        list.appendChild(row);
    });
}

updateFinance();

document.getElementById("saveTransaction").addEventListener("click", () => {
    const amount = Number(transactionAmount.value);
    const category = transactionCategory.value;

    if (!Number.isFinite(amount) || amount <= 0 || !category) {
        alert("Укажи корректную сумму и категорию");
        return;
    }

    transactions.push({
    type: transactionType,
    amount: amount,
    category: category
});

localStorage.setItem(
    "controlTransactions",
    JSON.stringify(transactions)
);

updateFinance();

    transactionAmount.value = "";
    transactionCategory.value = "";
    transactionModal.hidden = true;
});