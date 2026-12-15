/**
 * Studio-quality lightweight SVG illustrations for the Angara Mesaisi main menu:
 * - Profil: Premium navy & warm gold circular profile silhouette
 * - Taksici Ol: Three-quarter perspective yellow Ankara sedan taxi with realistic roof sign
 * - TAG'cı Ol: Matching three-quarter perspective modern pearl-white sedan with dark windows & alloy wheels
 * Pure crisp anti-aliased vector graphics — zero pixel art, zero external image weight.
 */

export function renderMenuStoreIconSvg(size = 24): string {
  return `<svg class="menu-svg-icon menu-svg-icon--store" width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="msWall" x1="18" y1="14" x2="18" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fff8e1"/>
        <stop offset="100%" stop-color="#ebd5a7"/>
      </linearGradient>
      <linearGradient id="msGlass" x1="10" y1="18" x2="20" y2="27" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#7dd3fc"/>
        <stop offset="55%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#0284c7"/>
      </linearGradient>
      <linearGradient id="msDoor" x1="25" y1="18" x2="25" y2="30" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#334155"/>
        <stop offset="100%" stop-color="#1e293b"/>
      </linearGradient>
    </defs>
    <!-- Storefront Base Shadow & Plinth -->
    <rect x="4" y="29.4" width="28" height="3.2" rx="1.5" fill="#141923"/>
    <!-- Main Shop Facade -->
    <rect x="6.2" y="13.8" width="23.6" height="16.4" rx="1.6" fill="url(#msWall)" stroke="#141923" stroke-width="2.1" stroke-linejoin="round"/>
    <!-- Shop Display Window -->
    <rect x="9.2" y="18.2" width="10.4" height="8.6" rx="1.4" fill="url(#msGlass)" stroke="#141923" stroke-width="1.8"/>
    <path d="M10.9 24.4L14.8 19.8" stroke="#e0f2fe" stroke-width="1.6" stroke-linecap="round" opacity="0.85"/>
    <path d="M14.5 25.1L17.4 21.6" stroke="#e0f2fe" stroke-width="1.2" stroke-linecap="round" opacity="0.72"/>
    <!-- Entrance Door & Brass Handle -->
    <path d="M21.8 18.6C21.8 18 22.3 17.5 22.9 17.5H26.4C27 17.5 27.5 18 27.5 18.6V30.1H21.8V18.6Z" fill="url(#msDoor)" stroke="#141923" stroke-width="1.8" stroke-linejoin="round"/>
    <circle cx="25.8" cy="24.4" r="1.05" fill="#fbbf24"/>
    <!-- Striped Cartoon Awning Roof -->
    <path d="M6.4 6.4H29.6L32.4 12.8C32.7 13.7 32.1 14.8 31.1 14.8H4.9C3.9 14.8 3.3 13.7 3.6 12.8L6.4 6.4Z" fill="#ef4444" stroke="#141923" stroke-width="2.1" stroke-linejoin="round"/>
    <!-- White Awning Stripes -->
    <path d="M11.6 6.8L10.3 14.2H15.2L15.8 6.8H11.6Z" fill="#fffaf0"/>
    <path d="M20.2 6.8L20.8 14.2H25.7L24.4 6.8H20.2Z" fill="#fffaf0"/>
    <!-- Scalloped Awning Trim -->
    <path d="M4.2 13.4C4.2 15.1 5.6 16.3 7.2 16.3C8.8 16.3 10.1 15.1 10.1 13.5C10.1 15.1 11.4 16.3 13 16.3C14.6 16.3 15.9 15.1 15.9 13.5C15.9 15.1 17.2 16.3 18.8 16.3C20.4 16.3 21.7 15.1 21.7 13.5C21.7 15.1 23 16.3 24.6 16.3C26.2 16.3 27.5 15.1 27.5 13.5C27.5 15.1 28.8 16.3 30.4 16.3C31.5 16.3 32.2 15.3 32.1 13.4" fill="#dc2626" stroke="#141923" stroke-width="1.85" stroke-linejoin="round"/>
    <!-- Re-stroke Awning Top Edge for Crisp Silhouette -->
    <path d="M6.4 6.4H29.6L32.4 12.8" stroke="#141923" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M6.4 6.4L3.6 12.8" stroke="#141923" stroke-width="2" stroke-linecap="round"/>
  </svg>`;
}

