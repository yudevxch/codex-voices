// Windows input only. Write PCM to the parent pipe, never a file.
// Capture is started only by the explicit listen command, never by a hook.
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Diagnostics;

public static class VoicesMicrophone {
    [StructLayout(LayoutKind.Sequential, Pack=2)]
    struct Format {
        public ushort tag, channels;
        public uint samples, bytesPerSecond;
        public ushort align, bits, extra;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Header {
        public IntPtr data;
        public uint size, recorded;
        public UIntPtr user;
        public uint flags, loops;
        public IntPtr next;
        public UIntPtr reserved;
    }
    [DllImport("winmm.dll")] static extern uint waveInGetNumDevs();
    [DllImport("winmm.dll")] static extern uint waveInOpen(out IntPtr h, uint id, ref Format format, IntPtr callback, IntPtr instance, uint flags);
    [DllImport("winmm.dll")] static extern uint waveInPrepareHeader(IntPtr h, IntPtr header, uint size);
    [DllImport("winmm.dll")] static extern uint waveInUnprepareHeader(IntPtr h, IntPtr header, uint size);
    [DllImport("winmm.dll")] static extern uint waveInAddBuffer(IntPtr h, IntPtr header, uint size);
    [DllImport("winmm.dll")] static extern uint waveInStart(IntPtr h);
    [DllImport("winmm.dll")] static extern uint waveInReset(IntPtr h);
    [DllImport("winmm.dll")] static extern uint waveInClose(IntPtr h);

    public static uint Devices() { return waveInGetNumDevs(); }
    static void Check(uint result) {
        if (result != 0) throw new IOException("Windows audio input error " + result);
    }

    public static void Record() {
        Format format = new Format { tag=1, channels=1, samples=16000, bytesPerSecond=32000, align=2, bits=16 };
        IntPtr handle;
        const int count=8, length=3200;
        uint size=(uint)Marshal.SizeOf(typeof(Header));
        IntPtr[] buffers=new IntPtr[count];
        IntPtr[] headers=new IntPtr[count];
        bool[] prepared=new bool[count];
        byte[] block=new byte[length];
        Stream output=Console.OpenStandardOutput();
        Check(waveInOpen(out handle,0xffffffff,ref format,IntPtr.Zero,IntPtr.Zero,0));
        try {
            for (int i=0;i<count;i++) {
                buffers[i]=Marshal.AllocHGlobal(length);
                headers[i]=Marshal.AllocHGlobal((int)size);
                Header header=new Header { data=buffers[i],size=length };
                Marshal.StructureToPtr(header,headers[i],false);
                Check(waveInPrepareHeader(handle,headers[i],size));
                prepared[i]=true;
                Check(waveInAddBuffer(handle,headers[i],size));
            }
            // An audible cue at the start. Best effort on muted or headless systems.
            try { Console.Beep(780,100); } catch { }
            Check(waveInStart(handle));
            Stopwatch clock=Stopwatch.StartNew();
            int index=0;
            while (clock.ElapsedMilliseconds < 31000) {
                Header h=(Header)Marshal.PtrToStructure(headers[index],typeof(Header));
                if ((h.flags & 1)==0) { Thread.Sleep(8); continue; }
                int bytes=Math.Min(length,(int)h.recorded);
                Marshal.Copy(buffers[index],block,0,bytes);
                output.Write(block,0,bytes);
                output.Flush();
                Check(waveInAddBuffer(handle,headers[index],size));
                index=(index+1)%count;
            }
        } finally {
            waveInReset(handle);
            for (int i=0;i<count;i++) {
                if (prepared[i]) waveInUnprepareHeader(handle,headers[i],size);
                if (buffers[i]!=IntPtr.Zero) Marshal.FreeHGlobal(buffers[i]);
                if (headers[i]!=IntPtr.Zero) Marshal.FreeHGlobal(headers[i]);
            }
            waveInClose(handle);
        }
    }
}
