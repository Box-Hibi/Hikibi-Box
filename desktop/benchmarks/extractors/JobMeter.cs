using System;
using System.Diagnostics;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Threading;
using System.Collections.Generic;

// Start suspended: the extractor and ALL its descendants enter the Job before running.
// Job accounting retains CPU time even after short-lived children have exited.
public static class ExtractorJobMeter {
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)] struct Startup {public int cb;public string reserved,desktop,title;public int x,y,xSize,ySize,xChars,yChars,fill,flags;public short show,reserved2;public IntPtr reservedPtr,input,output,error;}
 [StructLayout(LayoutKind.Sequential)] struct ProcessInfo {public IntPtr process,thread;public uint pid,tid;}
 [StructLayout(LayoutKind.Sequential)] struct Accounting {public long user,kernel,periodUser,periodKernel;public uint faults,total,active,terminated;}
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool CreateProcess(string app,string command,IntPtr pa,IntPtr ta,bool inherit,uint flags,IntPtr env,string cwd,ref Startup startup,out ProcessInfo info);
 [DllImport("kernel32.dll",SetLastError=true)] static extern IntPtr CreateJobObject(IntPtr attributes,string name);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool QueryInformationJobObject(IntPtr job,int type,out Accounting info,int size,IntPtr length);
 [DllImport("kernel32.dll")] static extern uint ResumeThread(IntPtr thread);
 [DllImport("kernel32.dll")] static extern bool TerminateJobObject(IntPtr job,uint code);
 [DllImport("kernel32.dll")] static extern bool TerminateProcess(IntPtr process,uint code);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
 public sealed class Sample {public double elapsed_ms,cpu_machine_percent;}
 public sealed class Result {public double wall_ms,cpu_seconds,peak_cpu_machine_percent,average_cpu_machine_percent;public int logical_processors;public uint processes;public bool timeout;public List<Sample> samples=new List<Sample>();}
 public static Result Run(string executable,string command,string cwd,int timeoutMs,int intervalMs) {
  IntPtr job=CreateJobObject(IntPtr.Zero,null);if(job==IntPtr.Zero)throw new Win32Exception();
  var si=new Startup();si.cb=Marshal.SizeOf(si);var pi=new ProcessInfo();var r=new Result();r.logical_processors=Environment.ProcessorCount;
  try {
   // Same below-normal priority for both engines, no artificial CPU cap.
   if(!CreateProcess(executable,command,IntPtr.Zero,IntPtr.Zero,false,0x08004004,IntPtr.Zero,cwd,ref si,out pi))throw new Win32Exception();
   if(!AssignProcessToJobObject(job,pi.process)){TerminateProcess(pi.process,1);throw new Win32Exception();}
   var clock=Stopwatch.StartNew();double lastTime=0,lastCpu=0;if(ResumeThread(pi.thread)==uint.MaxValue)throw new Win32Exception();
   while(true){Thread.Sleep(intervalMs);Accounting a;if(!QueryInformationJobObject(job,1,out a,Marshal.SizeOf(typeof(Accounting)),IntPtr.Zero))throw new Win32Exception();
    double now=clock.Elapsed.TotalSeconds,cpu=(a.user+a.kernel)/10000000.0;
    double percent=100*(cpu-lastCpu)/(now-lastTime)/r.logical_processors;
    r.samples.Add(new Sample{elapsed_ms=now*1000,cpu_machine_percent=percent});r.peak_cpu_machine_percent=Math.Max(r.peak_cpu_machine_percent,percent);
    lastTime=now;lastCpu=cpu;r.cpu_seconds=cpu;r.processes=a.total;r.wall_ms=now*1000;
    if(a.active==0)break;if(r.wall_ms>=timeoutMs){r.timeout=true;break;}
   }
   r.average_cpu_machine_percent=100*r.cpu_seconds/(r.wall_ms/1000)/r.logical_processors;return r;
  }finally{TerminateJobObject(job,1);if(pi.thread!=IntPtr.Zero)CloseHandle(pi.thread);if(pi.process!=IntPtr.Zero)CloseHandle(pi.process);CloseHandle(job);}
 }
}
