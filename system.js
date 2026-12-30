// Controls for the computer itself: sound, screen, closing apps. No text from the outside ever becomes part of a command.
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { ps } from './apps.js';
const MAC = process.platform === 'darwin', WIN = process.platform === 'win32';
const run = (c, a) => new Promise((ok, no) => execFile(c, a, { timeout: 15000, windowsHide: true }, (e, out, err) => e ? no(new Error((err || e.message).trim().slice(0, 300))) : ok(out.trim())));
const osa = (...l) => run('/usr/bin/osascript', l.flatMap(x => ['-e', x]));
const first = async L => { let e; for (const [c, ...a] of L) try { return await run(c, a); } catch (x) { e = x; } throw new Error('This Linux system has no tool for that. ' + (e?.message || '')); };
const keys = (code, n) => ps(`$w = New-Object -ComObject WScript.Shell; 1..${+n} | ForEach-Object { $w.SendKeys([char]${+code}) }`);
export const ACTIONS = ['volume_up', 'volume_down', 'set_volume', 'mute', 'unmute', 'screenshot', 'dark_mode', 'light_mode', 'lock_screen', 'sleep', 'restart', 'shut_down'];
export const ASK = { sleep: 'Put the computer to sleep?', restart: 'Restart the computer?', shut_down: 'Shut down the computer?' };
export async function control(action, value) {
  const v = Math.max(0, Math.min(100, Math.round(+value) || 0));
  switch (action) {
    case 'volume_up': case 'volume_down': { const d = action === 'volume_up' ? 1 : -1; if (MAC) await osa(`set volume output volume ((output volume of (get volume settings)) + ${15 * d})`, ...(d > 0 ? ['set volume output muted false'] : [])); else if (WIN) await keys(d > 0 ? 175 : 174, 7); else await first([['wpctl', 'set-volume', '-l', '1', '@DEFAULT_AUDIO_SINK@', `15%${d > 0 ? '+' : '-'}`], ['pactl', 'set-sink-volume', '@DEFAULT_SINK@', `${d > 0 ? '+' : '-'}15%`]]); return d > 0 ? 'Turned the sound up.' : 'Turned the sound down.'; }
    case 'set_volume': if (MAC) await osa(`set volume output volume ${v}`); else if (WIN) { await keys(174, 50); if (v >= 2) await keys(175, Math.round(v / 2)); } else await first([['wpctl', 'set-volume', '@DEFAULT_AUDIO_SINK@', `${v}%`], ['pactl', 'set-sink-volume', '@DEFAULT_SINK@', `${v}%`]]); return `The sound is at ${v}%.`;
    case 'mute': if (MAC) await osa('set volume output muted true'); else if (WIN) await keys(174, 50); else await first([['wpctl', 'set-mute', '@DEFAULT_AUDIO_SINK@', '1'], ['pactl', 'set-sink-mute', '@DEFAULT_SINK@', '1']]); return 'The sound is off.';
    case 'unmute': if (MAC) await osa('set volume output muted false'); else if (WIN) await keys(175, 15); else await first([['wpctl', 'set-mute', '@DEFAULT_AUDIO_SINK@', '0'], ['pactl', 'set-sink-mute', '@DEFAULT_SINK@', '0']]); return 'The sound is on.';
    case 'screenshot': { const f = path.join(os.homedir(), WIN || MAC ? 'Desktop' : '', `Heer screenshot ${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`);
      if (MAC) await run('/usr/sbin/screencapture', ['-x', f]); else if (WIN) await ps('Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $d=[Environment]::GetFolderPath("Desktop"); $p=Join-Path $d $env:H_F; $b=[System.Windows.Forms.SystemInformation]::VirtualScreen; $i=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Left,$b.Top,0,0,$i.Size); $i.Save($p)', { H_F: path.basename(f) }); else await first([['gnome-screenshot', '-f', f], ['spectacle', '-b', '-n', '-o', f], ['grim', f], ['scrot', f]]);
      return `Saved a picture of the screen: ${f}`; }
    case 'dark_mode': case 'light_mode': { const d = action === 'dark_mode'; if (MAC) await osa(`tell application "System Events" to tell appearance preferences to set dark mode to ${d}`); else if (WIN) await ps(`$k='HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'; Set-ItemProperty $k AppsUseLightTheme ${d ? 0 : 1}; Set-ItemProperty $k SystemUsesLightTheme ${d ? 0 : 1}`); else await first([['gsettings', 'set', 'org.gnome.desktop.interface', 'color-scheme', d ? 'prefer-dark' : 'default']]); return d ? 'Dark mode is on.' : 'Light mode is on.'; }
    case 'lock_screen': if (MAC) { await run('/usr/bin/pmset', ['displaysleepnow']); return 'Turned the screen off. It asks for the password if your Mac is set that way.'; } if (WIN) await run('rundll32.exe', ['user32.dll,LockWorkStation']); else await first([['loginctl', 'lock-session'], ['xdg-screensaver', 'lock']]); return 'Locked the screen.';
    case 'sleep': if (MAC) await run('/usr/bin/pmset', ['sleepnow']); else if (WIN) await ps('Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState("Suspend",$false,$false)'); else await first([['systemctl', 'suspend']]); return 'Going to sleep.';
    case 'restart': case 'shut_down': { const r = action === 'restart'; if (MAC) await osa(`tell application "System Events" to ${r ? 'restart' : 'shut down'}`); else if (WIN) await run('shutdown.exe', [r ? '/r' : '/s', '/t', '5']); else await first([['systemctl', r ? 'reboot' : 'poweroff']]); return r ? 'Restarting.' : 'Shutting down.'; }
  }
  throw new Error('I do not know that action.');
}
/** Asks an app to close the normal way, so it can still ask about unsaved work. */
export async function closeApp(x) {
  if (/^heer$/i.test(x.name)) throw new Error('That is me. Use Quit in my menu to close me.');
  if (MAC) await osa2(x.name); else if (WIN) { const n = (await ps('$p=@(Get-Process | Where-Object { $_.MainWindowHandle -ne 0 -and ($_.MainWindowTitle.ToLower().Contains($env:H_N) -or $_.ProcessName.ToLower().Contains($env:H_N) -or ("" + $_.Description).ToLower().Contains($env:H_N)) }); $p | ForEach-Object { [void]$_.CloseMainWindow() }; $p.Count', { H_N: x.name.toLowerCase() })).trim(); if (n === '0') throw new Error(`${x.name} is not open.`); }
  else { const exe = path.basename((x.exec || '').replace(/^env (\S+=\S+ )*/, '').split(' ')[0].replace(/"/g, '')); if (!exe || /^(sh|bash|flatpak|snap|env|python3?)$/.test(exe)) throw new Error('I cannot close that app from here.'); await run('pkill', ['-TERM', '-x', exe.slice(0, 15)]).catch(() => { throw new Error(`${x.name} is not open.`); }); }
  return `Asked ${x.name} to close.`;
}
const osa2 = name => run('/usr/bin/osascript', ['-e', 'on run a', '-e', 'set heerApp to item 1 of a', '-e', 'if application heerApp is running then', '-e', 'tell application heerApp to quit', '-e', 'else', '-e', 'error heerApp & " is not open."', '-e', 'end if', '-e', 'end run', name]);
