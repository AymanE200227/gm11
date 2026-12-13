"""Contain a trusted worker before releasing its launch handshake."""
import ctypes as c
from ctypes import wintypes as w
import os


class BasicLimits(c.Structure):
    _fields_ = [
        ("PerProcessUserTimeLimit", c.c_longlong), ("PerJobUserTimeLimit", c.c_longlong),
        ("LimitFlags", w.DWORD), ("MinimumWorkingSetSize", c.c_size_t),
        ("MaximumWorkingSetSize", c.c_size_t), ("ActiveProcessLimit", w.DWORD),
        ("Affinity", c.c_size_t), ("PriorityClass", w.DWORD), ("SchedulingClass", w.DWORD),
    ]


class IoCounters(c.Structure):
    _fields_ = [(name, c.c_uint64) for name in (
        "ReadOperationCount", "WriteOperationCount", "OtherOperationCount",
        "ReadTransferCount", "WriteTransferCount", "OtherTransferCount",
    )]


class ExtendedLimits(c.Structure):
    _fields_ = [
        ("BasicLimitInformation", BasicLimits), ("IoInfo", IoCounters),
        ("ProcessMemoryLimit", c.c_size_t), ("JobMemoryLimit", c.c_size_t),
        ("PeakProcessMemoryUsed", c.c_size_t), ("PeakJobMemoryUsed", c.c_size_t),
    ]


class Accounting(c.Structure):
    _fields_ = [(name, c.c_longlong) for name in ("user", "kernel", "period_user", "period_kernel")] + [
        (name, w.DWORD) for name in ("page_faults", "total", "active", "terminated")
    ]


def process_creation(pid):
    kernel = c.WinDLL("kernel32", use_last_error=True)
    kernel.OpenProcess.argtypes = (w.DWORD, w.BOOL, w.DWORD)
    kernel.OpenProcess.restype = w.HANDLE
    kernel.CloseHandle.argtypes = (w.HANDLE,)
    kernel.CloseHandle.restype = w.BOOL
    kernel.WaitForSingleObject.argtypes = (w.HANDLE, w.DWORD)
    kernel.WaitForSingleObject.restype = w.DWORD
    kernel.GetProcessTimes.argtypes = (w.HANDLE, *([c.POINTER(w.FILETIME)] * 4))
    kernel.GetProcessTimes.restype = w.BOOL
    handle = kernel.OpenProcess(0x101000, False, pid)  # query limited information and synchronize
    if not handle:
        error = c.get_last_error()
        if error == 87:  # invalid PID
            return None
        raise c.WinError(error)
    try:
        state = kernel.WaitForSingleObject(handle, 0)
        if state == 0:
            return None
        if state != 258:
            raise c.WinError(c.get_last_error())
        times = [w.FILETIME() for _ in range(4)]
        if not kernel.GetProcessTimes(handle, *(c.byref(value) for value in times)):
            raise c.WinError(c.get_last_error())
        return (times[0].dwHighDateTime << 32) | times[0].dwLowDateTime
    finally:
        kernel.CloseHandle(handle)


def supervisor_identity():
    pid = os.getpid()
    return {"pid": pid, "filetime": process_creation(pid)}


def process_matches(identity):
    return identity and process_creation(identity["pid"]) == identity["filetime"]


def current_process_is_contained(name):
    kernel = c.WinDLL("kernel32", use_last_error=True)
    kernel.OpenJobObjectW.argtypes = (w.DWORD, w.BOOL, w.LPCWSTR)
    kernel.OpenJobObjectW.restype = w.HANDLE
    kernel.CloseHandle.argtypes = (w.HANDLE,)
    kernel.CloseHandle.restype = w.BOOL
    kernel.GetCurrentProcess.restype = w.HANDLE
    kernel.IsProcessInJob.argtypes = (w.HANDLE, w.HANDLE, c.POINTER(w.BOOL))
    kernel.IsProcessInJob.restype = w.BOOL
    handle = kernel.OpenJobObjectW(4, False, name)
    if not handle:
        return False
    try:
        contained = w.BOOL()
        return bool(kernel.IsProcessInJob(kernel.GetCurrentProcess(), handle, c.byref(contained))
                    and contained.value)
    finally:
        kernel.CloseHandle(handle)


def job_has_processes(name):
    kernel = c.WinDLL("kernel32", use_last_error=True)
    kernel.OpenJobObjectW.argtypes = (w.DWORD, w.BOOL, w.LPCWSTR)
    kernel.OpenJobObjectW.restype = w.HANDLE
    kernel.QueryInformationJobObject.argtypes = (w.HANDLE, c.c_int, w.LPVOID, w.DWORD, c.POINTER(w.DWORD))
    kernel.QueryInformationJobObject.restype = w.BOOL
    kernel.CloseHandle.argtypes = (w.HANDLE,)
    kernel.CloseHandle.restype = w.BOOL
    handle = kernel.OpenJobObjectW(4, False, name)
    if not handle:
        error = c.get_last_error()
        if error == 2:
            return False
        raise c.WinError(error)
    try:
        stats = Accounting()
        if not kernel.QueryInformationJobObject(handle, 1, c.byref(stats), c.sizeof(stats), None):
            raise c.WinError(c.get_last_error())
        return stats.active != 0
    finally:
        kernel.CloseHandle(handle)


class WindowsJob:
    def __init__(self, name):
        self.kernel = c.WinDLL("kernel32", use_last_error=True)
        functions = (
            ("CreateJobObjectW", [w.LPVOID, w.LPCWSTR], w.HANDLE),
            ("SetInformationJobObject", [w.HANDLE, c.c_int, w.LPVOID, w.DWORD], w.BOOL),
            ("AssignProcessToJobObject", [w.HANDLE, w.HANDLE], w.BOOL),
            ("TerminateJobObject", [w.HANDLE, w.UINT], w.BOOL),
            ("CloseHandle", [w.HANDLE], w.BOOL),
            ("GetProcessTimes", [w.HANDLE, *([c.POINTER(w.FILETIME)] * 4)], w.BOOL),
        )
        for function_name, arguments, result in functions:
            function = getattr(self.kernel, function_name)
            function.argtypes, function.restype = arguments, result
        c.set_last_error(0)
        self.handle = self.kernel.CreateJobObjectW(None, name)
        if not self.handle:
            raise c.WinError(c.get_last_error())
        if c.get_last_error() == 183:
            self.close()
            raise OSError("The reserved containment name already exists.")
        limits = ExtendedLimits()
        limits.BasicLimitInformation.LimitFlags = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
        if not self.kernel.SetInformationJobObject(self.handle, 9, c.byref(limits), c.sizeof(limits)):
            error = c.get_last_error()
            self.close()
            raise c.WinError(error)

    def assign(self, process):
        # Popen owns this handle for the exact process it created.
        handle = int(process._handle)
        if not self.kernel.AssignProcessToJobObject(self.handle, handle):
            raise c.WinError(c.get_last_error())
        times = [w.FILETIME() for _ in range(4)]
        if not self.kernel.GetProcessTimes(handle, *(c.byref(value) for value in times)):
            raise c.WinError(c.get_last_error())
        return (times[0].dwHighDateTime << 32) | times[0].dwLowDateTime

    def terminate(self):
        if not self.kernel.TerminateJobObject(self.handle, 124):
            raise c.WinError(c.get_last_error())

    def close(self):
        if self.handle:
            self.kernel.CloseHandle(self.handle)
            self.handle = None
