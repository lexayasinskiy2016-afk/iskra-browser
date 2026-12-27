# Искра / Іскра / Iskra

Браузер для Windows 10 и 11: боковая панель с мессенджерами, доска для рисования, инструменты для уроков, «Фокус», блокировка рекламы и пять языков.

![Искра](img/start.png)

## Скачать

Архив лежит в папке [download](download). Распакуйте его целиком и откройте `Iskra.exe`. Windows может предупредить о неизвестной программе: у «Искры» нет платной подписи.

Новые версии «Искра» находит сама и ставит после перезапуска. Это можно выключить в настройках.

Проект любительский, сделан с помощью Claude и ещё тестируется. Для банка и других важных аккаунтов пользуйтесь основным браузером.

## Для разработки

Исходники в папке [src](src): окно на C# (WebView2), интерфейс на HTML и JavaScript.

```
cd src
node test/ui.js && node test/more.js && node test/pen.js && bash test/update.sh
bash tools/release.sh ВЛАДЕЛЕЦ/РЕПОЗИТОРИЙ .. "Что нового"
```

Перед выпуском увеличьте `Version` в `Iskra.csproj`. Сразу после отправки `update.json` в ветку `main` новую версию получат все, у кого стоит «Искра».

## Чужие части

- [Readability](https://github.com/mozilla/readability), Apache 2.0
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator), MIT
- Microsoft WebView2 SDK, лицензия Microsoft
- Списки блокировки (`src/data/hosts.txt`, `src/data/hide.txt`) собраны из [наборов Ghostery](https://github.com/ghostery/adblocker) (EasyList, EasyPrivacy, uBlock Origin и другие) и [RU AdList](https://github.com/easylist/ruadlist). На них действуют лицензии авторов списков.
