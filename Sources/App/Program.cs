using System.Diagnostics;
using System.Reflection;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace STS;

static class Program
{
    [STAThread]
    static void Main(string[] args)
    {
        ApplicationConfiguration.Initialize();
        if (args.Contains("--uninstall")) { Installer.Uninstall(args.Contains("--silent")); return; }
        if (args.Contains("--update-test")) // test : simule une version 0.0.1 et écrit la mise à jour trouvée
        {
            string r; try { var u = Updater.FindAsync(new Version(0, 0, 1)).GetAwaiter().GetResult(); r = u == null ? "aucune" : $"{u.Version} {u.Url} {u.Size}"; } catch (Exception e) { r = "erreur : " + e.Message; }
            var d = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SwitchThemeStudio", "smoke"); Directory.CreateDirectory(d); File.WriteAllText(Path.Combine(d, "update.txt"), r); return;
        }
        if (args.Contains("--install") || args.Contains("--update") || Path.GetFileName(Environment.ProcessPath ?? "").Contains("setup", StringComparison.OrdinalIgnoreCase)) { Installer.Run(args); return; }
        Application.Run(new MainForm(args.Contains("--smoke"), args.Contains("--studio")));
    }
}

/// <summary>Fenêtre hôte : affiche l'interface web embarquée et lui fournit l'accès disque (dialogues, lecture, écriture).</summary>
class MainForm : Form
{
    readonly WebView2 wv = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(21, 23, 28) };
    readonly string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SwitchThemeStudio");
    readonly string docs = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "Switch Theme Studio");
    readonly bool smoke, studio;
    bool dirty;
    Label titleLabel;
    string Lib => Path.Combine(data, "library");

    public MainForm(bool smoke, bool studio)
    {
        this.smoke = smoke; this.studio = studio;
        Text = "Switch Themes Studio"; Width = 1440; Height = 880; MinimumSize = new Size(1100, 650);
        StartPosition = FormStartPosition.CenterScreen; BackColor = Color.FromArgb(21, 23, 28);
        try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
        Controls.Add(wv); Controls.Add(MakeTitleBar());
        Load += async (_, _) => { try { await Init(); if (!smoke) _ = CheckUpdate(); } catch (Exception e) { MessageBox.Show("Impossible de démarrer WebView2 (Microsoft Edge WebView2 Runtime requis).\n\n" + e.Message, Text); Close(); } };
        FormClosing += (_, e) =>
        {
            if (dirty && !smoke && MessageBox.Show("Le projet contient des modifications non enregistrées.\nQuitter quand même ?", Text, MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes) e.Cancel = true;
        };
    }

    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool ReleaseCapture();
    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern int GetSystemMetrics(int i);
    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
    [System.Runtime.InteropServices.DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);

    // Bandeau de titre dessiné par l'application, aux couleurs de l'interface.
    Control MakeTitleBar()
    {
        var bar = new Panel { Dock = DockStyle.Top, Height = 34, BackColor = Color.FromArgb(11, 9, 32) };
        void Toggle() => WindowState = WindowState == FormWindowState.Maximized ? FormWindowState.Normal : FormWindowState.Maximized;
        Label Btn(string glyph, Action act, Color hover)
        {
            var l = new Label { Text = glyph, Dock = DockStyle.Right, Width = 46, TextAlign = ContentAlignment.MiddleCenter, ForeColor = Color.White, Font = new Font("Segoe MDL2 Assets", 8f) };
            l.MouseEnter += (_, _) => l.BackColor = hover; l.MouseLeave += (_, _) => l.BackColor = Color.Transparent; l.Click += (_, _) => act();
            return l;
        }
        var hov = Color.FromArgb(48, 42, 96);
        var min = Btn("\uE921", () => WindowState = FormWindowState.Minimized, hov);
        var max = Btn("\uE922", Toggle, hov);
        var close = Btn("\uE8BB", Close, Color.FromArgb(196, 43, 28));
        Resize += (_, _) => max.Text = WindowState == FormWindowState.Maximized ? "\uE923" : "\uE922";
        var title = titleLabel = new Label { Text = "Switch Themes Studio", Dock = DockStyle.Fill, TextAlign = ContentAlignment.MiddleLeft, ForeColor = Color.FromArgb(205, 200, 245), Font = new Font("Segoe UI", 9f) };
        var ico = new PictureBox { Dock = DockStyle.Left, Width = 40, SizeMode = PictureBoxSizeMode.Zoom, Padding = new Padding(11, 7, 7, 7) };
        try { ico.Image = new Icon(Icon, 32, 32).ToBitmap(); } catch { }
        void Down(object s, MouseEventArgs e)
        {
            if (e.Button != MouseButtons.Left) return;
            if (e.Clicks == 2) { Toggle(); return; }
            bool top = e.Y < 5 && WindowState != FormWindowState.Maximized; // bord supérieur : redimensionner
            ReleaseCapture(); SendMessage(Handle, 0xA1, (IntPtr)(top ? 12 : 2), IntPtr.Zero);
        }
        title.MouseDown += Down; ico.MouseDown += Down;
        bar.Controls.Add(title); bar.Controls.Add(ico); bar.Controls.Add(min); bar.Controls.Add(max); bar.Controls.Add(close); title.BringToFront();
        return bar;
    }

    // Supprime la barre de titre Windows en gardant les bordures de redimensionnement (gauche, droite, bas) et l'ancrage.
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x83 && m.WParam != IntPtr.Zero)
        {
            int fx = GetSystemMetrics(32) + GetSystemMetrics(92), fy = GetSystemMetrics(33) + GetSystemMetrics(92);
            var p = m.LParam;
            System.Runtime.InteropServices.Marshal.WriteInt32(p, 0, System.Runtime.InteropServices.Marshal.ReadInt32(p, 0) + fx);
            System.Runtime.InteropServices.Marshal.WriteInt32(p, 8, System.Runtime.InteropServices.Marshal.ReadInt32(p, 8) - fx);
            System.Runtime.InteropServices.Marshal.WriteInt32(p, 12, System.Runtime.InteropServices.Marshal.ReadInt32(p, 12) - fy);
            if (IsZoomed(Handle)) System.Runtime.InteropServices.Marshal.WriteInt32(p, 4, System.Runtime.InteropServices.Marshal.ReadInt32(p, 4) + fy);
            m.Result = IntPtr.Zero; return;
        }
        base.WndProc(ref m);
    }

    [System.Runtime.InteropServices.DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

    // Barre de titre sombre, de la même couleur que l'interface (Windows 11 ; ignoré sans erreur ailleurs).
    protected override void OnHandleCreated(EventArgs e)
    {
        base.OnHandleCreated(e);
        try { SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0, 0x27); int on = 1, bg = 0x0020090B, fg = 0x00F0EAE8; DwmSetWindowAttribute(Handle, 20, ref on, 4); DwmSetWindowAttribute(Handle, 35, ref bg, 4); DwmSetWindowAttribute(Handle, 34, ref bg, 4); DwmSetWindowAttribute(Handle, 36, ref fg, 4); } catch { }
    }

    // Au démarrage : si une version plus récente est publiée sur GitHub, on propose de la télécharger et de l'installer.
    async Task CheckUpdate()
    {
        Updater.Release r;
        try { r = await Updater.FindAsync(Updater.Current); } catch { return; } // hors ligne : rien à signaler
        if (r == null || IsDisposed) return;
        var notes = r.Notes.Length > 700 ? r.Notes[..700] + "…" : r.Notes;
        if (MessageBox.Show(this, $"Une nouvelle version de Switch Themes Studio est disponible : {r.Version} (vous avez la {Updater.Current}).\n\n{notes}\n\nLa télécharger et l'installer maintenant ?",
            "Mise à jour disponible", MessageBoxButtons.YesNo, MessageBoxIcon.Information) != DialogResult.Yes) return;
        if (dirty) { MessageBox.Show(this, "Enregistrez d'abord votre projet, puis relancez l'application pour installer la mise à jour.", "Mise à jour", MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
        var title = titleLabel.Text;
        try
        {
            var file = await Updater.DownloadAsync(r, new Progress<int>(p => titleLabel.Text = $"Téléchargement de la mise à jour {r.Version}… {p} %"));
            Process.Start(new ProcessStartInfo(file, "--update") { UseShellExecute = true });
            Close();
        }
        catch (Exception e) { titleLabel.Text = title; MessageBox.Show(this, "Le téléchargement de la mise à jour a échoué :\n" + e.Message, "Mise à jour", MessageBoxButtons.OK, MessageBoxIcon.Error); }
    }

    async Task Init()
    {
        foreach (var d in new[] { Lib, Path.Combine(data, "autosave"), Path.Combine(docs, "Projets"), Path.Combine(docs, "Exports") }) Directory.CreateDirectory(d);
        var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(data, "wv2"));
        await wv.EnsureCoreWebView2Async(env);
        var c = wv.CoreWebView2;
        c.Settings.AreDefaultContextMenusEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsZoomControlEnabled = false;
        c.AddWebResourceRequestedFilter("https://app.local/*", CoreWebView2WebResourceContext.All);
        c.WebResourceRequested += Serve;
        c.WebMessageReceived += OnMessage;
        c.DownloadStarting += OnDownload;
        // Les liens externes (GitHub, Themezer) s'ouvrent dans le navigateur par défaut, pas dans la fenêtre.
        c.NavigationStarting += (_, e) => { if (!e.Uri.StartsWith("https://app.local/")) { e.Cancel = true; Process.Start(new ProcessStartInfo(e.Uri) { UseShellExecute = true }); } };
        c.NewWindowRequested += (_, e) => { e.Handled = true; if (e.Uri.StartsWith("http")) Process.Start(new ProcessStartInfo(e.Uri) { UseShellExecute = true }); };
        c.Navigate("https://app.local/" + (studio ? "index.html" : "creer.html") + (smoke ? "?smoke=1" : ""));
    }

    static readonly Dictionary<string, string> Mime = new() {
        [".html"] = "text/html; charset=utf-8", [".js"] = "text/javascript; charset=utf-8", [".css"] = "text/css; charset=utf-8", [".md"] = "text/plain; charset=utf-8", [""] = "text/plain; charset=utf-8",
        [".png"] = "image/png", [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".webp"] = "image/webp", [".gif"] = "image/gif", [".svg"] = "image/svg+xml", [".mp4"] = "video/mp4", [".json"] = "application/json", [".woff2"] = "font/woff2", [".woff"] = "font/woff", [".ico"] = "image/x-icon", [".txt"] = "text/plain; charset=utf-8", [".map"] = "application/json" };

    static readonly Assembly Asm = Assembly.GetExecutingAssembly();
    static readonly Dictionary<string, string> Res = Asm.GetManifestResourceNames().ToDictionary(n => n.Replace('\\', '/').ToLowerInvariant(), n => n);

    // Sert l'interface (ressources embarquées) et la bibliothèque de médias (/lib/…) sur une même origine.
    void Serve(object sender, CoreWebView2WebResourceRequestedEventArgs e)
    {
        var path = Uri.UnescapeDataString(new Uri(e.Request.Uri).AbsolutePath).TrimStart('/');
        Stream s = null;
        try
        {
            if (path.StartsWith("lib/")) { var f = Path.Combine(Lib, Path.GetFileName(path)); if (File.Exists(f)) s = new MemoryStream(File.ReadAllBytes(f)); }
            else
            {
                if (path == "") path = "creer.html";
                if (Res.TryGetValue(((path.StartsWith("layouts/") ? "" : "web/") + path).ToLowerInvariant(), out var name)) s = Asm.GetManifestResourceStream(name);
            }
        }
        catch { }
        var env = wv.CoreWebView2.Environment;
        e.Response = s == null
            ? env.CreateWebResourceResponse(null, 404, "Not Found", "")
            : env.CreateWebResourceResponse(s, 200, "OK", "Content-Type: " + Mime.GetValueOrDefault(Path.GetExtension(path).ToLowerInvariant(), "application/octet-stream") + "\r\nCache-Control: no-store");
    }

    // Téléchargement d'un .nxtheme depuis l'éditeur : on demande où l'enregistrer (dossier Exports par défaut).
    void OnDownload(object sender, CoreWebView2DownloadStartingEventArgs e)
    {
        var def = e.GetDeferral(); var op = e.DownloadOperation; var suggested = Path.GetFileName(e.ResultFilePath);
        BeginInvoke(() =>
        {
            using var d = new SaveFileDialog { FileName = suggested, InitialDirectory = Path.Combine(docs, "Exports"), Filter = "Thème Switch (*.nxtheme)|*.nxtheme|Tous les fichiers|*.*" };
            if (d.ShowDialog(this) == DialogResult.OK)
            {
                var path = d.FileName; e.ResultFilePath = path; e.Handled = true;
                op.StateChanged += (_, _) => { if (op.State == CoreWebView2DownloadState.Completed) BeginInvoke(() => MessageBox.Show(this, "Thème enregistré :\n" + path + "\n\nCopiez-le dans le dossier « themes » de la carte SD puis installez-le avec NXThemes Installer.", Text)); };
            }
            else e.Cancel = true;
            def.Complete();
        });
    }

    void OnMessage(object sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        var m = JsonNode.Parse(e.WebMessageAsJson);
        int id = (int)m["id"];
        object r; bool ok = true;
        try { r = Exec((string)m["cmd"], m); } catch (Exception ex) { ok = false; r = ex.Message; }
        wv.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(new { id, ok, r }));
    }

    static string Str(JsonNode m, string k) => (string)m[k];

    // Suppression limitée aux données de l'application et aux fichiers projet.
    bool CanDelete(string p) => Path.GetFullPath(p).StartsWith(data, StringComparison.OrdinalIgnoreCase) || p.EndsWith(".stsproj", StringComparison.OrdinalIgnoreCase);

    object Exec(string cmd, JsonNode m)
    {
        switch (cmd)
        {
            case "info": return new { data, lib = Lib, autosave = Path.Combine(data, "autosave"), dumps = Path.Combine(data, "dumps"), projects = Path.Combine(docs, "Projets"), exports = Path.Combine(docs, "Exports") };
            case "dirty": dirty = (bool)m["v"]; return true;
            case "open":
                using (var d = new OpenFileDialog { Filter = Str(m, "filter") + "|Tous les fichiers|*.*", Multiselect = m["multi"] != null && (bool)m["multi"] })
                { if (m["dir"] != null && Directory.Exists(Str(m, "dir"))) d.InitialDirectory = Str(m, "dir"); return d.ShowDialog(this) == DialogResult.OK ? d.FileNames : Array.Empty<string>(); }
            case "save":
                using (var d = new SaveFileDialog { Filter = Str(m, "filter"), FileName = Str(m, "name"), OverwritePrompt = true })
                { if (m["dir"] != null && Directory.Exists(Str(m, "dir"))) d.InitialDirectory = Str(m, "dir"); return d.ShowDialog(this) == DialogResult.OK ? d.FileName : null; }
            case "folder":
                using (var d = new FolderBrowserDialog()) return d.ShowDialog(this) == DialogResult.OK ? d.SelectedPath : null;
            case "read": return m["b64"] != null && (bool)m["b64"] ? Convert.ToBase64String(File.ReadAllBytes(Str(m, "path"))) : File.ReadAllText(Str(m, "path"));
            case "write":
                {
                    var p = Str(m, "path"); Directory.CreateDirectory(Path.GetDirectoryName(p));
                    if (m["b64"] != null && (bool)m["b64"]) File.WriteAllBytes(p, Convert.FromBase64String(Str(m, "data"))); else File.WriteAllText(p, Str(m, "data"));
                    return true;
                }
            case "list":
                {
                    var dir = Str(m, "dir");
                    return Directory.Exists(dir)
                        ? new DirectoryInfo(dir).GetFiles().Select(f => new { name = f.Name, path = f.FullName, size = f.Length, mtime = new DateTimeOffset(f.LastWriteTimeUtc).ToUnixTimeMilliseconds() }).ToArray()
                        : Array.Empty<object>();
                }
            case "del":
                {
                    var p = Str(m, "path"); if (!CanDelete(p)) throw new InvalidOperationException("Suppression refusée hors des dossiers de l'application.");
                    if (File.Exists(p)) File.Delete(p); return true;
                }
            case "import": // copie les médias choisis dans la bibliothèque, sans écraser
                return m["paths"].AsArray().Select(n =>
                {
                    var src = (string)n; var name = Path.GetFileName(src); var dst = Path.Combine(Lib, name);
                    for (int i = 2; File.Exists(dst); i++) dst = Path.Combine(Lib, Path.GetFileNameWithoutExtension(name) + "_" + i + Path.GetExtension(name));
                    File.Copy(src, dst); return Path.GetFileName(dst);
                }).ToArray();
            case "reveal":
                { var p = Str(m, "path"); Directory.CreateDirectory(p); Process.Start(new ProcessStartInfo("explorer.exe", "\"" + p + "\"")); return true; }
            case "smokeDone":
                if (!smoke) return false;
                File.WriteAllText(Path.Combine(data, "smoke", "result.json"), Str(m, "text"));
                _ = Shot();
                return true;
            default: throw new InvalidOperationException("Commande inconnue : " + cmd);
        }
    }

    async Task Shot()
    {
        try { Directory.CreateDirectory(Path.Combine(data, "smoke")); using var fs = File.Create(Path.Combine(data, "smoke", "shot.png")); await wv.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, fs); } catch { }
        Close();
    }
}
