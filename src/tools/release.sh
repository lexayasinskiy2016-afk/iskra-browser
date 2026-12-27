#!/bin/bash
# Собирает выпуск: tools/release.sh ВЛАДЕЛЕЦ/РЕПОЗИТОРИЙ ПАПКА_РЕПОЗИТОРИЯ "Что нового"
# Без аргументов собирает архив без адреса обновлений в dist/.
set -e; cd "$(dirname "$0")/.."; V=$(grep -oP '(?<=<Version>)[^<]+' Iskra.csproj)
if [ -n "$1" ]; then echo "https://raw.githubusercontent.com/$1/main/update.json" > data/update.txt; else : > data/update.txt; fi
rm -rf out obj bin dist; dotnet build -c Release -o out | grep -E "error|warning|Elapsed" | sort -u
mkdir -p dist/Iskra; cp -r out/Iskra.exe out/Iskra.exe.config out/Microsoft.Web.WebView2.{Core,WinForms}.dll out/ui out/data ПРОЧТИ.txt out/runtimes/win-x64/native/WebView2Loader.dll dist/Iskra/
(cd dist && zip -qr "Iskra-$V-windows.zip" Iskra && unzip -tq "Iskra-$V-windows.zip")
[ -z "$2" ] && exit 0
mkdir -p "$2/download" "$2/src"; cp "dist/Iskra-$V-windows.zip" "$2/download/"; cp -r site/. "$2/"
[ "$(realpath .)" = "$(realpath "$2/src")" ] || { rm -rf "$2/src"; mkdir "$2/src"; tar c --exclude=./out --exclude=./obj --exclude=./bin --exclude=./dist --exclude=./site/img . | tar x -C "$2/src"; } # из самого репозитория исходники копировать не нужно
H=$(sha256sum "dist/Iskra-$V-windows.zip" | cut -d' ' -f1)
V="$V" H="$H" U="https://raw.githubusercontent.com/$1/main/download/Iskra-$V-windows.zip" N="$3" python3 -c 'import json,os;e=os.environ;print(json.dumps({"version":e["V"],"url":e["U"],"sha256":e["H"],"notes":e["N"]},ensure_ascii=False,indent=1))' > "$2/update.json"
