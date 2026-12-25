using System.Diagnostics;
using System.Runtime.InteropServices;

namespace MscTray;

/// <summary>One kill-on-close Windows job for the node servers: when the tray process ends in any way (quit, forced stop,
/// crash) Windows ends them too, so no orphan keeps the port and gets adopted by the next tray.</summary>
static class JobObject
{
    const int ExtendedLimitInformation = 9; const uint KillOnJobClose = 0x2000;
    [StructLayout(LayoutKind.Sequential)] struct BasicLimits { public long PerProcessUserTime, PerJobUserTime; public uint LimitFlags; public UIntPtr MinWorkingSet, MaxWorkingSet; public uint ActiveProcessLimit; public UIntPtr Affinity; public uint PriorityClass, SchedulingClass; }
    [StructLayout(LayoutKind.Sequential)] struct IoCounters { public ulong ReadOps, WriteOps, OtherOps, ReadBytes, WriteBytes, OtherBytes; }
    [StructLayout(LayoutKind.Sequential)] struct ExtendedLimits { public BasicLimits Basic; public IoCounters Io; public UIntPtr ProcessMemory, JobMemory, PeakProcessMemory, PeakJobMemory; }
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObjectW(IntPtr attributes, string? name);
    [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job, int infoClass, ref ExtendedLimits info, int length);
    [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);

    static readonly IntPtr job = Create();   // never closed by hand: Windows closes it with the process
    static IntPtr Create()
    {
        var j = CreateJobObjectW(IntPtr.Zero, null);
        var info = new ExtendedLimits { Basic = new BasicLimits { LimitFlags = KillOnJobClose } };
        if (j != IntPtr.Zero) SetInformationJobObject(j, ExtendedLimitInformation, ref info, Marshal.SizeOf<ExtendedLimits>());
        return j;
    }

    public static bool Add(Process p) { try { return job != IntPtr.Zero && AssignProcessToJobObject(job, p.Handle); } catch { return false; } }
}
