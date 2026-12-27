#!/bin/bash
# Проверка обновления без Windows: скачивание, контрольная сумма, замена файлов, откат. Нужны mono, dotnet, python3.
cd "$(dirname "$0")/.."; T=$(mktemp -d); R=$(dirname "$(find ~/.nuget -path '*v4.8/mscorlib.dll' | head -1)"); C=$(ls -d /usr/lib/dotnet/sdk/*/Roslyn/bincore/csc.dll | tail -1)
cat > $T/t.cs <<'X'
using System;using System.IO;using System.Net;using Iskra;
class T{static void Is(bool b,string m){if(!b){Console.WriteLine("✗ "+m);Environment.Exit(1);}Console.WriteLine("✓ "+m);}
static void Main(string[] a){string t=a[0],u=a[1];Updater.Dir=t+"/data";Updater.App=t+"/app";Updater.Now=new Version(2,3,0);Directory.CreateDirectory(t+"/app/data");Directory.CreateDirectory(t+"/data");
Func<string,Version> F=s=>{File.WriteAllText(t+"/app/data/update.txt",s);return Updater.Fetch();};
Is(F("")==null,"пустой адрес: проверка выключена");Is(F("http://example.com/x.json")==null,"незащищённый адрес не используется");Is(F(u+"/same.json")==null,"та же версия не скачивается");
bool bad=false;try{F(u+"/bad.json");}catch(InvalidDataException){bad=true;}Is(bad&&Updater.Ready()==null,"испорченный файл отклонён");
Is(F(u+"/update.json")==new Version(2,4,0)&&Updater.Ready()==new Version(2,4,0),"новая версия скачана");
File.WriteAllText(t+"/app/Iskra.exe","old");Directory.CreateDirectory(t+"/app/ui");File.WriteAllText(t+"/app/ui/app.js","old");string from=t+"/data/update/2.4.0/Iskra/";
Is(Updater.Apply(from,t+"/app")&&File.ReadAllText(t+"/app/Iskra.exe")=="new"&&File.ReadAllText(t+"/app/ui/app.js")=="newjs"&&File.Exists(t+"/app/ui/extra.js")&&!File.Exists(t+"/app/Iskra.exe.old"),"файлы заменены");
File.WriteAllText(t+"/app/Iskra.exe","cur");File.Delete(t+"/app/ui/extra.js");File.WriteAllText(t+"/app/ui/app.js","cur");Directory.CreateDirectory(t+"/app/zz.old/x");
Is(!Updater.Apply(from,t+"/app")&&File.ReadAllText(t+"/app/Iskra.exe")=="cur"&&File.ReadAllText(t+"/app/ui/app.js")=="cur"&&!File.Exists(t+"/app/ui/extra.js"),"при ошибке возвращены прежние файлы");
Updater.Now=new Version(2,4,0);Is(Updater.Ready()==null,"после обновления повторной установки нет");Updater.Clean();Is(!Directory.Exists(t+"/data/update"),"временные файлы убраны");}}
X
dotnet $C -nologo -nostdlib -langversion:10 -r:$R/mscorlib.dll -r:$R/System.dll -r:$R/System.Core.dll -r:$R/System.IO.Compression.dll -r:$R/System.IO.Compression.FileSystem.dll -out:$T/t.exe $T/t.cs Updater.cs Json.cs || exit 1
mkdir -p $T/w/Iskra/ui; echo -n new > $T/w/Iskra/Iskra.exe; echo -n newjs > $T/w/Iskra/ui/app.js; echo -n e > $T/w/Iskra/ui/extra.js; echo -n z > $T/w/Iskra/zz; (cd $T/w && zip -qr a.zip Iskra)
P=8${RANDOM:0:3}; U=http://127.0.0.1:$P; H=$(sha256sum $T/w/a.zip | cut -d' ' -f1)
echo "{\"version\":\"2.4.0\",\"url\":\"$U/a.zip\",\"sha256\":\"$H\"}" > $T/w/update.json; sed 's/2.4.0/2.3.0/' $T/w/update.json > $T/w/same.json; sed "s/$H/${H//[0-9]/0}/" $T/w/update.json > $T/w/bad.json
python3 -I -m http.server $P --bind 127.0.0.1 --directory $T/w >/dev/null 2>&1 & W=$!; sleep 1
LC_ALL=C.UTF-8 no_proxy=127.0.0.1 NO_PROXY=127.0.0.1 timeout 40 mono $T/t.exe $T $U; X=$?; kill $W; rm -rf "$T"; exit $X
