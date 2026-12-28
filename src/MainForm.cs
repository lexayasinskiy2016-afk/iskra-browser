using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Iskra
{
    /// Окно. Интерфейс целиком написан на HTML (папка ui), здесь только страницы и системные функции.
    /// Команды интерфейса приходят в Command(), события уходят через Send().
    class MainForm : Form
    {
        const string UiHost = "iskra.example";
        static readonly Dictionary<string, CoreWebView2DownloadOperation> downloads = new Dictionary<string, CoreWebView2DownloadOperation>();
        static MainForm main;

        class Page { public string Id, Host = "", Motion, Kind; public WebView2 View; public Task Ready; public Rectangle Rect; public bool Shown; public int Blocked; public DateTime Seen = DateTime.Now, Left = DateTime.Now; public bool Draft = true; }

        readonly bool secret;
        readonly WebView2 ui = new WebView2(), popup = new WebView2();
        readonly Dictionary<string, Page> pages = new Dictionary<string, Page>();
        readonly Timer timer = new Timer { Interval = 400 };
        string first, focus, wantFocus;
        int seq;
        bool uiReady, started, popupShown, updates, looking, tell;
        DateTime nextLook = DateTime.Now.AddSeconds(15);
        static string gestures, draft;
        static readonly Dictionary<string, string> scripts = new Dictionary<string, string>();
        static string Data(string name) => File.ReadAllText(Path.Combine(Program.App, "data", name + ".js"), Encoding.UTF8);
        Dictionary<string, object> text = new Dictionary<string, object>();
        string T(string s) => text.TryGetValue(s, out var v) && v is string t && t != "" ? t : s;
        string full;
        FormWindowState oldState; Rectangle oldBounds;

        static string DataFile => Path.Combine(Program.Dir, "iskra.json");

        public MainForm(bool secret, string url)
        {
            this.secret = secret; first = url;
            if (!secret) main = this;
            Text = secret ? "Искра: инкогнито" : "Искра";
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            BackColor = Color.FromArgb(20, 18, 17);
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.CenterScreen;
            float k = DeviceDpi / 96f;
            var area = Screen.PrimaryScreen.WorkingArea;
            Size = new Size(Math.Min((int)(1320 * k), area.Width), Math.Min((int)(840 * k), area.Height));
            MinimumSize = new Size((int)(720 * k), (int)(460 * k));
            ui.DefaultBackgroundColor = popup.DefaultBackgroundColor = BackColor;
            popup.Visible = false;
            Controls.Add(popup); Controls.Add(ui);
            Load += async (s, e) => await Guard(Start);
            Resize += (s, e) => { Place(); Ease(); Send("window", new { maximized = WindowState == FormWindowState.Maximized }); };
            Deactivate += (s, e) => Send("blur", null);
            Activated += (s, e) => { if (!secret) Send("default", new { on = Links.Mine }); };
            timer.Tick += async (s, e) => await Guard(Tick);
        }

        static bool warned;
        async Task Guard(Func<Task> f)
        {
            try { await f(); }
            catch (Exception e)
            {
                Program.Log(e);
                // Пока интерфейс не запустился, молчать нельзя: иначе видно только пустое окно.
                if (!started && !warned) { warned = true; MessageBox.Show(this, "«Искра» не смогла запуститься. Пришлите снимок этого окна.\n\n" + e, "Искра"); }
            }
        }

        async Task Start()
        {
            if (Program.Env == null)
            {
                Filters.Load();
                Program.Env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Dir, "Browser"));
            }
            foreach (var v in new[] { ui, popup })
            {
                await v.EnsureCoreWebView2Async(Program.Env);
                var c = v.CoreWebView2;
                c.SetVirtualHostNameToFolderMapping(UiHost, Path.Combine(Program.App, "ui"), CoreWebView2HostResourceAccessKind.DenyCors);
                c.Settings.AreDefaultContextMenusEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsZoomControlEnabled = false;
                c.Settings.AreBrowserAcceleratorKeysEnabled = false; c.Settings.IsNonClientRegionSupportEnabled = true; c.Settings.IsSwipeNavigationEnabled = false;
                // Панель браузера никуда не уходит: ссылки из неё открываются обычной вкладкой.
                c.NavigationStarting += (s, e) => { if (!e.Uri.StartsWith("https://" + UiHost + "/")) e.Cancel = true; };
                c.NewWindowRequested += (s, e) => { e.Handled = true; if (IsWeb(e.Uri)) Send("open", new { url = e.Uri }); };
                c.WebMessageReceived += async (s, e) => { if (e.Source.StartsWith("https://" + UiHost + "/")) await Guard(() => Command(Json.Read(e.WebMessageAsJson))); };
                v.KeyDown += Keys_;
            }
            popup.CoreWebView2.Navigate("https://" + UiHost + "/popup.html");
            ui.CoreWebView2.Navigate("https://" + UiHost + "/index.html");
            Place();
            timer.Start();
        }

        // ───────── связь с интерфейсом
        void Send(string ev, object data)
        {
            if (!uiReady || ui.CoreWebView2 == null) return;
            ui.CoreWebView2.PostWebMessageAsJson(Json.Write(new { ev, data }));
        }
        static string S(Dictionary<string, object> m, string k) => m.TryGetValue(k, out var v) && v != null ? Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture) : "";
        static bool B(Dictionary<string, object> m, string k) => m.TryGetValue(k, out var v) && v is bool b && b;
        static bool IsWeb(string u) => u != null && (u.StartsWith("https://", StringComparison.OrdinalIgnoreCase) || u.StartsWith("http://", StringComparison.OrdinalIgnoreCase));
        static Rectangle Rect(object o)
        {
            var d = (Dictionary<string, object>)o;
            int N(string k) => (int)Math.Round(Convert.ToDouble(d[k]));
            return new Rectangle(N("x"), N("y"), Math.Max(1, N("w")), Math.Max(1, N("h")));
        }

        async Task Command(Dictionary<string, object> m)
        {
            string id = S(m, "id");
            pages.TryGetValue(id, out var p);
            var c = p?.View?.CoreWebView2;
            switch (S(m, "cmd"))
            {
                case "ready":
                    uiReady = true;
                    string saved = File.Exists(DataFile) ? File.ReadAllText(DataFile, Encoding.UTF8) : null, old = null;
                    if (saved == null) { string f = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), "Iskra", "iskra.json"); if (File.Exists(f)) old = File.ReadAllText(f, Encoding.UTF8); }
                    if (Program.JustUpdated && !secret) { Program.JustUpdated = false; BeginInvoke((Action)(() => Send("updated", new { version = Updater.Now.ToString() }))); }
                    Send("init", new { saved, old, secret, url = first, version = Application.ProductVersion, engine = Program.Env.BrowserVersionString, maximized = WindowState == FormWindowState.Maximized });
                    break;
                case "save":
                    if (secret) break;
                    File.WriteAllText(DataFile + ".tmp", S(m, "json"), new UTF8Encoding(false));
                    if (File.Exists(DataFile)) File.Replace(DataFile + ".tmp", DataFile, DataFile + ".bak"); else File.Move(DataFile + ".tmp", DataFile);
                    break;
                case "config":
                    started = true;
                    if (!secret)
                    {
                        Filters.On = B(m, "ads");
                        Filters.Allow = new HashSet<string>(((IEnumerable)m["allow"]).Cast<string>());
                        Filters.Dark = new HashSet<string>(((IEnumerable)m["dark"]).Cast<string>());
                    }
                    if (!secret)
                    {
                        Filters.Gestures = B(m, "gestures"); updates = B(m, "updates"); Filters.Motion = B(m, "motion"); Filters.Eco = B(m, "eco");
                        Filters.Focus = ((IEnumerable)m["focus"]).Cast<string>().ToArray();
                    }
                    text = (Dictionary<string, object>)m["text"];
                    foreach (var x in pages.Values.ToList()) if (x.Ready.IsCompleted) await Smooth(x);
                    Ease();
                    BackColor = ColorTranslator.FromHtml(S(m, "bg"));
                    var scheme = B(m, "night") ? CoreWebView2PreferredColorScheme.Dark : CoreWebView2PreferredColorScheme.Light;
                    foreach (var x in pages.Values) if (x.View.CoreWebView2 != null) x.View.CoreWebView2.Profile.PreferredColorScheme = scheme;
                    break;
                case "create": await Create(id, S(m, "url")); break;
                case "nav": if (p != null) { await p.Ready; Go(p, S(m, "url")); } break;
                case "back": c?.GoBack(); break;
                case "forward": c?.GoForward(); break;
                case "reload": c?.Reload(); break;
                case "stop": c?.Stop(); break;
                case "mute": if (c != null) c.IsMuted = B(m, "on"); break;
                case "close": if (p != null) { pages.Remove(id); Controls.Remove(p.View); p.View.Dispose(); } break;
                case "layout":
                    var show = ((IEnumerable)m["show"]).Cast<Dictionary<string, object>>().ToDictionary(x => S(x, "id"), Rect);
                    foreach (var x in pages.Values) { bool was = x.Shown; x.Shown = show.TryGetValue(x.Id, out var r); if (x.Shown) x.Rect = r; if (x.Shown || was) x.Seen = x.Left = DateTime.Now; } // время идёт с момента, когда со страницы ушли
                    Place();
                    if (wantFocus != null && pages.TryGetValue(wantFocus, out var w) && w.Shown) { wantFocus = null; await w.Ready; if (!w.View.IsDisposed) w.View.Focus(); }
                    break;
                case "focus": // страница может ещё не быть на экране: тогда фокус получит, когда появится
                    focus = id; wantFocus = null;
                    if (p == null) ui.Focus(); else if (p.Shown) { await p.Ready; p.View.Focus(); } else wantFocus = id;
                    break;
                case "popup":
                    if (m.TryGetValue("rect", out var pr) && pr != null)
                    {
                        popup.Bounds = Rect(pr);
                        popup.CoreWebView2.PostWebMessageAsJson(Json.Write(m["data"]));
                        if (!popupShown) { popupShown = true; popup.Visible = true; popup.BringToFront(); }
                        if (B(m, "focus")) popup.Focus();
                    }
                    else if (popupShown) { bool had = popup.ContainsFocus; popupShown = false; popup.Visible = false; if (had && focus != null && pages.TryGetValue(focus, out var back) && back.Shown) back.View.Focus(); }
                    break;
                case "relay": Send("popup", m["data"]); break;
                case "script": if (c != null) Send("result", new { id = S(m, "tag"), value = await c.ExecuteScriptAsync(S(m, "js")) }); break;
                case "gesture": // нужно для мини-плеера: сайт должен считать действие нажатием пользователя
                    if (c != null) { string res = await c.CallDevToolsProtocolMethodAsync("Runtime.evaluate", Json.Write(new { expression = S(m, "js"), userGesture = true, awaitPromise = true, returnByValue = true })); Send("result", new { id = S(m, "tag"), value = res }); }
                    break;
                case "reader":
                    if (c != null) Send("result", new { id = S(m, "tag"), value = await c.ExecuteScriptAsync("(()=>{try{const module={};" + File.ReadAllText(Path.Combine(Program.App, "data", "Readability.js"), Encoding.UTF8) + "\n;const r=new Readability(document.cloneNode(true)).parse();return r&&{title:r.title,by:r.byline,content:r.content,length:r.length}}catch(e){return null}})()") });
                    break;
                case "restyle": foreach (var x in pages.Values) if (x.View.CoreWebView2 != null && x.Host == S(m, "host")) await Style(x); break;
                case "shot": if (c != null) await Shot(c); break;
                case "find": if (p != null) { p.View.Focus(); SendKeys.Send("^f"); } break;
                case "print": c?.ShowPrintUI(); break;
                case "zoom": if (p != null) { double d = Convert.ToDouble(m["by"]); p.View.ZoomFactor = d == 0 ? 1 : Math.Max(.3, Math.Min(4, p.View.ZoomFactor + d)); Send("zoom", new { id, value = Math.Round(p.View.ZoomFactor * 100) }); } break;
                case "devtools": c?.OpenDevToolsWindow(); break;
                case "secret": new MainForm(true, S(m, "url") == "" ? null : S(m, "url")).Show(); break;
                case "external": // если «Искра» сама браузер по умолчанию, ссылка вернулась бы к ней же
                    if (IsWeb(S(m, "url"))) Process.Start(new ProcessStartInfo((Links.Mine ? "microsoft-edge:" : "") + S(m, "url")) { UseShellExecute = true });
                    break;
                case "mem": Send("result", new { id = S(m, "tag"), value = Memory() }); break;
                case "hints": Send("result", new { id = S(m, "tag"), value = secret ? "" : await Hints(S(m, "engine"), S(m, "lang"), S(m, "q")) }); break;
                case "isdefault": Send("default", new { on = Links.Mine }); break;
                case "makedefault": Links.Register(); Links.Settings(); break;
                case "notify": Notify(S(m, "title"), S(m, "text"), S(m, "url")); break;
                case "grab":
                    try { await Grab(id, c, B(m, "full")); } catch (Exception e) { Program.Log(e); Send("grabbed", new { id, data = "" }); }
                    break;
                case "download": Download(S(m, "key"), S(m, "op"), S(m, "path")); break;
                case "clear":
                    var any = pages.Values.FirstOrDefault(x => x.View.CoreWebView2 != null)?.View.CoreWebView2 ?? ui.CoreWebView2;
                    await any.Profile.ClearBrowsingDataAsync(S(m, "what") == "cache" ? CoreWebView2BrowsingDataKinds.DiskCache : S(m, "what") == "passwords" ? CoreWebView2BrowsingDataKinds.PasswordAutosave : CoreWebView2BrowsingDataKinds.AllSite);
                    Send("cleared", null);
                    break;
                case "savepng":
                    var png = Convert.FromBase64String(S(m, "data"));
                    if (B(m, "copy"))
                    {
                        try { using (var ms = new MemoryStream(png)) using (var img = Image.FromStream(ms)) Clipboard.SetImage(img); Send("toast", new { text = T("Скопировано") }); }
                        catch (ExternalException) { Send("toast", new { text = T("Не получилось скопировать") }); }
                        break;
                    }
                    string board = Picture(B(m, "shot") ? "Снимок" : "Доска"); File.WriteAllBytes(board, png);
                    Send("toast", new { text = T("Рисунок сохранён в «Изображения»"), path = board });
                    break;
                case "savefile":
                    string docs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Искра");
                    Directory.CreateDirectory(docs);
                    string name = string.Concat(S(m, "name").Select(x => Path.GetInvalidFileNameChars().Contains(x) ? ' ' : x)).Trim(' ', '.');
                    string doc = Path.Combine(docs, (name == "" ? "Конспект" : name) + " " + DateTime.Now.ToString("yyyy-MM-dd HH-mm-ss") + ".html");
                    File.WriteAllText(doc, S(m, "text"), new UTF8Encoding(true));
                    Send("toast", new { text = T("Конспект сохранён в «Документы»"), path = doc });
                    break;
                case "update": await Look(true); break;
                case "restart": Program.Restart = true; foreach (var f in Application.OpenForms.Cast<Form>().ToList()) f.Close(); break;
                case "sleepall":
                    int slept = 0;
                    foreach (var x in pages.Values.ToList()) if (await Sleep(x)) slept++;
                    if (!B(m, "quiet")) Send("slept", new { n = slept });
                    break;
                case "min": WindowState = FormWindowState.Minimized; break;
                case "max": WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized; break;
                case "exit": Close(); break;
            }
        }

        // ───────── страницы
        async Task Create(string id, string url)
        {
            if (pages.ContainsKey(id)) return;
            var p = Add(id);
            await p.Ready;
            if (url != "" && !p.View.IsDisposed) Go(p, url);
        }
        Page Add(string id)
        {
            var p = new Page { Id = id, View = new WebView2 { Visible = false, DefaultBackgroundColor = Color.White } };
            pages[id] = p;
            Controls.Add(p.View);
            p.Ready = Init(p);
            return p;
        }
        void Go(Page p, string url) { if (IsWeb(url) || url.StartsWith("file:///")) try { p.View.CoreWebView2.Navigate(url); } catch (ArgumentException) { Send("failed", new { id = p.Id, url, code = "InvalidUrl" }); } }

        async Task Init(Page p)
        {
            var o = Program.Env.CreateCoreWebView2ControllerOptions();
            o.IsInPrivateModeEnabled = secret;
            await p.View.EnsureCoreWebView2Async(Program.Env, o);
            var c = p.View.CoreWebView2;
            string id = p.Id;
            bool hidden = id.StartsWith("q"); // страница, за которой следят: без звука, окон, вопросов и загрузок
            if (hidden) { c.IsMuted = true; c.Settings.AreDefaultScriptDialogsEnabled = false; c.PermissionRequested += (s, e) => { e.State = CoreWebView2PermissionState.Deny; e.SavesInProfile = false; }; }
            c.Settings.IsPasswordAutosaveEnabled = !secret; c.Settings.IsGeneralAutofillEnabled = !secret;
            c.Settings.IsWebMessageEnabled = false; // сайты не могут слать команды браузеру
            c.Settings.AreHostObjectsAllowed = false;
            void State() => Send("nav", new { id, url = c.Source, title = c.DocumentTitle, back = c.CanGoBack, forward = c.CanGoForward });
            c.NavigationStarting += (s, e) =>
            {
                if (e.Uri.StartsWith("https://" + UiHost, StringComparison.OrdinalIgnoreCase)) { e.Cancel = true; return; }
                if (Filters.Closed(Filters.Host(e.Uri))) { e.Cancel = true; Send("failed", new { id, url = e.Uri, code = "Focus" }); return; }
                p.Host = Filters.Host(e.Uri); p.Blocked = 0;
                Send("loading", new { id, on = true, url = e.Uri });
            };
            c.SourceChanged += (s, e) => State();
            c.HistoryChanged += (s, e) => State();
            c.DocumentTitleChanged += (s, e) => State();
            if (!hidden) await Smooth(p);
            c.DOMContentLoaded += async (s, e) => await Guard(async () => { if (Filters.Gestures) await c.ExecuteScriptAsync(gestures ??= File.ReadAllText(Path.Combine(Program.App, "data", "gestures.js"), Encoding.UTF8)); await Style(p); });
            c.NavigationCompleted += async (s, e) =>
            {
                Send("loading", new { id, on = false, url = c.Source });
                if (!e.IsSuccess && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled && e.WebErrorStatus != CoreWebView2WebErrorStatus.ConnectionAborted && e.HttpStatusCode == 0)
                    Send("failed", new { id, url = c.Source, code = e.WebErrorStatus.ToString() });
                await Guard(() => Style(p));
            };
            c.FaviconChanged += async (s, e) => await Guard(async () =>
            {
                if (string.IsNullOrEmpty(c.FaviconUri)) return;
                using (var st = await c.GetFaviconAsync(CoreWebView2FaviconImageFormat.Png)) using (var ms = new MemoryStream())
                { st.CopyTo(ms); if (ms.Length > 0 && ms.Length < 40000) Send("icon", new { id, icon = "data:image/png;base64," + Convert.ToBase64String(ms.ToArray()) }); }
            });
            c.IsDocumentPlayingAudioChanged += (s, e) => Send("audio", new { id, on = c.IsDocumentPlayingAudio, muted = c.IsMuted });
            c.IsMutedChanged += (s, e) => Send("audio", new { id, on = c.IsDocumentPlayingAudio, muted = c.IsMuted });
            c.ProcessFailed += (s, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited || e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessUnresponsive) Send("failed", new { id, url = c.Source, code = "Crashed" }); };
            c.WindowCloseRequested += (s, e) => Send("closeme", new { id });
            c.ContainsFullScreenElementChanged += (s, e) => Full(c.ContainsFullScreenElement ? id : null);
            c.NewWindowRequested += async (s, e) =>
            {
                e.Handled = true;
                if (hidden) return;
                if (!IsWeb(e.Uri) && e.Uri != "about:blank" && e.Uri != "") return;
                var d = e.GetDeferral();
                try
                {
                    // Связь с исходной вкладкой сохраняется: без неё ломается вход через Google и другие сервисы.
                    string nid = "w" + (secret ? "s" : "") + ++seq + "-" + DateTime.Now.Ticks;
                    bool back = (ModifierKeys & Keys.Control) != 0;
                    var n = Add(nid);
                    await n.Ready;
                    e.NewWindow = n.View.CoreWebView2;
                    Send("newtab", new { id = nid, opener = id, url = e.Uri, background = back });
                }
                catch (Exception x) { Program.Log(x); }
                finally { d.Complete(); }
            };
            c.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            c.WebResourceRequested += (s, e) =>
            {
                if (e.ResourceContext == CoreWebView2WebResourceContext.Document && e.Request.Uri == c.Source || !Filters.ActiveOn(p.Host) || !Filters.Blocks(e.Request.Uri, p.Host)) return;
                e.Response = Program.Env.CreateWebResourceResponse(null, 403, "Blocked", "");
                p.Blocked++;
                Send("blocked", new { id, n = p.Blocked });
            };
            c.DownloadStarting += (s, e) => { if (hidden) { e.Handled = true; e.Cancel = true; } else Started(e); };
            c.ContextMenuRequested += (s, e) => Context(p, e);
            p.View.KeyDown += Keys_;
            p.View.GotFocus += (s, e) => { focus = id; Send("focused", new { id }); };
            p.View.ZoomFactorChanged += (s, e) => Send("zoom", new { id, value = Math.Round(p.View.ZoomFactor * 100) });
        }
        /// Плавные анимации сайтов: скрипт добавляется или убирается для следующих страниц вкладки.
        async Task Smooth(Page p)
        {
            var c = p.View.IsDisposed ? null : p.View.CoreWebView2;
            string want = Filters.Eco ? "eco" : Filters.Motion ? "motion" : null;
            if (c == null || p.Id.StartsWith("q") || p.Kind == want) return;
            p.Kind = want;
            if (p.Motion != null) { c.RemoveScriptToExecuteOnDocumentCreated(p.Motion); p.Motion = null; }
            if (want == null) return;
            if (!scripts.TryGetValue(want, out string js)) scripts[want] = js = Data(want);
            string got = await c.AddScriptToExecuteOnDocumentCreatedAsync(js);
            if (p.View.IsDisposed) return;
            if (p.Kind == want && p.Motion == null) p.Motion = got; else c.RemoveScriptToExecuteOnDocumentCreated(got); // пока скрипт добавлялся, настройку переключили
        }
        /// Стили добавляются через adoptedStyleSheets: их не запрещает политика безопасности сайта.
        async Task Style(Page p)
        {
            if (p.View.IsDisposed || p.View.CoreWebView2 == null) return;
            var css = Filters.Css(Filters.Host(p.View.CoreWebView2.Source));
            await p.View.CoreWebView2.ExecuteScriptAsync("(()=>{const r=" + Json.Write(css) + ";if(!r.length&&!window.__iskraS)return;if(!window.__iskraS){Object.defineProperty(window,'__iskraS',{value:new CSSStyleSheet()});document.adoptedStyleSheets=[...document.adoptedStyleSheets,window.__iskraS]}const s=window.__iskraS;while(s.cssRules.length)s.deleteRule(0);for(const x of r)try{s.insertRule(x,s.cssRules.length)}catch(e){}})()");
        }
        void Context(Page p, CoreWebView2ContextMenuRequestedEventArgs e)
        {
            var t = e.ContextMenuTarget; int at = 0;
            void Item(string label, Action a) { var i = Program.Env.CreateContextMenuItem(label, null, CoreWebView2ContextMenuItemKind.Command); i.CustomItemSelected += (s, x) => BeginInvoke(a); e.MenuItems.Insert(at++, i); }
            string link = t.HasLinkUri ? t.LinkUri : null, text = t.HasSelection ? t.SelectionText.Trim() : "", page = t.PageUri;
            if (IsWeb(link))
            {
                Item(T("Открыть в новой вкладке"), () => Send("open", new { url = link, background = true, opener = p.Id }));
                Item(T("Открыть рядом"), () => Send("open", new { url = link, split = true, opener = p.Id }));
                Item(T("Открыть в боковой панели"), () => Send("panel", new { url = link }));
            }
            if (text != "")
            {
                Item(T("Искать «{}»").Replace("{}", (text.Length > 24 ? text.Substring(0, 24) + "…" : text).Replace("&", "&&")), () => Send("search", new { text, opener = p.Id }));
                if (!secret) Item(T("Перевести"), () => Send("translate", new { text }));
                if (!secret) Item(T("Добавить в заметки"), () => Send("note", new { text, url = page }));
                if (!secret) Item(T("Добавить в конспект"), () => Send("digest", new { text, url = page }));
            }
            if (at > 0) e.MenuItems.Insert(at, Program.Env.CreateContextMenuItem("", null, CoreWebView2ContextMenuItemKind.Separator));
        }
        static string Picture(string name)
        {
            string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyPictures), "Искра");
            Directory.CreateDirectory(dir);
            return Path.Combine(dir, name + " " + DateTime.Now.ToString("yyyy-MM-dd HH-mm-ss") + ".png");
        }
        /// Подсказки поисковика. Запрос идёт без куки, поэтому он не связан с аккаунтом человека.
        static readonly System.Net.Http.HttpClient net = new System.Net.Http.HttpClient(new System.Net.Http.HttpClientHandler { UseCookies = false }) { Timeout = TimeSpan.FromSeconds(4), MaxResponseContentBufferSize = 200000 };
        static async Task<string> Hints(string engine, string lang, string q)
        {
            string e = Uri.EscapeDataString(q);
            string url = engine == "yandex" ? "https://suggest.yandex.ru/suggest-ff.cgi?part=" + e
                : engine == "duck" ? "https://duckduckgo.com/ac/?type=list&q=" + e
                : engine == "bing" ? "https://api.bing.com/osjson.aspx?query=" + e
                : "https://www.google.com/complete/search?client=firefox&ie=utf-8&oe=utf-8&hl=" + Uri.EscapeDataString(lang) + "&q=" + e;
            try { return Encoding.UTF8.GetString(await net.GetByteArrayAsync(url)); }
            catch (Exception x) when (x is System.Net.Http.HttpRequestException || x is TaskCanceledException) { return ""; } // нет сети: останутся свои подсказки
        }
        // ───────── обновления
        async Task Look(bool asked)
        {
            tell |= asked;
            if (looking) return;
            looking = true; nextLook = DateTime.Now.AddHours(4);
            try
            {
                if (Updater.Source == "") { Send("update", new { state = "off", asked = tell }); return; }
                var v = await Task.Run(() => Updater.Fetch());
                Send("update", new { state = v == null ? "none" : "ready", version = v?.ToString(), asked = tell });
            }
            catch (Exception e) { Program.Log(e); Send("update", new { state = "fail", asked = tell }); }
            finally { looking = tell = false; }
        }
        async Task Shot(CoreWebView2 c)
        {
            string file = Picture("Снимок");
            using (var ms = new MemoryStream())
            {
                await c.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, ms);
                File.WriteAllBytes(file, ms.ToArray());
                ms.Position = 0;
                try { using (var img = Image.FromStream(ms)) Clipboard.SetImage(img); } catch (ExternalException) { }
            }
            Send("toast", new { text = T("Снимок сохранён в «Изображения» и скопирован"), path = file });
        }

        /// Снимок для рисования: видимая часть или вся страница.
        async Task Grab(string id, CoreWebView2 c, bool all)
        {
            if (c == null) throw new InvalidOperationException("Страница ещё не открыта");
            if (!all) { using (var ms = new MemoryStream()) { await c.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, ms); Send("grabbed", new { id, full = false, data = Convert.ToBase64String(ms.ToArray()) }); } return; }
            // Прокрутка до конца: многие сайты подгружают картинки только тогда, когда до них дошли.
            string js = "(async()=>{const y=scrollY,s=innerHeight,t=Date.now();for(let p=0;p<document.documentElement.scrollHeight&&p<15000&&Date.now()-t<5000;p+=s){scrollTo({top:p,behavior:'instant'});await new Promise(r=>setTimeout(r,120))}scrollTo({top:0,behavior:'instant'});await new Promise(r=>setTimeout(r,300));return [y,devicePixelRatio]})()";
            var was = Part(Part(Json.Read(await c.CallDevToolsProtocolMethodAsync("Runtime.evaluate", Json.Write(new { expression = js, awaitPromise = true, returnByValue = true }))), "result"), "value") as List<object>;
            double y = Convert.ToDouble(was?[0] ?? 0d), dpr = Math.Max(1, Convert.ToDouble(was?[1] ?? 1d));
            var size = Part(Json.Read(await c.CallDevToolsProtocolMethodAsync("Page.getLayoutMetrics", "{}")), "cssContentSize");
            double w = Math.Min(Convert.ToDouble(Part(size, "width")), 16000 / dpr), h = Convert.ToDouble(Part(size, "height")), max = Math.Floor(16000 / dpr);
            try
            {
                var r = Json.Read(await c.CallDevToolsProtocolMethodAsync("Page.captureScreenshot", Json.Write(new { format = "png", captureBeyondViewport = true, clip = new { x = 0, y = 0, width = w, height = Math.Min(h, max), scale = 1 } })));
                Send("grabbed", new { id, full = true, cut = h > max, data = S(r, "data") });
            }
            finally { await c.ExecuteScriptAsync("scrollTo({top:" + Json.Write(y) + ",behavior:'instant'})"); }
        }
        static object Part(object o, string k) => o is Dictionary<string, object> d && d.TryGetValue(k, out var v) ? v : null;

        // ───────── сообщение Windows о новом на странице
        NotifyIcon bell; string bellUrl;
        void Notify(string title, string body, string url)
        {
            if (bell == null)
            {
                bell = new NotifyIcon { Icon = Icon, Text = "Искра" };
                bell.BalloonTipClicked += (s, e) => { bell.Visible = false; if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal; Activate(); if (IsWeb(bellUrl)) Send("open", new { url = bellUrl }); };
                bell.BalloonTipClosed += (s, e) => bell.Visible = false;
                bell.Click += (s, e) => { bell.Visible = false; if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal; Activate(); };
            }
            string Cut(string t, int n) => t.Length > n ? t.Substring(0, n - 1) + "…" : t;
            bellUrl = url; bell.Visible = true;
            bell.ShowBalloonTip(8000, Cut(title, 60), body == "" ? "Искра" : Cut(body, 200), ToolTipIcon.None);
        }

        // ───────── загрузки
        void Started(CoreWebView2DownloadStartingEventArgs e)
        {
            e.Handled = true; // своё окно загрузок вместо стандартного
            var d = e.DownloadOperation;
            string key = Guid.NewGuid().ToString("N");
            downloads[key] = d;
            object Info() => new { key, name = Path.GetFileName(d.ResultFilePath), path = d.ResultFilePath, url = d.Uri.Length > 500 ? "" : d.Uri, got = (double)d.BytesReceived, size = (double)(d.TotalBytesToReceive ?? 0),
                state = d.State == CoreWebView2DownloadState.Completed ? "done" : d.State == CoreWebView2DownloadState.InProgress ? "go" : d.InterruptReason == CoreWebView2DownloadInterruptReason.UserPaused ? "pause" : d.InterruptReason == CoreWebView2DownloadInterruptReason.UserCanceled ? "cancel" : "fail" };
            var last = DateTime.MinValue;
            d.BytesReceivedChanged += (s, x) => { if ((DateTime.Now - last).TotalMilliseconds < 250) return; last = DateTime.Now; Send("download", Info()); };
            d.StateChanged += (s, x) => { Send("download", Info()); if (d.State == CoreWebView2DownloadState.Completed) downloads.Remove(key); };
            BeginInvoke((Action)(() => Send("download", Info())));
        }
        void Download(string key, string op, string path)
        {
            downloads.TryGetValue(key, out var d);
            if (op == "pause") d?.Pause();
            else if (op == "resume") { if (d != null && d.CanResume) d.Resume(); }
            else if (op == "cancel") d?.Cancel();
            else if (!File.Exists(path)) Send("toast", new { text = T("Файла уже нет на месте") });
            else if (op == "folder") Process.Start("explorer.exe", "/select,\"" + path + "\"");
            else if (op == "open") try { Process.Start(new ProcessStartInfo(path) { UseShellExecute = true }); } catch (System.ComponentModel.Win32Exception) { }
        }

        // ───────── несколько раз в секунду: сон вкладок и адреса от второго запуска
        async Task Tick()
        {
            if (!secret)
            {
                if (updates && DateTime.Now > nextLook) _ = Look(false);
                var got = started ? Links.Take() : null;
                if (got != null)
                {
                    if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
                    Activate();
                    foreach (string u in got) if (IsWeb(u)) Send("open", new { url = u });
                }
            }
            foreach (var p in pages.Values.ToList())
            {
                bool eco = Filters.Eco && !p.Id.StartsWith("q");
                if ((DateTime.Now - p.Seen).TotalMinutes >= (eco ? 2 : 10))
                {
                    p.Seen = DateTime.Now;
                    if (eco) await Check(p);
                    await Sleep(p);
                }
                // Спящая вкладка всё ещё занимает память. В экономном режиме её можно закрыть совсем: откроется заново по нажатию.
                // В инкогнито так нельзя: вместе с последней страницей пропали бы входы на сайты.
                if (eco && !secret && !p.Draft && !p.Shown && (DateTime.Now - p.Left).TotalMinutes >= 8 && !p.View.IsDisposed && p.View.CoreWebView2?.IsSuspended == true)
                {
                    p.Left = DateTime.Now;
                    Send("unload", new { id = p.Id });
                }
            }
        }
        /// Запоминает, есть ли на странице несохранённое. Спящую страницу спросить уже нельзя.
        async Task Check(Page p)
        {
            if (p.View.IsDisposed || p.Shown || p.View.CoreWebView2 == null || p.View.CoreWebView2.IsSuspended) return;
            p.Draft = true;
            p.Draft = await p.View.CoreWebView2.ExecuteScriptAsync(draft ??= Data("draft")) != "false";
        }
        /// В экономном режиме свёрнутое окно отдаёт память. Страницы при этом работают, музыка играет.
        void Ease()
        {
            var level = Filters.Eco && WindowState == FormWindowState.Minimized ? CoreWebView2MemoryUsageTargetLevel.Low : CoreWebView2MemoryUsageTargetLevel.Normal;
            foreach (var p in pages.Values.ToList())
            {
                var c = p.View.IsDisposed ? null : p.View.CoreWebView2;
                try { if (c != null && !c.IsSuspended && c.MemoryUsageTargetLevel != level) c.MemoryUsageTargetLevel = level; }
                catch (Exception x) when (x is COMException || x is InvalidOperationException || x is NotImplementedException) { } // старый движок так не умеет
            }
        }
        /// Сколько мегабайт занимают «Искра» и все её страницы.
        static string Memory()
        {
            long sum = 0;
            using (var me = Process.GetCurrentProcess()) sum = me.PrivateMemorySize64;
            foreach (var i in Program.Env.GetProcessInfos())
                try { using (var q = Process.GetProcessById(i.ProcessId)) sum += q.PrivateMemorySize64; }
                catch (Exception x) when (x is ArgumentException || x is InvalidOperationException || x is System.ComponentModel.Win32Exception) { } // процесс уже закрылся
            return (sum / 1048576).ToString();
        }
        /// Замораживает страницу, которой нет на экране и которая не играет звук.
        async Task<bool> Sleep(Page p)
        {
            if (p.View.IsDisposed || p.Shown || p.View.CoreWebView2 == null) return false;
            var c = p.View.CoreWebView2;
            if (c.IsSuspended || c.IsDocumentPlayingAudio) return false;
            try
            {
                if (!await c.TrySuspendAsync()) return false;
                if (!p.Id.StartsWith("p")) Send("sleep", new { id = p.Id, on = true });
                return true;
            }
            catch (Exception x) when (x is COMException || x is InvalidOperationException) { return false; }
        }

        // ───────── клавиши
        void Keys_(object s, KeyEventArgs e)
        {
            bool c = e.Control, sh = e.Shift, a = e.Alt; string k = null;
            if (c && !a) switch (e.KeyCode)
                {
                    case Keys.T: k = sh ? "reopen" : "new"; break;
                    case Keys.N: k = sh ? "secret" : "new"; break;
                    case Keys.W: k = "close"; break;
                    case Keys.L: k = "address"; break;
                    case Keys.K: k = "palette"; break;
                    case Keys.D: k = "star"; break;
                    case Keys.B: k = "side"; break;
                    case Keys.H: k = "history"; break;
                    case Keys.J: k = "downloads"; break;
                    case Keys.M: if (sh) k = "notes"; break;
                    case Keys.E: if (sh) k = "split"; break;
                    case Keys.S: if (sh) k = "shot"; break;
                    case Keys.Tab: k = sh ? "prev" : "next"; break;
                    case Keys.Oemcomma: k = "settings"; break;
                    default: if (e.KeyCode >= Keys.D1 && e.KeyCode <= Keys.D9 && !sh) k = "tab" + (e.KeyCode - Keys.D0); break;
                }
            else if (!a) switch (e.KeyCode)
                {
                    case Keys.F6: k = "address"; break;
                    case Keys.F8: k = "zen"; break;
                    case Keys.F9: k = "reader"; break;
                    case Keys.F11: Full(full == null ? "*" : null); e.Handled = true; return;
                    case Keys.F5: if (s == ui || s == popup) k = "reload"; break;
                    case Keys.Escape: if (popupShown) k = "escape"; break;
                }
            if (k == null) return;
            e.Handled = true;
            if (k == "address") ui.Focus();
            Send("key", new { key = k });
        }

        // ───────── расположение и рамка окна
        void Place()
        {
            var r = ClientRectangle;
            if (r.Width < 10 || r.Height < 10) return;
            int edge = WindowState == FormWindowState.Normal && full == null ? Math.Max(1, DeviceDpi / 32) : 0; // за эту полоску окно тянут сверху
            ui.Bounds = new Rectangle(0, edge, r.Width, r.Height - edge);
            foreach (var p in pages.Values)
            {
                if (p.View.IsDisposed) continue;
                bool wide = full == p.Id;
                bool on = wide || (p.Shown && (full == null || full == "*"));
                if (on)
                {
                    var b = wide ? r : p.Rect; if (!wide) b.Offset(0, edge);
                    if (p.View.Bounds != b) p.View.Bounds = b;
                    if (!p.View.Visible) { p.View.Visible = true; p.View.BringToFront(); if (popupShown) popup.BringToFront(); Send("sleep", new { id = p.Id, on = false }); }
                }
                else if (p.View.Visible) p.View.Visible = false;
            }
        }
        void Full(string id)
        {
            if (id == full || (id != null && full != null)) return;
            if (id != null)
            {
                oldState = WindowState; oldBounds = oldState == FormWindowState.Normal ? Bounds : RestoreBounds;
                var scr = Screen.FromControl(this).Bounds;
                full = id;
                WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.None; Bounds = scr;
            }
            else { full = null; FormBorderStyle = FormBorderStyle.Sizable; Bounds = oldBounds; WindowState = oldState; }
            Place();
            if (id != null && pages.TryGetValue(id, out var p)) p.View.BringToFront();
            Send("full", new { on = full != null });
        }

        [StructLayout(LayoutKind.Sequential)] struct RECT { public int L, T, R, B; }
        [DllImport("user32.dll")] static extern int GetSystemMetricsForDpi(int i, uint dpi);
        [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int t, uint f);
        protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0, 0x27); } // пересчитать рамку
        protected override void WndProc(ref Message m)
        {
            if (m.Msg == 0x83 && m.WParam != IntPtr.Zero && FormBorderStyle == FormBorderStyle.Sizable) // WM_NCCALCSIZE: убираем системный заголовок
            {
                int top = Marshal.PtrToStructure<RECT>(m.LParam).T;
                base.WndProc(ref m);
                var r = Marshal.PtrToStructure<RECT>(m.LParam);
                r.T = top + (IsZoomed(Handle) ? GetSystemMetricsForDpi(33, (uint)DeviceDpi) + GetSystemMetricsForDpi(92, (uint)DeviceDpi) : 0);
                Marshal.StructureToPtr(r, m.LParam, false);
                m.Result = IntPtr.Zero;
                return;
            }
            base.WndProc(ref m);
            if (m.Msg == 0x84 && (int)m.Result == 1 && WindowState == FormWindowState.Normal && full == null) // WM_NCHITTEST
            {
                long l = m.LParam.ToInt64();
                var pt = PointToClient(new Point((short)(l & 0xFFFF), (short)((l >> 16) & 0xFFFF)));
                if (pt.Y <= DeviceDpi / 24) m.Result = (IntPtr)12; // HTTOP
            }
        }
        [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            timer.Stop(); bell?.Dispose();
            base.OnFormClosed(e);
            if (!secret) foreach (var f in Application.OpenForms.OfType<MainForm>().Where(x => x != this).ToList()) f.Close();
        }
    }
}
