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

    pageContent.textContent =
        "Раздел «" + pageNames[page] + "» пока находится в разработке.";

    if (tg?.HapticFeedback) {
        tg.HapticFeedback.impactOccurred("light");
    }

    window.scrollTo(0, 0);
}

const modules = document.querySelectorAll(".module");

modules.forEach((module) => {
    module.addEventListener("click", () => {
        const page = module.dataset.page;
        openPage(page);
    });
});

backButton.addEventListener("click", () => {
    contentPage.hidden = true;
    homePage.hidden = false;

    window.scrollTo(0, 0);
});

console.log("CONTROL успешно загружен");
