using Microsoft.UI;
using Microsoft.UI.Windowing;
using Microsoft.UI.Xaml;
using Microsoft.UI.Xaml.Controls;
using Microsoft.UI.Xaml.Media;
using System.Runtime.InteropServices;
using Windows.UI;

namespace MscTray;

/// <summary>The small window behind "Port: NNNN (change...)": a number box, "Use default", Save and Cancel, in Windows' light or dark.</summary>
sealed class PortDialog : Window
{
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);
    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr hwnd);

    public PortDialog(TrayConfig cfg, int current, bool dark, Action<int> save)
    {
        Title = $"{cfg.Label} port";
        var fallback = Ports.Default(cfg.WebApps, cfg.Suite);
        var box = new NumberBox { ValidationMode = NumberBoxValidationMode.Disabled, Header = $"Port (default {fallback})", Value = current, Minimum = Ports.Min, Maximum = Ports.Max, SpinButtonPlacementMode = NumberBoxSpinButtonPlacementMode.Compact };
        var error = new TextBlock { TextWrapping = TextWrapping.Wrap, Foreground = new SolidColorBrush(dark ? Color.FromArgb(255, 255, 153, 164) : Color.FromArgb(255, 196, 43, 28)) };
        var reset = new Button { Content = "Use default" };
        var ok = new Button { Content = "Save", Style = (Style)Application.Current.Resources["AccentButtonStyle"] };
        var cancel = new Button { Content = "Cancel" };
        reset.Click += (_, _) => box.Value = fallback;
        cancel.Click += (_, _) => Close();
        ok.Click += (_, _) =>
        {
            var problem = Ports.Problem(cfg.WebApps, cfg.Suite, box.Value);
            if (problem != null) { error.Text = problem; return; }
            var port = (int)box.Value;
            if (port == current) { Close(); return; }
            try { save(port); Close(); }
            catch (Exception e) { error.Text = "Not saved: " + e.Message; }
        };

        var buttons = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 8, HorizontalAlignment = HorizontalAlignment.Right };
        buttons.Children.Add(reset); buttons.Children.Add(ok); buttons.Children.Add(cancel);
        var stack = new StackPanel { Spacing = 12, Padding = new Thickness(20) };
        stack.Children.Add(box);
        if (cfg.Suite == "msclassic") stack.Children.Add(new TextBlock { TextWrapping = TextWrapping.Wrap, Text = "The Chrome extension follows once you open a hub page. MWatch and the other suites' trays need a restart." });
        stack.Children.Add(error); stack.Children.Add(buttons);
        Content = new Grid { RequestedTheme = dark ? ElementTheme.Dark : ElementTheme.Light, Background = new SolidColorBrush(dark ? Color.FromArgb(255, 32, 32, 32) : Color.FromArgb(255, 243, 243, 243)), Children = { stack } };

        var hwnd = WinRT.Interop.WindowNative.GetWindowHandle(this);
        var immersive = dark ? 1 : 0; _ = DwmSetWindowAttribute(hwnd, 20, ref immersive, sizeof(int));   // dark title bar
        var scale = GetDpiForWindow(hwnd) / 96.0;
        var window = AppWindow.GetFromWindowId(Win32Interop.GetWindowIdFromWindow(hwnd));
        window.Resize(new Windows.Graphics.SizeInt32((int)(400 * scale), (int)((cfg.Suite == "msclassic" ? 290 : 240) * scale)));
        if (window.Presenter is OverlappedPresenter p) { p.IsMaximizable = false; p.IsMinimizable = false; }
    }
}