export function renderMenuProfileIconSvg(size = 26): string {
  return `<svg class="menu-svg-icon menu-svg-icon--profile" width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="mpNavyBg" x1="18" y1="2" x2="18" y2="34" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#223e6d"/>
        <stop offset="100%" stop-color="#0d1b34"/>
      </linearGradient>
      <linearGradient id="mpGold" x1="18" y1="8" x2="18" y2="31" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffe57f"/>
        <stop offset="55%" stop-color="#f3b728"/>
        <stop offset="100%" stop-color="#c9850c"/>
      </linearGradient>
      <clipPath id="mpCircleClip">
        <circle cx="18" cy="18" r="14.2"/>
      </clipPath>
    </defs>
    <circle cx="18" cy="18" r="16.2" fill="url(#mpNavyBg)" stroke="#121824" stroke-width="2.2"/>
    <circle cx="18" cy="18" r="14.1" stroke="#f5c644" stroke-width="1.35" opacity="0.92"/>
    <g clip-path="url(#mpCircleClip)">
      <ellipse cx="18" cy="11.5" rx="11" ry="6" fill="#3a609e" opacity="0.28"/>
      <circle cx="18" cy="13.4" r="5.1" fill="url(#mpGold)" stroke="#0e1b33" stroke-width="1.3"/>
      <path d="M8.6 31.2C9.2 24.4 13.1 21.1 18 21.1C22.9 21.1 26.8 24.4 27.4 31.2Z" fill="url(#mpGold)" stroke="#0e1b33" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M15.4 21.6L18 24.9L20.6 21.6" stroke="#132547" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/>
      <circle cx="16.3" cy="11.8" r="1.15" fill="#fff7cc" opacity="0.72"/>
    </g>
  </svg>`;
}

