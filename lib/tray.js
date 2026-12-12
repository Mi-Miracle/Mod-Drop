// 🌻 Значок Mod Drop у треї Windows: стан програми в підказці й меню (відкрити панель, налаштування, сховати консоль, перезапуск, вихід).
// Без сторонніх пакетів: прихований PowerShell з System.Windows.Forms.NotifyIcon. Команди приходять рядками «CMD назва» у stdout,
// підказку (стан) читаємо з файлу, який пише запускач.
const { spawn } = require('child_process');
const PS = `
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
Add-Type @'
using System; using System.Runtime.InteropServices;
public static class MdWin {
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
}
'@
$ico = $null
try { if ($env:MD_EXE -and (Test-Path $env:MD_EXE)) { $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($env:MD_EXE) } } catch {}
if (-not $ico) { try { $ico = New-Object System.Drawing.Icon($env:MD_ICO) } catch { $ico = [System.Drawing.SystemIcons]::Application } }
$n = New-Object System.Windows.Forms.NotifyIcon
$n.Icon = $ico; $n.Text = 'Mod Drop'; $n.Visible = $true
$m = New-Object System.Windows.Forms.ContextMenuStrip
function Item($t, $c) { $i = $m.Items.Add($t); $i.Add_Click({ [Console]::Out.WriteLine('CMD ' + $c); [Console]::Out.Flush() }.GetNewClosure()); return $i }
$o = Item '🌻 Відкрити панель' 'open'; $o.Font = New-Object System.Drawing.Font($o.Font, [System.Drawing.FontStyle]::Bold)
[void](Item '⚙️ Налаштування (ключі, тунель)' 'setup')
$con = $m.Items.Add('🖥 Сховати / показати консоль')
$con.Add_Click({ $h = [MdWin]::FindWindow('ConsoleWindowClass', 'Mod Drop'); if ($h -ne [IntPtr]::Zero) { if ([MdWin]::IsWindowVisible($h)) { [void][MdWin]::ShowWindow($h, 0) } else { [void][MdWin]::ShowWindow($h, 5) } } else { $n.ShowBalloonTip(4000, 'Mod Drop', 'Вікно консолі відкрито в Windows Terminal — його ховає сам Terminal (згорни вікно).', 'Info') } })
[void]$m.Items.Add('-')
[void](Item '🔄 Перезапустити' 'restart')
[void](Item '✖ Вийти з Mod Drop' 'quit')
$n.ContextMenuStrip = $m
$n.Add_MouseClick({ param($s, $e) if ($e.Button -eq [System.Windows.Forms.MouseButtons]::Left) { [Console]::Out.WriteLine('CMD open'); [Console]::Out.Flush() } })
$t = New-Object System.Windows.Forms.Timer; $t.Interval = 3000
$t.Add_Tick({
  try { $s = [IO.File]::ReadAllText($env:MD_TIP, [Text.Encoding]::UTF8).Trim(); if ($s) { if ($s.Length -gt 63) { $s = $s.Substring(0, 63) }; $n.Text = $s } } catch {}
  try { if (-not (Get-Process -Id ([int]$env:MD_PID) -ErrorAction SilentlyContinue)) { $n.Visible = $false; [System.Windows.Forms.Application]::Exit() } } catch {}
})
$t.Start()
[System.Windows.Forms.Application]::Run()
$n.Visible = $false
`;
function startTray({ exe, ico, tipFile, onCmd }) {
  if (process.platform !== 'win32') return null;
  // скрипт — у файл з BOM: Windows PowerShell 5 інакше псує кирилицю в меню
  const file = require('path').join(require('os').tmpdir(), 'moddrop-tray.ps1');
  try { require('fs').writeFileSync(file, '\ufeff[Console]::OutputEncoding=[Text.Encoding]::UTF8\r\n' + PS.replace(/\n/g, '\r\n'), 'utf8'); } catch { return null; }
  const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-File', file], {
    windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, MD_EXE: exe || '', MD_ICO: ico || '', MD_TIP: tipFile, MD_PID: String(process.pid) },
  });
  ps.on('error', () => {});
  let buf = '';
  ps.stdout.setEncoding('utf8');
  ps.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); const m = l.match(/^CMD (\w+)$/); if (m) onCmd(m[1]); } });
  return { stop: () => { try { ps.kill(); } catch {} } };
}
module.exports = { startTray };
