// Avatars for people (initials on a color picked from their id).

const AVATAR_COLORS = ['#2563EB', '#DB2777', '#7C3AED', '#0F766E', '#C2410C', '#4D7C0F', '#0369A1', '#9333EA'];

export function avatarColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}
