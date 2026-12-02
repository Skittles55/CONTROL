const tg = window.Telegram.WebApp;

tg.ready();

tg.expand();

console.log("CONTROL Mini App запущен");
console.log("Версия Telegram Web App:", tg.version);