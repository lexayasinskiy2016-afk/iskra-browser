using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;

namespace Iskra
{
    /// Рекламные домены и элементы, которые нужно скрыть на отдельных сайтах.
    static class Filters
    {
        public static bool Gestures, Motion, Eco; public static string[] Focus = new string[0];
        public static bool Closed(string h) => Focus.Any(s => h == s || h.EndsWith("." + s));
        static volatile HashSet<string> hosts = new HashSet<string>();
        static volatile Dictionary<string, string[]> hide = new Dictionary<string, string[]>();
        public static volatile bool On = true;
        public static volatile HashSet<string> Allow = new HashSet<string>(), Dark = new HashSet<string>();

        public static void Load() => Task.Run(() =>
        {
            try
            {
                string d = Path.Combine(Program.App, "data");
                hosts = new HashSet<string>(File.ReadLines(Path.Combine(d, "hosts.txt")));
                hide = File.ReadLines(Path.Combine(d, "hide.txt")).Select(l => l.Split('\t')).Where(p => p.Length > 1).GroupBy(p => p[0]).ToDictionary(g => g.Key, g => g.SelectMany(p => p.Skip(1)).ToArray());
            }
            catch (Exception e) { Program.Log(e); }
        });
        public static string Host(string url)
        {
            if (!Uri.TryCreate(url, UriKind.Absolute, out var u)) return "";
            string h = u.IdnHost.ToLowerInvariant();
            return h.StartsWith("www.") ? h.Substring(4) : h;
        }
        static IEnumerable<string> Up(string h) { while (h.Contains(".")) { yield return h; h = h.Substring(h.IndexOf('.') + 1); } }
        static string Site(string h)
        {
            var p = h.Split('.');
            int n = p.Length > 2 && p[p.Length - 1].Length == 2 && p[p.Length - 2].Length <= 3 ? 3 : 2;
            return string.Join(".", p.Skip(Math.Max(0, p.Length - n)));
        }
        public static bool ActiveOn(string page) => On && !Allow.Contains(page);
        public static bool Blocks(string url, string page)
        {
            string h = Host(url);
            return h != "" && Site(h) != Site(page) && Up(h).Any(hosts.Contains);
        }
        public static List<string> Css(string page)
        {
            var r = new List<string>();
            if (ActiveOn(page)) foreach (var h in Up(page)) if (hide.TryGetValue(h, out var s)) r.AddRange(s.Select(x => x + "{display:none!important}"));
            if (Dark.Contains(page)) r.AddRange(new[] { "html{background:#fff!important;filter:invert(.91) hue-rotate(180deg)!important}", "img,video,picture,canvas,iframe,embed,object,[style*=\"background-image\"]{filter:invert(1) hue-rotate(180deg)!important}", "picture img{filter:none!important}" });
            return r;
        }
    }
}
