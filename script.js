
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