export function renderMenuTaxiCardSvg(): string {
  return `<svg class="menu-car-svg menu-car-svg--taxi" viewBox="0 0 124 66" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="txBody" x1="62" y1="18" x2="62" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffea70"/>
        <stop offset="46%" stop-color="#ffc300"/>
        <stop offset="100%" stop-color="#dc8e00"/>
      </linearGradient>
      <linearGradient id="txSide" x1="16" y1="30" x2="82" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#f7b500"/>
        <stop offset="100%" stop-color="#d48400"/>
      </linearGradient>
      <linearGradient id="txGlass" x1="48" y1="16" x2="72" y2="35" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#335377"/>
        <stop offset="52%" stop-color="#182a42"/>
        <stop offset="100%" stop-color="#0f1a2b"/>
      </linearGradient>
      <linearGradient id="txSign" x1="56" y1="5" x2="56" y2="15" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#fff4a8"/>
        <stop offset="100%" stop-color="#f5a800"/>
      </linearGradient>
      <linearGradient id="txRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f1f5f9"/>
        <stop offset="100%" stop-color="#94a3b8"/>
      </linearGradient>
    </defs>

    <!-- Soft Ground Contact Shadow -->
    <ellipse cx="62" cy="57.5" rx="49" ry="5.6" fill="#0f1522" opacity="0.34"/>

    <!-- Realistic Illuminated TAKSİ Roof Sign -->
    <path d="M44 15.8L46.4 8.2C46.8 7 47.9 6.2 49.2 6.2H63.5C64.7 6.2 65.8 7 66.2 8.2L68.4 15.8Z" fill="url(#txSign)" stroke="#141923" stroke-width="2" stroke-linejoin="round"/>
    <rect x="42.8" y="14.2" width="26.8" height="3.2" rx="1.2" fill="#18202f" stroke="#141923" stroke-width="1.3"/>
    <text x="56.2" y="12.7" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-size="6.8" font-weight="900" letter-spacing="0.4" fill="#141923">TAKSİ</text>

    <!-- Main Three-Quarter Sedan Body Silhouette -->
    <path d="M12.5 39.2L15.2 29.8C16.2 27.6 18.8 26.2 23.8 25.5L35.2 17.5C38.6 15.4 43.2 14.5 49.6 14.5H68.8C73.6 14.5 77.5 16.2 81.4 20.1L89.8 28.4L104.2 31.4C109.2 32.5 112.4 35.6 112.8 40.2L113.2 46.8C113.3 49.3 111.5 51.2 108.8 51.4H16.6C13.6 51.4 11.8 49.6 11.8 46.8V41.8C11.8 40.9 12.1 40 12.5 39.2Z" fill="url(#txBody)" stroke="#141923" stroke-width="2.5" stroke-linejoin="round"/>

    <!-- Side Panel Shading & Sculpted Beltline -->
    <path d="M14.2 41.2L82.5 39.4L86.4 49.8H16.5C14.6 49.8 13.5 48.6 13.5 46.8Z" fill="url(#txSide)" opacity="0.55"/>
    <path d="M23.5 29.2L83.2 30.8" stroke="#fff3a8" stroke-width="1.6" stroke-linecap="round" opacity="0.82"/>

    <!-- Panoramic Three-Quarter Side Windows & Windshield -->
    <path d="M29.4 27.6L39.6 18.8C41.8 17.4 44.8 16.9 48.6 16.9H64.5L67.6 28.4L29.4 27.6Z" fill="url(#txGlass)" stroke="#141923" stroke-width="2" stroke-linejoin="round"/>
    <path d="M68.6 17.2C72.2 17.5 75.2 19 78.4 22.1L86.2 29.4L70.8 28.6L68.6 17.2Z" fill="url(#txGlass)" stroke="#141923" stroke-width="2" stroke-linejoin="round"/>
    <!-- Window Pillars & Glossy Reflections -->
    <path d="M48.8 17.2L47.2 27.9" stroke="#141923" stroke-width="2.2"/>
    <path d="M35.5 25.4L42.8 19.3" stroke="#9fd3ff" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/>
    <path d="M53.4 25.8L60.2 19.6" stroke="#9fd3ff" stroke-width="1.6" stroke-linecap="round" opacity="0.45"/>
    <path d="M73.5 20.6L81.2 27.5" stroke="#b9e2ff" stroke-width="1.8" stroke-linecap="round" opacity="0.55"/>

    <!-- Side Mirror -->
    <rect x="65.8" y="26.3" width="6.2" height="3.8" rx="1.6" fill="#ffcf24" stroke="#141923" stroke-width="1.6"/>

    <!-- Iconic Ankara Checkered Side Stripe -->
    <g transform="translate(23, 33.4)">
      <rect x="0" y="0" width="54" height="4.4" rx="1" fill="#f8fafc" stroke="#141923" stroke-width="1.1"/>
      <rect x="1" y="0.4" width="4.4" height="2" fill="#141923"/><rect x="9.8" y="0.4" width="4.4" height="2" fill="#141923"/><rect x="18.6" y="0.4" width="4.4" height="2" fill="#141923"/><rect x="27.4" y="0.4" width="4.4" height="2" fill="#141923"/><rect x="36.2" y="0.4" width="4.4" height="2" fill="#141923"/><rect x="45" y="0.4" width="4.4" height="2" fill="#141923"/>
      <rect x="5.4" y="2.2" width="4.4" height="1.9" fill="#141923"/><rect x="14.2" y="2.2" width="4.4" height="1.9" fill="#141923"/><rect x="23" y="2.2" width="4.4" height="1.9" fill="#141923"/><rect x="31.8" y="2.2" width="4.4" height="1.9" fill="#141923"/><rect x="40.6" y="2.2" width="4.4" height="1.9" fill="#141923"/><rect x="49.4" y="2.2" width="4.1" height="1.9" fill="#141923"/>
    </g>

    <!-- Front Fascia: Headlights, Dark Grille, Bumper & 06 Plate -->
    <path d="M89.2 35.6L96.8 34.8C98.2 34.7 99.1 35.8 98.8 37.1L98 39.4L89.6 39.5Z" fill="#fffde7" stroke="#141923" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M107.2 35.2L111.6 35.9L112.1 39.4L107.8 39.2Z" fill="#fffde7" stroke="#141923" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M99.8 36.2H106.8L106.4 42.2H99.6Z" fill="#1a2232" stroke="#141923" stroke-width="1.5" stroke-linejoin="round"/>
    <line x1="100.4" y1="38.4" x2="106.2" y2="38.4" stroke="#cbd5e1" stroke-width="1.1"/>
    <rect x="97.8" y="44.2" width="11.2" height="4.2" rx="1" fill="#ffffff" stroke="#141923" stroke-width="1.2"/>
    <rect x="97.8" y="44.2" width="2.5" height="4.2" rx="0.6" fill="#1d4ed8"/>

    <!-- Rear Taillight Accent -->
    <path d="M12.8 34.4L17.4 34.1L16.8 38.4L12.4 38.4Z" fill="#ef4444" stroke="#141923" stroke-width="1.5" stroke-linejoin="round"/>

    <!-- Wheel Arches & Detailed Perspective Alloy Wheels -->
    <path d="M21 51.2C21 43.4 26.8 38.6 33.6 38.6C40.4 38.6 45.8 43.4 45.8 51.2Z" fill="#121722"/>
    <ellipse cx="33.4" cy="49.4" rx="10.2" ry="10.6" fill="#1b2230" stroke="#111622" stroke-width="2.2"/>
    <ellipse cx="33.4" cy="49.4" rx="5.9" ry="6.2" fill="url(#txRim)" stroke="#141923" stroke-width="1.5"/>
    <circle cx="33.4" cy="49.4" r="2.1" fill="#1e293b"/>

    <path d="M68.6 51.2C68.6 42.6 74.8 37.8 82.2 37.8C89.6 37.8 95.4 42.6 95.4 51.2Z" fill="#121722"/>
    <ellipse cx="82.2" cy="49.4" rx="11.1" ry="11.2" fill="#1b2230" stroke="#111622" stroke-width="2.3"/>
    <ellipse cx="82.2" cy="49.4" rx="6.5" ry="6.6" fill="url(#txRim)" stroke="#141923" stroke-width="1.5"/>
    <circle cx="82.2" cy="49.4" r="2.3" fill="#1e293b"/>
    <path d="M82.2 43.5V55.3M76.5 49.4H87.9" stroke="#475569" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M33.4 44V54.8M28.2 49.4H38.6" stroke="#475569" stroke-width="1.15" stroke-linecap="round"/>
  </svg>`;
}

