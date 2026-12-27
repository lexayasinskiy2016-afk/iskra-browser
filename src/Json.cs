using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Text;

namespace Iskra
{
    /// Маленький разбор и запись JSON без зависимости от системных настроек .NET.
    static class Json
    {
        public static string Write(object o) { var s = new StringBuilder(); Put(s, o); return s.ToString(); }
        static void Put(StringBuilder s, object o)
        {
            switch (o)
            {
                case null: s.Append("null"); return;
                case bool b: s.Append(b ? "true" : "false"); return;
                case string t: Str(s, t); return;
                case int _: case long _: case double _: case float _: case decimal _: s.Append(Convert.ToString(o, CultureInfo.InvariantCulture)); return;
                case IDictionary d: { s.Append('{'); bool n = false; foreach (DictionaryEntry e in d) { if (n) s.Append(','); n = true; Str(s, (string)e.Key); s.Append(':'); Put(s, e.Value); } s.Append('}'); return; }
                case IEnumerable l: { s.Append('['); bool n = false; foreach (var x in l) { if (n) s.Append(','); n = true; Put(s, x); } s.Append(']'); return; }
                default: { s.Append('{'); bool n = false; foreach (var p in o.GetType().GetProperties()) { if (n) s.Append(','); n = true; Str(s, p.Name); s.Append(':'); Put(s, p.GetValue(o, null)); } s.Append('}'); return; }
            }
        }
        static void Str(StringBuilder s, string t)
        {
            s.Append('"');
            foreach (char c in t) if (c == '"' || c == '\\') s.Append('\\').Append(c); else if (c < ' ' || c == '\u2028' || c == '\u2029' || char.IsSurrogate(c)) s.Append("\\u").Append(((int)c).ToString("x4")); else s.Append(c);
            s.Append('"');
        }
        public static Dictionary<string, object> Read(string t) { int i = 0; return (Dictionary<string, object>)Get(t, ref i); }
        static void Skip(string t, ref int i) { while (i < t.Length && char.IsWhiteSpace(t[i])) i++; }
        static object Get(string t, ref int i)
        {
            Skip(t, ref i);
            char c = t[i];
            if (c == '{')
            {
                var d = new Dictionary<string, object>(); i++; Skip(t, ref i);
                if (t[i] == '}') { i++; return d; }
                while (true)
                {
                    Skip(t, ref i); string k = Text(t, ref i); Skip(t, ref i);
                    if (t[i++] != ':') throw new FormatException("JSON: нет двоеточия");
                    d[k] = Get(t, ref i); Skip(t, ref i);
                    char e = t[i++]; if (e == '}') return d; if (e != ',') throw new FormatException("JSON: объект");
                }
            }
            if (c == '[')
            {
                var l = new List<object>(); i++; Skip(t, ref i);
                if (t[i] == ']') { i++; return l; }
                while (true) { l.Add(Get(t, ref i)); Skip(t, ref i); char e = t[i++]; if (e == ']') return l; if (e != ',') throw new FormatException("JSON: список"); }
            }
            if (c == '"') return Text(t, ref i);
            int a = i; while (i < t.Length && ",]} \r\n\t".IndexOf(t[i]) < 0) i++;
            string w = t.Substring(a, i - a);
            return w == "true" ? true : w == "false" ? false : w == "null" ? (object)null : double.Parse(w, NumberStyles.Float, CultureInfo.InvariantCulture);
        }
        static string Text(string t, ref int i)
        {
            if (t[i++] != '"') throw new FormatException("JSON: нет кавычки");
            var s = new StringBuilder();
            while (true)
            {
                int a = i; while (t[i] != '"' && t[i] != '\\') i++;
                s.Append(t, a, i - a);
                if (t[i++] == '"') return s.ToString();
                char c = t[i++];
                if (c == 'u') { s.Append((char)Convert.ToInt32(t.Substring(i, 4), 16)); i += 4; }
                else s.Append(c == 'n' ? '\n' : c == 't' ? '\t' : c == 'r' ? '\r' : c == 'b' ? '\b' : c == 'f' ? '\f' : c);
            }
        }
    }
}
