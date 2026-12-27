using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace Iskra
{
    static class Program
    {
        public static readonly string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Iskra2");
        public static readonly string App = AppDomain.CurrentDomain.BaseDirectory;
        public static CoreWebView2Environment Env;
        public static bool JustUpdated, Restart;

        [STAThread]
        static void Main(string[] args)
        {
            Directory.CreateDirectory(Dir);
            Updater.Dir = Dir; Updater.App = App; Updater.Now = System.Reflection.Assembly.GetExecutingAssembly().GetName().Version; Updater.Log = Log;
            Updater.Now = new Version(Updater.Now.Major, Updater.Now.Minor, Updater.Now.Build);
            if (args.Length == 3 && args[0] == "--apply" && int.TryParse(args[1], out int pid)) { Updater.Run(pid, args[2]); return; }
            JustUpdated = args.Contains("--updated");
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.ThreadException += (s, e) => Log(e.Exception);
            AppDomain.CurrentDomain.UnhandledException += (s, e) => Log(e.ExceptionObject as Exception);
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            string url = args.FirstOrDefault(a => a.StartsWith("http://", StringComparison.OrdinalIgnoreCase) || a.StartsWith("https://", StringComparison.OrdinalIgnoreCase));
            // Второй запуск не открывает новую копию, а передаёт адрес уже открытой «Искре».
            using (var one = new Mutex(true, "Iskra2.One." + Environment.UserName, out bool first))
            {
                if (!first) { Links.Pass(url ?? ""); return; }
                try { CoreWebView2Environment.GetAvailableBrowserVersionString(); }
                catch (WebView2RuntimeNotFoundException)
                {
                    MessageBox.Show("Для «Искры» нужен компонент Microsoft Edge WebView2. Он бесплатный, скачайте его на сайте Microsoft.\nPlease install the free Microsoft Edge WebView2 Runtime:\n\nhttps://developer.microsoft.com/microsoft-edge/webview2/", "Искра");
                    return;
                }
                Links.Forget();
                if (!JustUpdated && !args.Contains("--noupdate") && url == null && Updater.Begin()) return; // обновление скачано в прошлый раз
                Updater.Clean();
                try { Links.Refresh(); } catch (Exception e) { Log(e); }
                Application.Run(new MainForm(false, url));
                if (Restart) Updater.Begin();
            }
        }
        public static void Log(Exception e)
        {
            try { File.AppendAllText(Path.Combine(Dir, "errors.txt"), DateTime.Now + "\r\n" + e + "\r\n\r\n", Encoding.UTF8); } catch { }
        }
    }
}