export function renderMenuTagCardSvg(): string {
  return `<svg class="menu-car-svg menu-car-svg--tag" viewBox="0 0 124 66" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="tgBody" x1="62" y1="16" x2="62" y2="54" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="52%" stop-color="#eef3f8"/>
        <stop offset="100%" stop-color="#cbd5e1"/>
      </linearGradient>
      <linearGradient id="tgSide" x1="16" y1="30" x2="86" y2="50" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#dbe4ef"/>
        <stop offset="100%" stop-color="#94a3b8"/>
      </linearGradient>
      <linearGradient id="tgGlass" x1="46" y1="15" x2="78" y2="35" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#2c445f"/>
        <stop offset="48%" stop-color="#132134"/>
        <stop offset="100%" stop-color="#0b1320"/>
      </linearGradient>
      <linearGradient id="tgRim" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#f8fafc"/>
        <stop offset="100%" stop-color="#64748b"/>
      </linearGradient>
    </defs>

    <!-- Soft Ground Contact Shadow -->
    <ellipse cx="62" cy="57.5" rx="49.5" ry="5.6" fill="#082816" opacity="0.38"/>

    <!-- Modern Sleek Three-Quarter White Sedan Silhouette -->
    <path d="M12.2 38.8L15.6 29.4C16.8 27.1 19.6 25.8 24.4 25.2L37.4 17.1C41.2 14.9 46.2 14.1 52.8 14.1H69.8C74.8 14.1 79.1 16.1 83.2 20.1L91.6 28.1L105.4 31.2C110.2 32.4 113 35.6 113.3 40.2L113.6 46.8C113.7 49.3 111.8 51.2 109.1 51.4H16.4C13.5 51.4 11.6 49.5 11.6 46.8V41.5C11.6 40.6 11.8 39.7 12.2 38.8Z" fill="url(#tgBody)" stroke="#141923" stroke-width="2.5" stroke-linejoin="round"/>

    <!-- Sleek Panoramic Roof Sunroof Accent -->
    <path d="M46.4 15.2H66.4L69.2 17.4H43.6Z" fill="#182436" opacity="0.9"/>

    <!-- Sculpted Modern Door Contour & Subtle Pearl Shading -->
    <path d="M14.2 41.2L84 39.2L87.8 49.8H16.5C14.5 49.8 13.4 48.6 13.4 46.8Z" fill="url(#tgSide)" opacity="0.58"/>
    <path d="M23.2 29.4L84.8 30.8" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M25.5 36.2L79.5 35.6" stroke="#94a3b8" stroke-width="1.35" stroke-linecap="round" opacity="0.8"/>

    <!-- Dark Tinted Panoramic Side Windows & Swept Windshield -->
    <path d="M30.2 27.6L41.2 18.6C43.5 17.2 46.5 16.8 50.6 16.8H65.8L68.8 28.4L30.2 27.6Z" fill="url(#tgGlass)" stroke="#141923" stroke-width="2" stroke-linejoin="round"/>
    <path d="M69.8 17.1C73.6 17.5 76.6 19.1 79.8 22.3L87.8 29.4L72 28.6L69.8 17.1Z" fill="url(#tgGlass)" stroke="#141923" stroke-width="2" stroke-linejoin="round"/>
    <!-- Pillars & Crisp Glass Reflections -->
    <path d="M50.4 17.1L48.6 27.9" stroke="#141923" stroke-width="2.2"/>
    <path d="M36.5 25.5L44.2 19.2" stroke="#bae6fd" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/>
    <path d="M54.6 25.8L61.8 19.5" stroke="#bae6fd" stroke-width="1.6" stroke-linecap="round" opacity="0.45"/>
    <path d="M74.8 20.5L82.8 27.5" stroke="#e0f2fe" stroke-width="1.9" stroke-linecap="round" opacity="0.6"/>

    <!-- Modern Wing Mirror -->
    <rect x="66.8" y="26.2" width="6.4" height="3.6" rx="1.6" fill="#f8fafc" stroke="#141923" stroke-width="1.6"/>

    <!-- Modern Front Fascia: Sharp LED DRL Headlights, Gloss Black Grille & 06 Plate -->
    <path d="M89.8 35.2L98.4 34.4C99.5 34.3 100.2 35.3 99.8 36.4L98.8 38.8L90.2 39Z" fill="#e0f2fe" stroke="#141923" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M91.5 36.6L98.1 36.1" stroke="#ffffff" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M107.8 35.1L112.1 35.8L112.5 38.9L108.4 38.8Z" fill="#e0f2fe" stroke="#141923" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M100.4 35.8H107.4L106.8 42.1H100Z" fill="#141c2b" stroke="#141923" stroke-width="1.5" stroke-linejoin="round"/>
    <line x1="101.1" y1="38.6" x2="106.5" y2="38.6" stroke="#22c55e" stroke-width="1.25" stroke-linecap="round"/>
    <rect x="98.2" y="44.2" width="11.2" height="4.2" rx="1" fill="#ffffff" stroke="#141923" stroke-width="1.2"/>
    <rect x="98.2" y="44.2" width="2.5" height="4.2" rx="0.6" fill="#1d4ed8"/>

    <!-- Sleek LED Taillight Strip -->
    <path d="M12.6 34.2L17.8 33.9L17.2 37.8L12.2 37.8Z" fill="#ef4444" stroke="#141923" stroke-width="1.5" stroke-linejoin="round"/>

    <!-- Wheel Arches & Detailed Sport Alloy Wheels -->
    <path d="M21 51.2C21 43.4 26.8 38.6 33.6 38.6C40.4 38.6 45.8 43.4 45.8 51.2Z" fill="#111622"/>
    <ellipse cx="33.4" cy="49.4" rx="10.2" ry="10.6" fill="#18202f" stroke="#111622" stroke-width="2.2"/>
    <ellipse cx="33.4" cy="49.4" rx="6.2" ry="6.4" fill="url(#tgRim)" stroke="#141923" stroke-width="1.5"/>
    <circle cx="33.4" cy="49.4" r="2.2" fill="#0f172a"/>
    <path d="M33.4 43.7V55.1M28 49.4H38.8M29.6 45.6L37.2 53.2M37.2 45.6L29.6 53.2" stroke="#334155" stroke-width="1.05" stroke-linecap="round"/>

    <path d="M68.6 51.2C68.6 42.6 74.8 37.8 82.2 37.8C89.6 37.8 95.4 42.6 95.4 51.2Z" fill="#111622"/>
    <ellipse cx="82.2" cy="49.4" rx="11.1" ry="11.2" fill="#18202f" stroke="#111622" stroke-width="2.3"/>
    <ellipse cx="82.2" cy="49.4" rx="6.8" ry="6.9" fill="url(#tgRim)" stroke="#141923" stroke-width="1.5"/>
    <circle cx="82.2" cy="49.4" r="2.4" fill="#0f172a"/>
    <path d="M82.2 43.2V55.6M76.1 49.4H88.3M77.9 45.1L86.5 53.7M86.5 45.1L77.9 53.7" stroke="#334155" stroke-width="1.15" stroke-linecap="round"/>
  </svg>`;
}
