using System.Runtime.InteropServices;

namespace AtlasWorkshop;

// Pressure is paired with WebView pointer coordinates. The system context preserves
// the manufacturer's monitor mapping and does not change the global tablet settings.
internal sealed class Tablet : IDisposable
{
    internal const int Message = 0x7A10;
    const string Library = "Wintab32.dll";
    const uint DefaultSystemContext = 4, Devices = 100, NormalAxis = 15;
    const uint X = 0x80, Y = 0x100, Pressure = 0x400;
    IntPtr handle;
    int min, max;
    bool inDriver;
    public bool Connected=>handle!=IntPtr.Zero;

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    struct Context
    {
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 40)] public string Name;
        public uint Options, Status, Locks, MsgBase, Device, PacketRate, PacketData, PacketMode, MoveMask;
        public uint ButtonDownMask, ButtonUpMask;
        public int InOrgX, InOrgY, InOrgZ, InExtX, InExtY, InExtZ;
        public int OutOrgX, OutOrgY, OutOrgZ, OutExtX, OutExtY, OutExtZ;
        public uint SensX, SensY, SensZ;
        public int SysMode, SysOriginX, SysOriginY, SysExtentX, SysExtentY;
        public uint SysSensX, SysSensY;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Packet { public int X, Y; public uint Pressure; }
    [DllImport(Library, EntryPoint="WTInfoA", ExactSpelling=true)] static extern uint Info(uint cat,uint index,IntPtr output);
    [DllImport(Library, EntryPoint="WTOpenA", ExactSpelling=true)] static extern IntPtr Open(IntPtr hwnd, ref Context context, bool enable);
    [DllImport(Library)] static extern bool WTPacket(IntPtr h,uint serial,out Packet result);
    [DllImport(Library)] static extern bool WTClose(IntPtr h);
    [DllImport(Library)] static extern bool WTEnable(IntPtr h,bool state);
    [DllImport(Library)] static extern bool WTOverlap(IntPtr h,bool top);

    static IntPtr ReadInfo(uint cat,uint index,int expected)
    {
        uint count=Info(cat,index,IntPtr.Zero);
        if(count!=expected)throw new InvalidOperationException("驱动未提供有效的笔压数据");
        var ptr=Marshal.AllocHGlobal(expected);
        if(Info(cat,index,ptr)==count)return ptr;
        Marshal.FreeHGlobal(ptr);throw new InvalidOperationException("无法读取平板上下文");
    }
    public string Start(IntPtr hwnd)
    {
        Dispose();
        try
        {
            Context cfg;
            var ptr=ReadInfo(DefaultSystemContext,0,Marshal.SizeOf<Context>());
            try { cfg=Marshal.PtrToStructure<Context>(ptr); } finally { Marshal.FreeHGlobal(ptr); }
            ptr=ReadInfo(Devices+cfg.Device,NormalAxis,16);
            try { min=Marshal.ReadInt32(ptr);max=Marshal.ReadInt32(ptr,4); } finally { Marshal.FreeHGlobal(ptr); }
            if(max<=min)return "驱动没有可用的笔压轴，使用标准笔事件";
            cfg.Name="Atlas Workshop";
            cfg.Options|=5;cfg.MsgBase=Message;
            cfg.PacketData=cfg.MoveMask=X|Y|Pressure;cfg.PacketMode=0;
            handle=Open(hwnd,ref cfg,true);
            if(handle==IntPtr.Zero)return "WinTab 未连接，使用标准笔事件";
            if(cfg.PacketData!=(X|Y|Pressure)){ Dispose();return "驱动数据格式不支持，使用标准笔事件"; }
            return $"WinTab 已连接 · 原始压力 {min}–{max}";
        }
        catch(Exception ex) when (ex is DllNotFoundException or EntryPointNotFoundException or BadImageFormatException or InvalidOperationException)
        {return "WinTab 不可用，使用标准笔事件";}
    }
    public bool Activate(bool on)
    {
        // A native error dialog dispatches activation messages before the call returns.
        // Re-entering WTEnable from those messages can start an endless dialog loop.
        if(!Connected||inDriver)return true;
        inDriver=true;
        try { return WTEnable(handle,on)&&(!on||WTOverlap(handle,true)); }
        finally { inDriver=false; }
    }
    public double? Read(IntPtr context,IntPtr serial)
    {
        if(!Connected||inDriver||context!=handle)return null;
        inDriver=true;
        try
        {
            if(!WTPacket(handle,unchecked((uint)serial.ToInt64()),out var packet))return null;
            return Math.Clamp(((double)packet.Pressure-min)/(max-min),0,1);
        }
        finally { inDriver=false; }
    }
    public void Dispose()
    {
        var previous=handle;
        handle=IntPtr.Zero;
        if(previous!=IntPtr.Zero)WTClose(previous);
    }
}
