//! Bound extractor CPU (including its child runtimes) without throttling audio playback.
#[cfg(windows)]
pub struct Budget(windows_sys::Win32::Foundation::HANDLE);
// The owned Job handle is accessed only while the service mutex is held.
#[cfg(windows)] unsafe impl Send for Budget {}
#[cfg(windows)]
impl Budget{
 pub fn attach(child:&std::process::Child,priority:u8)->Option<Self>{
  use std::os::windows::io::AsRawHandle;
  use windows_sys::Win32::{Foundation::CloseHandle,System::JobObjects::*};
  unsafe{let handle=CreateJobObjectW(std::ptr::null(),std::ptr::null());if handle.is_null(){return None;}
   let mut lifetime:JOBOBJECT_EXTENDED_LIMIT_INFORMATION=std::mem::zeroed();
   lifetime.BasicLimitInformation.LimitFlags=JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
   if SetInformationJobObject(handle,JobObjectExtendedLimitInformation,(&lifetime as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast(),std::mem::size_of_val(&lifetime) as u32)==0{CloseHandle(handle);return None;}
   let limits=JOBOBJECT_CPU_RATE_CONTROL_INFORMATION{ControlFlags:JOB_OBJECT_CPU_RATE_CONTROL_ENABLE|JOB_OBJECT_CPU_RATE_CONTROL_HARD_CAP,Anonymous:JOBOBJECT_CPU_RATE_CONTROL_INFORMATION_0{CpuRate:if priority==0{500}else{200}}};
   if SetInformationJobObject(handle,JobObjectCpuRateControlInformation,(&limits as *const JOBOBJECT_CPU_RATE_CONTROL_INFORMATION).cast(),std::mem::size_of_val(&limits) as u32)==0||AssignProcessToJobObject(handle,child.as_raw_handle())==0{CloseHandle(handle);return None;}
   Some(Self(handle))
  }
 }
 pub fn set_priority(&self,priority:u8){
  use windows_sys::Win32::System::JobObjects::*;
  let limits=JOBOBJECT_CPU_RATE_CONTROL_INFORMATION{ControlFlags:JOB_OBJECT_CPU_RATE_CONTROL_ENABLE|JOB_OBJECT_CPU_RATE_CONTROL_HARD_CAP,Anonymous:JOBOBJECT_CPU_RATE_CONTROL_INFORMATION_0{CpuRate:if priority==0{500}else{200}}};
  unsafe{SetInformationJobObject(self.0,JobObjectCpuRateControlInformation,(&limits as *const JOBOBJECT_CPU_RATE_CONTROL_INFORMATION).cast(),std::mem::size_of_val(&limits) as u32);}
 }
}
#[cfg(windows)]impl Drop for Budget{fn drop(&mut self){unsafe{windows_sys::Win32::Foundation::CloseHandle(self.0);}}}
