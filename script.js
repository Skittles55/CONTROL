
const tg = window.Telegram.WebApp;

tg.ready();
tg.expand();

// Находим основные элементы
const homePage = document.getElementById("homePage");
const contentPage = document.getElementById("contentPage");
const pageTitle = document.getElementById("pageTitle");
const pageContent = document.getElementById("pageContent");
const backButton = document.getElementById("backButton");

// Названия разделов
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

// Открытие раздела
function openPage(page) {
    homePage.hidden = true;
    contentPage.hidden = false;

    pageTitle.textContent = pageNames[page] || "Раздел";
    pageContent.textContent = "Раздел «" + pageTitle.textContent + "» пока находится в разработке.";

    if (tg.HapticFeedback) {
        tg.HapticFeedback.impactOccurred("light");
    }
}

// Нажатия на карточки
const modules = document.querySelectorAll(".module");

modules.forEach((module) => {
    module.addEventListener("click", () => {
        const page = module.dataset.page;
        openPage(page);
    });
});

// Возвращение на главную
backButton.addEventListener("click", () => {
    contentPage.hidden = true;
    homePage.hidden = false;
});

console.log("CONTROL успешно загружен");
