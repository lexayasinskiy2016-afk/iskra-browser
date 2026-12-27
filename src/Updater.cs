using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;

namespace Iskra
{
    /// Обновление: новая версия скачивается заранее, а файлы заменяются при перезапуске.
    /// Адрес описания версии лежит в data/update.txt; пустой файл выключает проверку.
    static class Updater
    {
        public static string Dir, App; public static Version Now; public static Action<Exception> Log = e => { };
        static string Box => Path.Combine(Dir, "update");
        static string Mark => Path.Combine(Box, "ready.txt");
        public static string Source { get { string f = Path.Combine(App, "data", "update.txt"); return File.Exists(f) ? File.ReadAllText(f).Trim() : ""; } }
        static bool Allowed(string u) => Uri.TryCreate(u, UriKind.Absolute, out var x) && (x.Scheme == "https" || x.Scheme == "http" && x.IsLoopback);
        static string Folder(Version v) => Path.Combine(Box, v.ToString(), "Iskra");
        static string S(Dictionary<string, object> d, string k) => d.TryGetValue(k, out var v) ? v as string ?? "" : "";

        /// Скачанная и проверенная версия новее текущей или null.
        public static Version Ready()
        {
            try { return File.Exists(Mark) && Version.TryParse(File.ReadAllText(Mark).Trim(), out var v) && v > Now && File.Exists(Path.Combine(Folder(v), "Iskra.exe")) ? v : null; }
            catch (IOException) { return null; }
        }
        /// Ищет новую версию и готовит её. Возвращает null, если нового ничего нет.
        public static Version Fetch()
        {
            string src = Source;
            if (!Allowed(src)) return null;
            using (var w = new WebClient { Encoding = Encoding.UTF8, CachePolicy = new System.Net.Cache.RequestCachePolicy(System.Net.Cache.RequestCacheLevel.NoCacheNoStore) })
            {
                var d = Json.Read(w.DownloadString(src));
                string url = S(d, "url"), sum = S(d, "sha256");
                if (!Version.TryParse(S(d, "version"), out var v) || v <= Now) return null;
                if (Ready() == v) return v;
                if (!Allowed(url) || sum.Length != 64) throw new InvalidDataException("Неверное описание обновления");
                Directory.CreateDirectory(Box);
                string zip = Path.Combine(Box, "new.zip"), to = Path.Combine(Box, v.ToString());
                w.DownloadFile(url, zip);
                using (var sha = SHA256.Create()) using (var f = File.OpenRead(zip))
                    if (!string.Equals(BitConverter.ToString(sha.ComputeHash(f)).Replace("-", ""), sum, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException("Обновление скачалось с ошибкой: контрольная сумма не совпала");
                if (Directory.Exists(to)) Directory.Delete(to, true);
                ZipFile.ExtractToDirectory(zip, to);
                File.Delete(zip);
                if (!File.Exists(Path.Combine(Folder(v), "Iskra.exe"))) throw new InvalidDataException("В обновлении нет программы");
                File.WriteAllText(Mark, v.ToString());
                return v;
            }
        }
        /// Запускает новую копию, которая дождётся закрытия этой и заменит файлы.
        public static bool Begin()
        {
            var v = Ready();
            if (v == null) return false;
            string exe = Path.Combine(Folder(v), "Iskra.exe");
            Process.Start(new ProcessStartInfo(exe, "--apply " + Process.GetCurrentProcess().Id + " \"" + App.TrimEnd('\\', '/') + "\"") { UseShellExecute = false, WorkingDirectory = Path.GetDirectoryName(exe) });
            return true;
        }
        /// Заменяет файлы программы. Если что-то не вышло, возвращает прежние.
        public static bool Apply(string from, string to)
        {
            var moved = new List<string>(); var made = new List<string>();
            try
            {
                foreach (string f in Directory.GetFiles(from, "*", SearchOption.AllDirectories))
                {
                    string t = Path.Combine(to, f.Substring(from.TrimEnd('\\', '/').Length + 1));
                    Directory.CreateDirectory(Path.GetDirectoryName(t));
                    if (File.Exists(t)) { File.Delete(t + ".old"); File.Move(t, t + ".old"); moved.Add(t); } else made.Add(t);
                    File.Copy(f, t);
                }
                foreach (string t in moved) try { File.Delete(t + ".old"); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { }
                return true;
            }
            catch (Exception e) // что бы ни случилось, программа должна остаться рабочей
            {
                Log(e);
                foreach (string t in made) try { File.Delete(t); } catch (Exception x) { Log(x); }
                foreach (string t in moved) try { File.Delete(t); File.Move(t + ".old", t); } catch (Exception x) { Log(x); }
                return false;
            }
        }
        /// Режим «--apply»: работает из папки с новой версией.
        public static void Run(int pid, string to)
        {
            try { using (var p = Process.GetProcessById(pid)) if (!p.WaitForExit(30000)) { Log(new TimeoutException("«Искра» не закрылась, обновление отложено")); return; } }
            catch (ArgumentException) { } // уже закрылась
            bool done = Apply(App, to);
            try { File.Delete(Mark); } catch (IOException e) { Log(e); }
            // Без повторной попытки: если замена не удалась, прежняя версия просто откроется.
            Process.Start(new ProcessStartInfo(Path.Combine(to, "Iskra.exe"), done ? "--updated" : "--noupdate") { UseShellExecute = false, WorkingDirectory = to });
        }
        public static void Clean() { try { if (Ready() == null && Directory.Exists(Box)) Directory.Delete(Box, true); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { } }
    }
}
