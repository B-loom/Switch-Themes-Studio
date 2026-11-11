using System.Diagnostics;
using System.Net.Http;
using System.Reflection;
using System.Text.Json.Nodes;
using Microsoft.Win32;

namespace STS;

/// <summary>Recherche et téléchargement des mises à jour publiées sur GitHub (releases).</summary>
static class Updater
{
    public const string Repo = "B-loom/Switch-Themes-Studio";
    public static Version Current { get { var v = Assembly.GetExecutingAssembly().GetName().Version ?? new Version(0, 0, 0); return new Version(v.Major, v.Minor, Math.Max(0, v.Build)); } }
    public record Release(Version Version, string Notes, string Url, long Size);

    static HttpClient Http(int seconds) { var h = new HttpClient { Timeout = TimeSpan.FromSeconds(seconds) }; h.DefaultRequestHeaders.UserAgent.ParseAdd("SwitchThemesStudio-Updater"); return h; }

    /// <summary>Dernière release plus récente que <paramref name="current"/> et qui fournit un installateur, sinon null.</summary>
    public static async Task<Release> FindAsync(Version current)
    {
        using var http = Http(10);
        var j = JsonNode.Parse(await http.GetStringAsync($"https://api.github.com/repos/{Repo}/releases/latest"));
        if (!Version.TryParse(((string)j["tag_name"] ?? "").TrimStart('v', 'V'), out var v)) return null;
        v = new Version(v.Major, v.Minor, Math.Max(0, v.Build));
        if (v <= current) return null;
        var a = j["assets"]?.AsArray().FirstOrDefault(x => ((string)x["name"]).EndsWith("Setup.exe", StringComparison.OrdinalIgnoreCase));
        return a == null ? null : new Release(v, (string)j["body"] ?? "", (string)a["browser_download_url"], (long)a["size"]);
    }

    public static async Task<string> DownloadAsync(Release r, IProgress<int> progress)
    {
        var file = Path.Combine(Path.GetTempPath(), $"SwitchThemesStudio-{r.Version}-Setup.exe");
        using var http = Http(900);
        using var res = await http.GetAsync(r.Url, HttpCompletionOption.ResponseHeadersRead);
        res.EnsureSuccessStatusCode();
        long total = res.Content.Headers.ContentLength ?? r.Size, done = 0;
        await using (var src = await res.Content.ReadAsStreamAsync())
        await using (var dst = File.Create(file))
        {
            var buf = new byte[1 << 16]; int n;
            while ((n = await src.ReadAsync(buf)) > 0) { await dst.WriteAsync(buf.AsMemory(0, n)); done += n; progress?.Report(total > 0 ? (int)(done * 100 / total) : 0); }
        }
        if (total > 0 && done != total) throw new IOException("Téléchargement incomplet.");
        return file;
    }
}

