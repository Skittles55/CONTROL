
const tg = window.Telegram.WebApp;


tg.ready();
tg.expand();


const modules = document.querySelectorAll(".module");


modules.forEach((module) => {
    module.addEventListener("click", () => {
        const page = module.dataset.page;

        console.log("Выбран раздел:", page);

        tg.HapticFeedback.impactOccurred("light");

        tg.showAlert("Раздел " + page + " скоро будет доступен!");
    });
});


const settingsButton = document.getElementById("settingsButton");

settingsButton.addEventListener("click", () => {
    tg.showAlert("Настройки CONTROL скоро появятся!");
});

console.log("CONTROL успешно загружен");
