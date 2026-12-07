"""Compare resident worker memory, not whole-app RAM. No media URLs in output."""
import ctypes
from ctypes import wintypes
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[2]
kernel = ctypes.WinDLL('kernel32', use_last_error=True)
kernel.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
kernel.OpenProcess.restype = wintypes.HANDLE
kernel.CloseHandle.argtypes = [wintypes.HANDLE]
class Counters(ctypes.Structure):
    _fields_ = [('cb', wintypes.DWORD), ('faults', wintypes.DWORD)] + [
        (name, ctypes.c_size_t) for name in ('peak_ws', 'ws', 'peak_pool', 'pool',
                                           'peak_nonpaged', 'nonpaged', 'pagefile', 'peak_pagefile', 'private')]
memory = ctypes.WinDLL('psapi').GetProcessMemoryInfo
memory.argtypes = [wintypes.HANDLE, ctypes.POINTER(Counters), wintypes.DWORD]

def run(label, script):
    child = subprocess.Popen([sys.executable, '-u', str(script)], stdin=subprocess.PIPE,
                             stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
                             text=True, creationflags=subprocess.CREATE_NO_WINDOW)
    handle = kernel.OpenProcess(0x410, False, child.pid)
    rows = []
    try:
        for track in ('5NV6Rdv1a3I', 'FGBhQbmPwH8', '5NV6Rdv1a3I'):
            child.stdin.write(json.dumps({'target': 'https://www.youtube.com/watch?v='+track, 'flat': False})+'\n')
            child.stdin.flush()
            line = child.stdout.readline()
            reply = json.loads(line)
            counters = Counters()
            counters.cb = ctypes.sizeof(counters)
            if not memory(handle, ctypes.byref(counters), counters.cb):
                raise ctypes.WinError()
            rows.append(dict(track=track, ok=reply.get('ok'), response_bytes=len(line),
                             working_set_mib=round(counters.ws/1048576, 2),
                             private_mib=round(counters.private/1048576, 2),
                             peak_working_set_mib=round(counters.peak_ws/1048576, 2)))
        return dict(label=label, samples=rows)
    finally:
        kernel.CloseHandle(handle)
        child.kill()
        child.wait()

results = []
for label, script in [('before', root/'release/HiKibiBox-resident-test-2026-12-03/tools/audio/extractor_worker.py'),
                      ('after', root/'tools/audio/extractor_worker.py')]:
    results.append(run(label, script))
    print(json.dumps(results[-1]), flush=True)
(Path(__file__).parent/'worker-memory-results.json').write_text(json.dumps(results, indent=2))
