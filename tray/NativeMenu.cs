using System.Runtime.InteropServices;
using Microsoft.UI.Xaml.Controls;

namespace MscTray;

/// <summary>
/// Shows the tray menu as a plain Windows popup menu exactly at the mouse pointer, on the monitor you clicked
/// (the library's own placement put it in the wrong spot on some setups). Built from the same MenuFlyout, so there is one menu definition.
/// </summary>
static class NativeMenu
{
    const uint MF_STRING = 0, MF_GRAYED = 1, MF_CHECKED = 8, MF_SEPARATOR = 0x800;
    const uint TPM_RIGHTBUTTON = 2, TPM_RETURNCMD = 0x100, TPM_NONOTIFY = 0x80, TPM_BOTTOMALIGN = 0x20;
    [StructLayout(LayoutKind.Sequential)] struct POINT { public int X, Y; }
    [DllImport("user32.dll")] static extern IntPtr CreatePopupMenu();
    [DllImport("user32.dll")] static extern bool DestroyMenu(IntPtr m);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool AppendMenuW(IntPtr m, uint flags, UIntPtr id, string? text);
    [DllImport("user32.dll")] static extern int TrackPopupMenuEx(IntPtr m, uint flags, int x, int y, IntPtr hwnd, IntPtr tpm);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT p);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool PostMessageW(IntPtr hwnd, uint msg, IntPtr w, IntPtr l);

    public static void Show(IntPtr owner, MenuFlyout flyout)
    {
        var menu = CreatePopupMenu();
        var actions = new Dictionary<int, System.Windows.Input.ICommand>();
        int id = 1;
        foreach (var it in flyout.Items)
        {
            if (it is MenuFlyoutSeparator) { AppendMenuW(menu, MF_SEPARATOR, UIntPtr.Zero, null); continue; }
            if (it is not MenuFlyoutItem mi) continue;
            uint f = MF_STRING;
            if (!mi.IsEnabled) f |= MF_GRAYED;
            if (mi is ToggleMenuFlyoutItem t && t.IsChecked) f |= MF_CHECKED;
            if (mi.Command != null) actions[id] = mi.Command;
            AppendMenuW(menu, f, (UIntPtr)id, mi.Text);
            id++;
        }
        GetCursorPos(out var p);
        SetForegroundWindow(owner);   // without this the menu does not close when you click elsewhere
        var chosen = TrackPopupMenuEx(menu, TPM_RIGHTBUTTON | TPM_RETURNCMD | TPM_NONOTIFY | TPM_BOTTOMALIGN, p.X, p.Y, owner, IntPtr.Zero);
        PostMessageW(owner, 0, IntPtr.Zero, IntPtr.Zero);   // WM_NULL: lets the menu close properly
        DestroyMenu(menu);
        if (chosen > 0 && actions.TryGetValue(chosen, out var cmd)) cmd.Execute(null);
    }
}
