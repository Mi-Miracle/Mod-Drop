// Глобальні гарячі клавіші (Windows). Працюють, навіть коли активне вікно — гра чи OBS.
// Без сторонніх пакетів: запускаємо прихований PowerShell, який реєструє клавіші через RegisterHotKey
// і пише в stdout «HK <номер>» щоразу, коли їх натиснуто.
const { spawn } = require('child_process');

const MOD = { ctrl: 2, alt: 1, shift: 4, win: 8 };
const NAMED = {
  space: 0x20, enter: 0x0d, tab: 0x09, esc: 0x1b, backspace: 0x08, delete: 0x2e, insert: 0x2d,
  home: 0x24, end: 0x23, pageup: 0x21, pagedown: 0x22, up: 0x26, down: 0x28, left: 0x25, right: 0x27,
  pause: 0x13, scrolllock: 0x91, printscreen: 0x2c,
  'num*': 0x6a, 'num+': 0x6b, 'num-': 0x6d, 'num.': 0x6e, 'num/': 0x6f,
  ';': 0xba, '=': 0xbb, ',': 0xbc, '-': 0xbd, '.': 0xbe, '/': 0xbf, '`': 0xc0, '[': 0xdb, '\\': 0xdc, ']': 0xdd, "'": 0xde,
};

// «Ctrl+Alt+H» → { mod, vk } або null
function parse(combo) {
  const parts = String(combo || '').split('+').map(s => s.trim()).filter(Boolean);
  if (!parts.length) return null;
  let mod = 0, vk = 0;
  for (const p of parts) {
    const k = p.toLowerCase();
    if (MOD[k] != null) { mod |= MOD[k]; continue; }
    if (vk) return null;                       // дві звичайні клавіші — не можна
    if (/^[a-z]$/.test(k)) vk = k.toUpperCase().charCodeAt(0);
    else if (/^[0-9]$/.test(k)) vk = 0x30 + +k;
    else if (/^f([1-9]|1\d|2[0-4])$/.test(k)) vk = 0x6f + +k.slice(1);
    else if (/^num[0-9]$/.test(k)) vk = 0x60 + +k.slice(3);
    else if (NAMED[k] != null) vk = NAMED[k];
    else return null;
  }
  if (!vk) return null;
  // без модифікатора дозволяємо лише F13–F24, Pause, ScrollLock і цифровий блок (щоб не ламати набір тексту)
  if (!mod && !(vk >= 0x7c && vk <= 0x87) && vk !== 0x13 && vk !== 0x91 && !(vk >= 0x60 && vk <= 0x6f)) return null;
  return { mod, vk };
}

const CS = `
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
public class MDHotkeyWin : NativeWindow {
  [DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr h, int id, uint mod, uint vk);
  public MDHotkeyWin() { CreateHandle(new CreateParams()); }
  protected override void WndProc(ref Message m) {
    if (m.Msg == 0x0312) { Console.Out.WriteLine("HK " + m.WParam.ToInt32()); Console.Out.Flush(); }
    base.WndProc(ref m);
  }
  public static void Run(string spec, int parentPid) {
    MDHotkeyWin w = new MDHotkeyWin();
    foreach (string part in spec.Split(new char[] { ',' }, StringSplitOptions.RemoveEmptyEntries)) {
      string[] a = part.Split(':');
      int id = int.Parse(a[0]);
      bool ok = RegisterHotKey(w.Handle, id, uint.Parse(a[1]) | 0x4000u, uint.Parse(a[2]));
      Console.Out.WriteLine((ok ? "OK " : "FAIL ") + id); Console.Out.Flush();
    }
    Console.Out.WriteLine("READY"); Console.Out.Flush();
    Thread t = new Thread(delegate () {
      while (true) {
        Thread.Sleep(2000);
        try { Process p = Process.GetProcessById(parentPid); if (p.HasExited) Environment.Exit(0); } catch { Environment.Exit(0); }
      }
    });
    t.IsBackground = true; t.Start();
    Application.Run();
  }
}`;

class Hotkeys {
  constructor(onAction) { this.onAction = onAction; this.proc = null; this.status = { state: 'off', failed: [], error: '' }; this.map = []; }

  get supported() { return process.platform === 'win32'; }

  // bindings: { action: 'Ctrl+Alt+H', … }
  start(bindings) {
    this.stop();
    if (!this.supported) { this.status = { state: 'unsupported', failed: [], error: '' }; return; }
    this.map = [];
    const invalid = [];
    for (const [action, combo] of Object.entries(bindings || {})) {
      if (!combo) continue;
      const k = parse(combo);
      if (!k) { invalid.push(action); continue; }
      this.map.push({ id: this.map.length + 1, action, combo, ...k });
    }
    if (!this.map.length) { this.status = { state: 'off', failed: invalid, error: '' }; return; }
    const spec = this.map.map(m => `${m.id}:${m.mod}:${m.vk}`).join(',');
    const ps = `$ErrorActionPreference='Stop'\nAdd-Type -ReferencedAssemblies System.Windows.Forms -TypeDefinition @'\n${CS}\n'@\n[MDHotkeyWin]::Run('${spec}', ${process.pid})`;
    const enc = Buffer.from(ps, 'utf16le').toString('base64');
    this.status = { state: 'starting', failed: invalid, error: '' };
    let p;
    try {
      p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', enc], { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) { this.status = { state: 'error', failed: invalid, error: e.message }; return; }
    this.proc = p;
    let buf = '', err = '';
    p.stdout.on('data', d => {
      buf += d.toString();
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        const [w, n] = line.split(' ');
        const m = this.map.find(x => x.id === +n);
        if (w === 'HK' && m) { try { this.onAction(m.action, 'hotkey'); } catch (e) { console.error('hotkey:', e.message); } }
        else if (w === 'FAIL' && m) this.status.failed.push(m.action);
        else if (w === 'READY') this.status.state = 'on';
      }
    });
    p.stderr.on('data', d => { err += d.toString(); });
    p.on('exit', code => {
      if (this.proc !== p) return;
      this.proc = null;
      this.status = { ...this.status, state: 'error', error: (err.replace(/\s+/g, ' ').trim().slice(0, 300)) || `PowerShell завершився (код ${code})` };
      console.error('⌨️  гарячі клавіші зупинились:', this.status.error);
    });
    p.on('error', e => { if (this.proc === p) { this.proc = null; this.status = { ...this.status, state: 'error', error: e.message }; } });
  }

  stop() {
    if (this.proc) { const p = this.proc; this.proc = null; try { p.kill(); } catch {} }
    this.status = { state: 'off', failed: [], error: '' };
  }
}

module.exports = { Hotkeys, parse };