/// <summary>
/// Installation par utilisateur (sans droits administrateur) : le même exe sert d'installateur quand son nom contient
/// « Setup » ou avec --install / --update. Il se copie dans %LOCALAPPDATA%\Programs, crée les raccourcis et l'entrée
/// « Applications installées » de Windows.
/// </summary>
static class Installer
{
    public const string Name = "Switch Themes Studio";
    public static string Dir => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", Name);
    static string Exe => Path.Combine(Dir, "SwitchThemeStudio.exe");
    static string StartLnk => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), Name + ".lnk");
    static string DeskLnk => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Name + ".lnk");
    const string Key = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\SwitchThemesStudio";

    public static void Run(string[] args)
    {
        bool update = args.Contains("--update"), silent = update || args.Contains("--silent");
        bool desktop = update ? File.Exists(DeskLnk) : !args.Contains("--no-desktop"), launch = !args.Contains("--no-launch");
        if (!silent)
        {
            using var f = new SetupForm();
            if (f.ShowDialog() != DialogResult.OK) return;
            desktop = f.Desktop; launch = f.Launch;
        }
        try { Install(desktop); }
        catch (Exception e)
        {
            Environment.ExitCode = 1;
            if (!args.Contains("--silent")) MessageBox.Show("L'installation a échoué :\n\n" + e.Message, Name, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        if (launch) Process.Start(new ProcessStartInfo(Exe) { UseShellExecute = true, WorkingDirectory = Dir });
        else if (!silent) MessageBox.Show(Name + " est installé.\nVous le trouverez dans le menu Démarrer.", Name, MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    static void Install(bool desktop)
    {
        Directory.CreateDirectory(Dir);
        var self = Environment.ProcessPath;
        // Mise à jour : on laisse l'application se fermer, puis on la force au bout de 20 s.
        foreach (var p in Process.GetProcessesByName("SwitchThemeStudio"))
            try { if (p.Id != Environment.ProcessId && !p.WaitForExit(20000)) { p.Kill(); p.WaitForExit(5000); } } catch { }
        if (!string.Equals(Path.GetFullPath(self), Path.GetFullPath(Exe), StringComparison.OrdinalIgnoreCase))
            for (int i = 0; ; i++)
                try { File.Copy(self, Exe, true); break; }
                catch (IOException) when (i < 30) { Thread.Sleep(500); }
        Shortcut(StartLnk);
        if (desktop) Shortcut(DeskLnk);
        using var k = Registry.CurrentUser.CreateSubKey(Key);
        k.SetValue("DisplayName", Name); k.SetValue("DisplayVersion", Updater.Current.ToString()); k.SetValue("Publisher", Name);
        k.SetValue("DisplayIcon", Exe + ",0"); k.SetValue("InstallLocation", Dir); k.SetValue("URLInfoAbout", "https://github.com/" + Updater.Repo);
        k.SetValue("UninstallString", $"\"{Exe}\" --uninstall"); k.SetValue("QuietUninstallString", $"\"{Exe}\" --uninstall --silent");
        k.SetValue("NoModify", 1, RegistryValueKind.DWord); k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
        k.SetValue("EstimatedSize", (int)(new FileInfo(Exe).Length / 1024), RegistryValueKind.DWord);
    }

    static void Shortcut(string lnk)
    {
        dynamic sh = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        dynamic s = sh.CreateShortcut(lnk);
        s.TargetPath = Exe; s.WorkingDirectory = Dir; s.IconLocation = Exe + ",0"; s.Description = "Créer des thèmes Nintendo Switch"; s.Save();
    }

    public static void Uninstall(bool silent)
    {
        if (!silent && MessageBox.Show($"Désinstaller {Name} ?\n\nVos projets (Documents\\Switch Theme Studio) et vos réglages sont conservés.", Name, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
        foreach (var l in new[] { StartLnk, DeskLnk }) try { File.Delete(l); } catch { }
        Registry.CurrentUser.DeleteSubKeyTree(Key, false);
        // Un exe ne peut pas se supprimer lui-même : un cmd caché efface le dossier une fois ce processus terminé.
        if (Directory.Exists(Dir))
            Process.Start(new ProcessStartInfo("cmd.exe", $"/c ping 127.0.0.1 -n 3 > nul & rmdir /s /q \"{Dir}\"") { CreateNoWindow = true, UseShellExecute = false, WindowStyle = ProcessWindowStyle.Hidden });
        if (!silent) MessageBox.Show(Name + " a été désinstallé.", Name, MessageBoxButtons.OK, MessageBoxIcon.Information);
    }
}

/// <summary>Fenêtre de l'installateur, aux couleurs de l'application.</summary>
class SetupForm : Form
{
    readonly CheckBox desk = new() { Text = "Créer un raccourci sur le Bureau", Checked = true, AutoSize = true };
    readonly CheckBox run = new() { Text = "Lancer Switch Themes Studio après l'installation", Checked = true, AutoSize = true };
    public bool Desktop => desk.Checked;
    public bool Launch => run.Checked;

    public SetupForm()
    {
        Text = "Installation — " + Installer.Name + " " + Updater.Current;
        FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = MinimizeBox = false; StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(540, 340); BackColor = Color.FromArgb(21, 19, 58); ForeColor = Color.White; Font = new Font("Segoe UI", 9.5f);
        try { Icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath); } catch { }
        Color dim = Color.FromArgb(169, 166, 214);
        var logo = new PictureBox { SizeMode = PictureBoxSizeMode.Zoom, Bounds = new Rectangle(24, 22, 60, 60) };
        try { logo.Image = new Icon(Icon, 64, 64).ToBitmap(); } catch { }
        var title = new Label { Text = Installer.Name, Font = new Font("Segoe UI Semibold", 17f), AutoSize = true, Location = new Point(96, 22) };
        var sub = new Label { Text = "Version " + Updater.Current + " — créateur de thèmes Nintendo Switch", ForeColor = dim, AutoSize = true, Location = new Point(99, 60) };
        var where = new Label { Text = "Dossier d'installation (aucun droit administrateur requis) :\n" + Installer.Dir, Bounds = new Rectangle(24, 100, 492, 44), ForeColor = Color.FromArgb(205, 200, 245) };
        desk.Location = new Point(24, 152); run.Location = new Point(24, 180);
        var warn = new Label
        {
            Text = "Logiciel fourni « tel quel », sans aucune garantie : l'auteur n'est pas responsable de ce qui pourrait arriver à votre console, vos données ou votre compte. Projet créé par Claude (IA d'Anthropic), inspiré de Themezer. Non affilié à Nintendo.",
            ForeColor = dim, Bounds = new Rectangle(24, 214, 492, 66)
        };
        var ok = new Button { Text = "Installer", DialogResult = DialogResult.OK, Bounds = new Rectangle(312, 290, 110, 34), BackColor = Color.FromArgb(139, 92, 246), FlatStyle = FlatStyle.Flat };
        var cancel = new Button { Text = "Annuler", DialogResult = DialogResult.Cancel, Bounds = new Rectangle(430, 290, 86, 34), BackColor = Color.FromArgb(40, 36, 90), FlatStyle = FlatStyle.Flat };
        ok.FlatAppearance.BorderSize = 0; cancel.FlatAppearance.BorderSize = 0;
        AcceptButton = ok; CancelButton = cancel;
        Controls.AddRange(new Control[] { logo, title, sub, where, desk, run, warn, ok, cancel });
    }
}
