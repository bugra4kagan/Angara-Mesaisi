// Smooth, thick-outlined illustrated comic-book SVG UI Icons (100% offline, zero pixelation)

export type PixelIconId =
  | 'taxi_car'
  | 'tag_car'
  | 'store'
  | 'trophy'
  | 'profile'
  | 'dispatch'
  | 'phone'
  | 'horn'
  | 'horn_flash'
  | 'headlight_flash'
  | 'chart_up'
  | 'chat'
  | 'nitro'
  | 'mic'
  | 'menu'
  | 'settings'
  | 'weather_clear'
  | 'weather_cloudy'
  | 'weather_fog'
  | 'weather_ayaz'
  | 'weather_rain'
  | 'weather_snow_light'
  | 'weather_snow_heavy'
  | 'wallet';

const INK = '#151722';

function buildSvgMarkup(id: PixelIconId): string {
  switch (id) {
    case 'taxi_car':
      return `
        <rect x="11" y="4" width="10" height="4.5" rx="1.5" fill="#fff199" stroke="${INK}" stroke-width="2.2"/>
        <path d="M7 14 L10 8.5 H22 L25 14 Z" fill="#6398c4" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="3.5" y="13.5" width="25" height="9.5" rx="3" fill="#ffbf00" stroke="${INK}" stroke-width="2.2"/>
        <path d="M5 15.5 H27" stroke="#ffe77a" stroke-width="2" stroke-linecap="round"/>
        <rect x="7" y="18" width="3" height="2.4" fill="${INK}"/>
        <rect x="12.5" y="18" width="3" height="2.4" fill="${INK}"/>
        <rect x="18" y="18" width="3" height="2.4" fill="${INK}"/>
        <rect x="23" y="18" width="2.8" height="2.4" fill="${INK}"/>
        <circle cx="9.5" cy="24" r="3.6" fill="#232836" stroke="${INK}" stroke-width="2"/>
        <circle cx="9.5" cy="24" r="1.4" fill="#dfe6f0"/>
        <circle cx="22.5" cy="24" r="3.6" fill="#232836" stroke="${INK}" stroke-width="2"/>
        <circle cx="22.5" cy="24" r="1.4" fill="#dfe6f0"/>
      `;

    case 'tag_car':
      return `
        <path d="M7.5 14 L10.5 8.5 H21.5 L24.5 14 Z" fill="#b8f7d0" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="3.5" y="13.5" width="25" height="9.5" rx="3.2" fill="#1aa354" stroke="${INK}" stroke-width="2.2"/>
        <path d="M5.5 16 H26.5" stroke="#5ef09b" stroke-width="2.2" stroke-linecap="round"/>
        <circle cx="9.5" cy="24" r="3.6" fill="#232836" stroke="${INK}" stroke-width="2"/>
        <circle cx="9.5" cy="24" r="1.4" fill="#ffffff"/>
        <circle cx="22.5" cy="24" r="3.6" fill="#232836" stroke="${INK}" stroke-width="2"/>
        <circle cx="22.5" cy="24" r="1.4" fill="#ffffff"/>
        <circle cx="24.5" cy="7.5" r="4" fill="#ffd43b" stroke="${INK}" stroke-width="2"/>
        <circle cx="24.5" cy="7.5" r="1.4" fill="${INK}"/>
      `;

    case 'store':
      return `
        <rect x="5" y="13" width="22" height="14.5" rx="2.6" fill="#fff6e0" stroke="${INK}" stroke-width="2.2"/>
        <rect x="8.5" y="17" width="8.5" height="7.5" rx="1.6" fill="#38bdf8" stroke="${INK}" stroke-width="1.9"/>
        <path d="M10.2 19 L12.5 19" stroke="#e0f7ff" stroke-width="1.8" stroke-linecap="round"/>
        <rect x="19" y="17" width="5" height="10.5" rx="1.2" fill="#d97706" stroke="${INK}" stroke-width="1.9"/>
        <circle cx="22.4" cy="22.5" r="0.9" fill="#fef08a"/>
        <path d="M3.5 13 L6 5.5 H26 L28.5 13 Z" fill="#ef4444" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M9.5 5.5 L8.5 13 H13.5 L14 5.5 Z" fill="#fff8e7" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M18 5.5 L18.5 13 H23.5 L22.5 5.5 Z" fill="#fff8e7" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M3.5 13 A2.6 2.6 0 0 0 8.5 13 A2.6 2.6 0 0 0 13.5 13 A2.6 2.6 0 0 0 18.5 13 A2.6 2.6 0 0 0 23.5 13 A2.6 2.6 0 0 0 28.5 13" fill="#ffbf00" stroke="${INK}" stroke-width="2"/>
      `;

    case 'trophy':
      return `
        <path d="M8.5 7.5 H4.8 C4.8 13.2 7.2 16 10.6 15.8" fill="none" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M8.5 7.5 H4.8 C4.8 13.2 7.2 16 10.6 15.8" fill="none" stroke="#ffbf00" stroke-width="2" stroke-linecap="round"/>
        <path d="M23.5 7.5 H27.2 C27.2 13.2 24.8 16 21.4 15.8" fill="none" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M23.5 7.5 H27.2 C27.2 13.2 24.8 16 21.4 15.8" fill="none" stroke="#ffbf00" stroke-width="2" stroke-linecap="round"/>
        <path d="M8 4.8 H24 V11.5 C24 16.4 20.5 19.6 16 19.6 C11.5 19.6 8 16.4 8 11.5 Z" fill="#ffbf00" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/>
        <path d="M16 4.8 H24 V11.5 C24 16.4 20.5 19.6 16 19.6 Z" fill="#e59a00" opacity="0.45"/>
        <polygon points="16,7.6 17.3,10.5 20.4,10.8 18,12.8 18.8,15.8 16,14.2 13.2,15.8 14,12.8 11.6,10.8 14.7,10.5" fill="#fffbeb" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
        <rect x="13.8" y="19.6" width="4.4" height="4.4" fill="#d98a00" stroke="${INK}" stroke-width="2"/>
        <rect x="9.5" y="23.6" width="13" height="2.6" rx="1" fill="#ffbf00" stroke="${INK}" stroke-width="1.9"/>
        <rect x="7.5" y="25.8" width="17" height="3.2" rx="1.4" fill="#1e293b" stroke="${INK}" stroke-width="2"/>
      `;

    case 'profile':
      return `
        <circle cx="16" cy="16" r="12.5" fill="#1e3a5f" stroke="${INK}" stroke-width="2.3"/>
        <circle cx="16" cy="16" r="10.2" fill="#2b558a"/>
        <path d="M7.5 25.5 C8.5 20.4 11.8 18.2 16 18.2 C20.2 18.2 23.5 20.4 24.5 25.5" fill="#ffbf00" stroke="${INK}" stroke-width="2.1" stroke-linejoin="round"/>
        <path d="M13.2 18.4 L16 22.2 L18.8 18.4" fill="#fff8e1" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>
        <circle cx="16" cy="12.2" r="5.3" fill="#f3c195" stroke="${INK}" stroke-width="2.1"/>
        <path d="M10.8 10.6 C11.8 6.4 20.2 6.4 21.2 10.6 Z" fill="#1e293b" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M11 10.4 H22.4" stroke="#ffbf00" stroke-width="2" stroke-linecap="round"/>
        <rect x="12.2" y="11.2" width="3.2" height="2.1" rx="0.8" fill="${INK}"/>
        <rect x="16.6" y="11.2" width="3.2" height="2.1" rx="0.8" fill="${INK}"/>
        <line x1="15.4" y1="12.1" x2="16.6" y2="12.1" stroke="${INK}" stroke-width="1.4"/>
        <path d="M14.2 15.2 Q16 16.5 17.8 15.2" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/>
      `;

    case 'dispatch':
      return `
        <line x1="22" y1="3.5" x2="22" y2="10.5" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
        <rect x="7" y="9.5" width="18" height="19" rx="3.2" fill="#f7c420" stroke="${INK}" stroke-width="2.4"/>
        <rect x="10.5" y="13" width="11" height="6" rx="1.5" fill="#274059" stroke="${INK}" stroke-width="1.8"/>
        <circle cx="12.5" cy="23.5" r="1.7" fill="${INK}"/>
        <circle cx="19.5" cy="23.5" r="1.7" fill="${INK}"/>
      `;

    case 'phone':
      return `
        <rect x="8" y="3" width="16" height="26" rx="3.4" fill="#17994c" stroke="${INK}" stroke-width="2.4"/>
        <rect x="10.8" y="6.8" width="10.4" height="15.4" rx="1.4" fill="#ecfff4" stroke="${INK}" stroke-width="1.8"/>
        <rect x="12.5" y="9.5" width="7" height="3" rx="1" fill="#1fa85d"/>
        <rect x="12.5" y="14.5" width="7" height="3" rx="1" fill="#f4b41a"/>
        <circle cx="16" cy="25.5" r="1.5" fill="#ffffff"/>
      `;

    case 'horn':
      return `
        <path d="M5 13 H11 L21 7.5 V24.5 L11 19 H5 Z" fill="#f7c420" stroke="${INK}" stroke-width="2.3" stroke-linejoin="round"/>
        <path d="M24.5 11.5 Q28 16 24.5 20.5" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M27.5 8.5 Q31 16 27.5 23.5" fill="none" stroke="#e05a2b" stroke-width="2.2" stroke-linecap="round"/>
      `;

    case 'horn_flash':
      return `
        <path d="M3.5 14 H8.5 L16 9.5 V22.5 L8.5 18 H3.5 Z" fill="#ffffff" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M19.5 11 C23 11 25 13.2 25 16 C25 18.8 23 21 19.5 21 Z" fill="#fff7b2" stroke="${INK}" stroke-width="2.1" stroke-linejoin="round"/>
        <line x1="26.5" y1="10.5" x2="30.5" y2="8.5" stroke="#fff3a1" stroke-width="2.3" stroke-linecap="round"/>
        <line x1="27" y1="16" x2="31" y2="16" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="26.5" y1="21.5" x2="30.5" y2="23.5" stroke="#fff3a1" stroke-width="2.3" stroke-linecap="round"/>
      `;

    case 'headlight_flash':
      return `
        <path d="M13 8 C7.5 8 4 11.4 4 16 C4 20.6 7.5 24 13 24 H16 V8 Z" fill="#fff9cc" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M12.5 10.5 C9.2 10.8 7 13 7 16 C7 19 9.2 21.2 12.5 21.5" fill="none" stroke="#ffd23f" stroke-width="2.1" stroke-linecap="round"/>
        <line x1="19.5" y1="9.5" x2="28.5" y2="6.5" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/>
        <line x1="19.5" y1="9.5" x2="28.5" y2="6.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="20" y1="16" x2="29.5" y2="16" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/>
        <line x1="20" y1="16" x2="29.5" y2="16" stroke="#fff7a8" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="19.5" y1="22.5" x2="28.5" y2="25.5" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/>
        <line x1="19.5" y1="22.5" x2="28.5" y2="25.5" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>
      `;

    case 'chart_up':
      return `
        <path d="M4.5 26.5 H27.5" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M4.5 26.5 V5.5" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
        <polyline points="7,22 13,15.5 18,18.5 26.5,8.5" fill="none" stroke="#16a34a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
        <polyline points="21.5,8.5 26.5,8.5 26.5,13.5" fill="none" stroke="#16a34a" stroke-width="3.0" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="13" cy="15.5" r="2.2" fill="#facc15" stroke="${INK}" stroke-width="1.6"/>
        <circle cx="18" cy="18.5" r="2.2" fill="#facc15" stroke="${INK}" stroke-width="1.6"/>
      `;

    case 'chat':
      return `
        <path d="M4.5 7.5 C4.5 5.5 6 4.5 8 4.5 H24 C26 4.5 27.5 5.5 27.5 7.5 V19.5 C27.5 21.5 26 22.5 24 22.5 H13.5 L7.5 27.5 V22.5 H8 C6 22.5 4.5 21.5 4.5 19.5 Z" fill="#ffffff" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="11.5" cy="13.5" r="1.8" fill="${INK}"/>
        <circle cx="16" cy="13.5" r="1.8" fill="${INK}"/>
        <circle cx="20.5" cy="13.5" r="1.8" fill="${INK}"/>
      `;

    case 'nitro':
      return `
        <path d="M18.5 3.5 L8 17 H15.5 L12.5 28.5 L24 14.5 H16.5 Z" fill="#ffdf4d" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M17.5 7.5 L12 15.5 H16.5" fill="none" stroke="#ff7a00" stroke-width="1.8" stroke-linecap="round"/>
      `;

    case 'mic':
      return `
        <rect x="11.5" y="4" width="9" height="13" rx="4.5" fill="#e6453a" stroke="${INK}" stroke-width="2.3"/>
        <path d="M8.5 14.5 A7.5 7.5 0 0 0 23.5 14.5" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>
        <line x1="16" y1="22" x2="16" y2="27" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="11" y1="27.5" x2="21" y2="27.5" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
      `;

    case 'menu':
      return `
        <rect x="5" y="7" width="22" height="3.6" rx="1.8" fill="currentColor"/>
        <rect x="5" y="14.2" width="22" height="3.6" rx="1.8" fill="currentColor"/>
        <rect x="5" y="21.4" width="22" height="3.6" rx="1.8" fill="currentColor"/>
      `;

    case 'settings':
      return `
        <path d="M13.5 4.2 H18.5 L19.4 7.3 L22.2 8.4 L25 6.8 L28.2 10 L26.6 12.8 L27.7 15.6 L30.8 16.5 V21.5 L27.7 22.4 L26.6 25.2 L28.2 28 L25 31.2 L22.2 29.6 L19.4 30.7 L18.5 33.8 H13.5 L12.6 30.7 L9.8 29.6 L7 31.2 L3.8 28 L5.4 25.2 L4.3 22.4 L1.2 21.5 V16.5 L4.3 15.6 L5.4 12.8 L3.8 10 L7 6.8 L9.8 8.4 L12.6 7.3 Z" transform="translate(1.6 -1.6) scale(0.9)" fill="#faf3e0" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="16" cy="16" r="4.6" fill="#ffbf00" stroke="${INK}" stroke-width="2.3"/>
      `;

    case 'weather_clear':
      return `
        <circle cx="16" cy="16" r="6.5" fill="#ffd43b" stroke="${INK}" stroke-width="2.2"/>
        <g stroke="#ffd43b" stroke-width="2.6" stroke-linecap="round">
          <line x1="16" y1="3.5" x2="16" y2="6.8"/>
          <line x1="16" y1="25.2" x2="16" y2="28.5"/>
          <line x1="3.5" y1="16" x2="6.8" y2="16"/>
          <line x1="25.2" y1="16" x2="28.5" y2="16"/>
          <line x1="7.2" y1="7.2" x2="9.6" y2="9.6"/>
          <line x1="22.4" y1="22.4" x2="24.8" y2="24.8"/>
          <line x1="24.8" y1="7.2" x2="22.4" y2="9.6"/>
          <line x1="9.6" y1="22.4" x2="7.2" y2="24.8"/>
        </g>
      `;

    case 'weather_cloudy':
      return `
        <path d="M7.5 22 H24 A5.2 5.2 0 0 0 23.5 11.8 A6.8 6.8 0 0 0 10.6 10.2 A5.2 5.2 0 0 0 7.5 22 Z" fill="#cbd5e1" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
      `;

    case 'weather_fog':
      return `
        <path d="M8.5 16.5 H23.5 A4.3 4.3 0 0 0 23 8.2 A5.8 5.8 0 0 0 11.2 7.2 A4.3 4.3 0 0 0 8.5 16.5 Z" fill="#dbe6f2" stroke="${INK}" stroke-width="2.1" stroke-linejoin="round"/>
        <line x1="6" y1="21" x2="26" y2="21" stroke="#cbd5e1" stroke-width="2.6" stroke-linecap="round"/>
        <line x1="9" y1="25.5" x2="23" y2="25.5" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round"/>
      `;

    case 'weather_ayaz':
      return `
        <path d="M8.5 21 H23.5 A5 5 0 0 0 23 11 A6.5 6.5 0 0 0 10.5 9.5 A5 5 0 0 0 8.5 21 Z" fill="#cde6ff" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <line x1="6" y1="25.5" x2="26" y2="25.5" stroke="#85bdf2" stroke-width="2.6" stroke-linecap="round"/>
      `;

    case 'weather_snow_light':
      return `
        <path d="M8.5 17.5 H23.5 A4.5 4.5 0 0 0 23 8.5 A6 6 0 0 0 11 7.5 A4.5 4.5 0 0 0 8.5 17.5 Z" fill="#dcebf7" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="11" cy="23" r="2.1" fill="#ffffff" stroke="${INK}" stroke-width="1.3"/>
        <circle cx="18.5" cy="25.5" r="2.1" fill="#ffffff" stroke="${INK}" stroke-width="1.3"/>
        <circle cx="22.5" cy="21.5" r="1.8" fill="#e0f2fe" stroke="${INK}" stroke-width="1.2"/>
      `;

    case 'weather_snow_heavy':
      return `
        <path d="M8 16.8 H24 A4.5 4.5 0 0 0 23.5 8 A6 6 0 0 0 10.8 7 A4.5 4.5 0 0 0 8 16.8 Z" fill="#bfd8f0" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="9.5" cy="22" r="2.1" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/>
        <circle cx="15.8" cy="25.8" r="2.2" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/>
        <circle cx="22.2" cy="22" r="2.1" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/>
        <circle cx="13" cy="20" r="1.6" fill="#e0f2fe"/>
        <circle cx="19.8" cy="26.5" r="1.7" fill="#e0f2fe"/>
      `;

    case 'weather_rain':
      return `
        <path d="M8.5 18 H23.5 A4.5 4.5 0 0 0 23 9 A6 6 0 0 0 11 8 A4.5 4.5 0 0 0 8.5 18 Z" fill="#8ea3bd" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
        <line x1="10.5" y1="21.5" x2="8.5" y2="27" stroke="#5ec8ff" stroke-width="2.6" stroke-linecap="round"/>
        <line x1="16.5" y1="21.5" x2="14.5" y2="27" stroke="#5ec8ff" stroke-width="2.6" stroke-linecap="round"/>
        <line x1="22.5" y1="21.5" x2="20.5" y2="27" stroke="#5ec8ff" stroke-width="2.6" stroke-linecap="round"/>
      `;

    case 'wallet':
      return `
        <rect x="4" y="7" width="24" height="18" rx="3.2" fill="#27c268" stroke="${INK}" stroke-width="2.4"/>
        <rect x="7" y="10.5" width="18" height="11" rx="1.6" fill="#82f2ad" stroke="${INK}" stroke-width="1.8"/>
        <circle cx="16" cy="16" r="3" fill="#187840" stroke="${INK}" stroke-width="1.6"/>
      `;
  }
}

const urlCache = new Map<PixelIconId, string>();

export function getPixelIconUrl(id: PixelIconId): string {
  const existing = urlCache.get(id);
  if (existing) return existing;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${buildSvgMarkup(id)}</svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  urlCache.set(id, url);
  return url;
}

export function renderPixelIconHtml(id: PixelIconId, size = 24): string {
  return `<svg class="comic-ui-icon" viewBox="0 0 32 32" width="${size}" height="${size}" aria-hidden="true" style="display:block;flex-shrink:0;">${buildSvgMarkup(id)}</svg>`;
}
