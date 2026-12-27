using System;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using Microsoft.Win32;

namespace Iskra
{
    /// Запись «Искры» в список браузеров Windows. Всё лежит в разделе текущего пользователя, права администратора не нужны.
    /// Сам браузер по умолчанию выбирает человек в параметрах Windows: программам это делать запрещено.
    static class Links
    {
        const string Id = "IskraURL", Client = @"Software\Clients\StartMenuInternet\Iskra";
        static string Exe => System.Reflection.Assembly.GetExecutingAssembly().Location;
        static string Command => "\"" + Exe + "\" \"%1\"";
        static string Read(string key, string name) { using (var k = Registry.CurrentUser.OpenSubKey(key)) return k?.GetValue(name) as string; }
        static void Put(string key, string name, string value) { using (var k = Registry.CurrentUser.CreateSubKey(key)) k.SetValue(name, value); }

        public static bool Mine => Read(@"Software\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice", "ProgId") == Id;

        public static void Register()
        {
            string c = @"Software\Classes\" + Id, cap = Client + @"\Capabilities", icon = Exe + ",0";
            Put(c, "", "Искра"); Put(c, "URL Protocol", ""); Put(c + @"\DefaultIcon", "", icon); Put(c + @"\shell\open\command", "", Command);
            Put(Client, "", "Искра"); Put(Client + @"\DefaultIcon", "", icon); Put(Client + @"\shell\open\command", "", "\"" + Exe + "\"");
            Put(cap, "ApplicationName", "Искра"); Put(cap, "ApplicationDescription", "Браузер «Искра»"); Put(cap, "ApplicationIcon", icon); Put(cap + @"\Startmenu", "StartMenuInternet", "Iskra");
            Put(cap + @"\URLAssociations", "http", Id); Put(cap + @"\URLAssociations", "https", Id);
            Put(@"Software\RegisteredApplications", "Iskra", cap);
            SHChangeNotify(0x08000000, 0, IntPtr.Zero, IntPtr.Zero);
        }
        /// Папку с программой могли перенести: тогда ссылки должны вести в новую.
        public static void Refresh()
        {
            string old = Read(@"Software\Classes\" + Id + @"\shell\open\command", "");
            if (old != null && old != Command) Register();
        }
        public static void Settings()
        {
            string build = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion")?.GetValue("CurrentBuildNumber") as string;
            bool eleven = int.TryParse(build, out int n) && n >= 22000;
            Process.Start(new ProcessStartInfo(eleven ? "ms-settings:defaultapps?registeredAppUser=Iskra" : "ms-settings:defaultapps") { UseShellExecute = true });
        }

        // ───────── адреса от второго запуска: несколько ссылок подряд не должны потеряться
        static string Inbox => Path.Combine(Program.Dir, "open.txt");
        public static void Pass(string url)
        {
            AllowSetForegroundWindow(-1); // иначе Windows не даст открытому окну выйти вперёд
            for (int i = 0; i < 20; i++) try { File.AppendAllText(Inbox, url + "\n"); return; } catch (IOException) { System.Threading.Thread.Sleep(50); }
        }
        public static string[] Take()
        {
            if (!File.Exists(Inbox)) return null;
            string mine = Inbox + ".now";
            try { File.Delete(mine); File.Move(Inbox, mine); var l = File.ReadAllLines(mine); File.Delete(mine); return l; } catch (IOException) { return null; }
        }
        public static void Forget() { try { File.Delete(Inbox); } catch (IOException) { } }

        [DllImport("shell32.dll")] static extern void SHChangeNotify(int e, uint f, IntPtr a, IntPtr b);
        [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int pid);
    }
}
