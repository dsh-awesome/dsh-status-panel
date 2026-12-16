import type { Volume } from '../../shared';

interface Row {
  fs: string;
  type: string;
  size: number;
  used: number;
  available: number;
  mount: string;
  rw: boolean | null;
}

const pseudo = new Set(['tmpfs', 'devtmpfs', 'devfs', 'squashfs', 'overlay', 'efivarfs', 'autofs', 'ramfs', 'proc']);
const hidden = ['/System/Volumes/', '/private/var/vm', '/snap/', '/var/lib/docker/', '/dev/', '/sys/'];

export function listVolumes(rows: Row[], limit = 12): Volume[] {
  const byDevice = new Map<string, Volume>();
  for (const row of rows) {
    const type = row.type.toLowerCase();
    if (!(row.size > 0) || pseudo.has(type)) continue;
    if (hidden.some((prefix) => row.mount.startsWith(prefix)) || row.mount.includes('/CoreDevice/')) continue;
    // The macOS system volume is read-only.
    if (row.rw === false && row.mount !== '/') continue;
    // APFS volumes share the container’s free space.
    const shared = type === 'apfs' && row.available >= 0 && row.available <= row.size;
    const used = shared ? row.size - row.available : row.used;
    const volume = { mount: row.mount, device: row.fs, type: row.type, size: row.size, used: Math.max(0, used) };
    const known = byDevice.get(row.fs);
    if (!known || volume.mount.length < known.mount.length) byDevice.set(row.fs, volume);
  }
  return [...byDevice.values()].sort((a, b) => a.mount.localeCompare(b.mount)).slice(0, limit);
}
