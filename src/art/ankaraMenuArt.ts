// Original High-DPI Illustrated Comic-Book Ankara Sunset Backdrop for "Angara Mesaisi"
// Balanced dual-career hero stage: bold Yellow Ankara Taxi (06 T) & vivid Green TAG vehicle
// positioned cleanly ABOVE the lower UI panels, beneath Anıtkabir, Atakule & "06 KIZILAY" signage!

const INK = '#141722';

let cachedAnkaraArtUrl: string | null = null;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawOutlinedBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  r = 0,
  lw = 4.5
): void {
  if (r > 0) roundRect(ctx, x, y, w, h, r);
  else {
    ctx.beginPath();
    ctx.rect(x, y, w, h);
  }
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = lw;
  ctx.stroke();
}

function drawStreetCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  footY: number,
  coatColor: string,
  hairColor: string,
  waving: boolean,
  cap: boolean
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, footY + 2, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  drawOutlinedBox(ctx, cx - 9, footY - 24, 7, 24, '#263247', 3, 3.2);
  drawOutlinedBox(ctx, cx + 2, footY - 24, 7, 24, '#263247', 3, 3.2);
  drawOutlinedBox(ctx, cx - 13, footY - 52, 26, 32, coatColor, 7, 3.6);

  if (waving) {
    ctx.save();
    ctx.translate(cx + 11, footY - 44);
    ctx.rotate(-0.92);
    drawOutlinedBox(ctx, 0, -5, 20, 9, coatColor, 4, 3);
    ctx.beginPath();
    ctx.arc(21, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#f2be94';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, footY - 63, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#f2be94';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  if (cap) {
    ctx.beginPath();
    ctx.arc(cx, footY - 67, 12, Math.PI, 0);
    ctx.fillStyle = '#d43a2e';
    ctx.fill();
    ctx.stroke();
    drawOutlinedBox(ctx, cx - 13, footY - 70, 26, 5, '#b82a20', 2, 2.2);
  } else {
    ctx.beginPath();
    ctx.arc(cx, footY - 67, 12, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fillStyle = hairColor;
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx - 3.8, footY - 64, 1.8, 0, Math.PI * 2);
  ctx.arc(cx + 3.8, footY - 64, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, footY - 60, 4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.restore();
}

export function createAnkaraMenuArtDataUrl(): string {
  if (cachedAnkaraArtUrl) return cachedAnkaraArtUrl;

  const W = 720;
  const H = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // ==================== 1. CINEMATIC ILLUSTRATED ANKARA SUNSET SKY ====================
  const sky = ctx.createLinearGradient(0, 0, 0, 560);
  sky.addColorStop(0, '#141e38');
  sky.addColorStop(0.28, '#2b3963');
  sky.addColorStop(0.52, '#823f56');
  sky.addColorStop(0.72, '#d46242');
  sky.addColorStop(0.88, '#f09e48');
  sky.addColorStop(1, '#fce08b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, 600);

  for (const [sx, sy, sr] of [
    [68, 52, 2.5], [156, 84, 2], [295, 46, 2.6], [462, 60, 2.2], [588, 90, 2.8], [660, 48, 2],
  ]) {
    ctx.fillStyle = '#fff5cc';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Radiant golden Ankara sunset sun
  const sunX = 360;
  const sunY = 442;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 26, sunX, sunY, 220);
  sunGlow.addColorStop(0, 'rgba(255, 250, 212, 0.96)');
  sunGlow.addColorStop(0.45, 'rgba(255, 214, 118, 0.52)');
  sunGlow.addColorStop(1, 'rgba(255, 160, 72, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 220, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff8d4';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 82, 0, Math.PI * 2);
  ctx.fill();

  const drawCloud = (x: number, y: number, w: number, h: number) => {
    const cg = ctx.createLinearGradient(x, y - h, x, y + h);
    cg.addColorStop(0, '#ffe3a3');
    cg.addColorStop(1, '#db7051');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.45, 0, 0, Math.PI * 2);
    ctx.ellipse(x - w * 0.25, y + 5, w * 0.34, h * 0.36, 0, 0, Math.PI * 2);
    ctx.ellipse(x + w * 0.26, y + 4, w * 0.36, h * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawCloud(128, 295, 140, 30);
  drawCloud(590, 286, 152, 32);

  // Distant Anatolian hills & Kocatepe Camii silhouette
  ctx.fillStyle = '#5e4645';
  ctx.beginPath();
  ctx.moveTo(0, 535);
  ctx.quadraticCurveTo(160, 435, 340, 488);
  ctx.quadraticCurveTo(530, 432, W, 484);
  ctx.lineTo(W, 610);
  ctx.lineTo(0, 610);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#4f3a3e';
  ctx.beginPath();
  ctx.arc(386, 496, 30, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(356, 494, 60, 26);
  for (const mx of [344, 428]) {
    ctx.fillRect(mx, 430, 6, 76);
    ctx.beginPath();
    ctx.moveTo(mx - 2, 430);
    ctx.lineTo(mx + 3, 414);
    ctx.lineTo(mx + 8, 430);
    ctx.fill();
  }

  // ==================== 2. ICONIC ANKARA LANDMARKS (ANITKABİR + ATAKULE) ====================
  // --- LEFT: ANITKABİR + Turkish Flag ---
  drawOutlinedBox(ctx, 18, 456, 262, 22, '#d9c49e', 3, 4);
  drawOutlinedBox(ctx, 32, 436, 232, 22, '#e8d6b2', 3, 4);
  drawOutlinedBox(ctx, 20, 356, 246, 84, '#f2e2be', 4, 4.8);
  drawOutlinedBox(ctx, 14, 342, 258, 17, '#fff2d1', 3, 4.2);
  for (let px = 38; px <= 236; px += 27) {
    drawOutlinedBox(ctx, px, 364, 14, 70, '#7a6549', 2, 2.8);
  }
  for (const [cx, cy] of [[18, 476], [276, 476], [295, 482]]) {
    ctx.fillStyle = '#275933';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 58);
    ctx.quadraticCurveTo(cx + 15, cy - 20, cx + 9, cy);
    ctx.lineTo(cx - 9, cy);
    ctx.quadraticCurveTo(cx - 15, cy - 20, cx, cy - 58);
    ctx.fill();
    ctx.stroke();
  }
  // Waving Turkish Flag
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(312, 328);
  ctx.lineTo(312, 492);
  ctx.stroke();
  ctx.strokeStyle = '#edf2f7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(312, 330);
  ctx.lineTo(312, 490);
  ctx.stroke();
  drawOutlinedBox(ctx, 314, 334, 68, 44, '#e30a17', 3, 4);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(340, 356, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e30a17';
  ctx.beginPath();
  ctx.arc(344, 356, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(357, 356, 4, 0, Math.PI * 2);
  ctx.fill();

  // --- RIGHT: ATAKULE TOWER ---
  const atX = 612;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7.5;
  ctx.beginPath();
  ctx.moveTo(atX, 168);
  ctx.lineTo(atX, 232);
  ctx.stroke();
  ctx.strokeStyle = '#e0352b';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(atX, 170);
  ctx.lineTo(atX, 232);
  ctx.stroke();

  drawOutlinedBox(ctx, atX - 17, 308, 34, 212, '#eaeff5', 4, 4.8);
  ctx.fillStyle = '#6db5e3';
  ctx.fillRect(atX - 5, 322, 10, 185);

  ctx.beginPath();
  ctx.arc(atX, 264, 38, Math.PI, 0);
  ctx.closePath();
  const domeG = ctx.createLinearGradient(atX - 38, 226, atX + 38, 264);
  domeG.addColorStop(0, '#ffe673');
  domeG.addColorStop(1, '#d99812');
  ctx.fillStyle = domeG;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.8;
  ctx.stroke();

  drawOutlinedBox(ctx, atX - 55, 264, 110, 40, '#f0f4f8', 9, 4.8);
  drawOutlinedBox(ctx, atX - 45, 272, 90, 22, '#244b6e', 5, 3.2);
  for (let wx = atX - 38; wx <= atX + 30; wx += 15) {
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(wx, 275, 9, 15);
  }
  ctx.beginPath();
  ctx.moveTo(atX - 45, 304);
  ctx.lineTo(atX + 45, 304);
  ctx.lineTo(atX + 22, 324);
  ctx.lineTo(atX - 22, 324);
  ctx.closePath();
  ctx.fillStyle = '#c4cdd9';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.stroke();

  // ==================== 3. ANKARA APARTMENTS, "06 KIZILAY" SIGN & SIDEWALK ====================
  const drawApartment = (x: number, y: number, w: number, h: number, wallCol: string, roofCol: string) => {
    drawOutlinedBox(ctx, x, y, w, h, wallCol, 4, 4.6);
    drawOutlinedBox(ctx, x - 4, y - 7, w + 8, 20, roofCol, 4, 4.2);
    const cols = 4;
    const rows = 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = x + 15 + c * ((w - 26) / cols);
        const wy = y + 22 + r * 31;
        const lit = (r + c) % 2 === 0;
        drawOutlinedBox(ctx, wx, wy, 22, 21, lit ? '#ffde7d' : '#2d445c', 3, 2.8);
      }
    }
  };
  drawApartment(-6, 488, 174, 138, '#de9c68', '#b03c2a');
  drawApartment(552, 492, 174, 134, '#d9c3a9', '#b84832');

  // Sidewalk promenade
  drawOutlinedBox(ctx, -6, 614, W + 12, 40, '#d4c8b2', 0, 4.6);

  // Left: EGO Bus Stop Shelter + Waving Student
  drawOutlinedBox(ctx, 16, 568, 96, 48, '#88c5e6', 5, 4.2);
  drawOutlinedBox(ctx, 12, 558, 104, 20, '#1554a6', 4, 4.2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '14px "DynaPuff", "Baloo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EGO DURAK', 64, 568);
  drawStreetCharacter(ctx, 142, 646, '#bd3a5e', '#38231c', true, false);

  // Right: Smiling Simit Vendor + Simit Cart
  drawStreetCharacter(ctx, 562, 646, '#f7f3e6', '#2e241f', false, true);
  drawOutlinedBox(ctx, 598, 574, 86, 48, '#c92a2a', 6, 4.2);
  drawOutlinedBox(ctx, 604, 578, 74, 24, '#c7ecfa', 4, 3.2);
  for (let sm = 616; sm <= 666; sm += 17) {
    ctx.beginPath();
    ctx.arc(sm, 590, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#cc7418';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sm, 590, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = '#c7ecfa';
    ctx.fill();
  }
  ctx.fillStyle = '#f4c01e';
  ctx.fillRect(601, 602, 80, 5);
  for (const wx of [618, 666]) {
    ctx.beginPath();
    ctx.arc(wx, 628, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#232836';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }

  // PROMINENT "06 KIZILAY ➔" MUNICIPAL STREET SIGN
  const sgX = 200;
  const sgY = 516;
  drawOutlinedBox(ctx, sgX + 26, sgY + 74, 12, 54, '#9faac0', 2, 4);
  drawOutlinedBox(ctx, sgX + 282, sgY + 74, 12, 54, '#9faac0', 2, 4);

  drawOutlinedBox(ctx, sgX, sgY, 320, 78, '#1554a6', 12, 5.2);
  roundRect(ctx, sgX + 9, sgY + 9, 302, 60, 7);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();

  drawOutlinedBox(ctx, sgX + 18, sgY + 17, 52, 44, '#f4b41a', 6, 3.6);
  ctx.fillStyle = INK;
  ctx.font = '27px "DynaPuff", "Baloo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('06', sgX + 44, sgY + 40);

  ctx.fillStyle = '#ffffff';
  ctx.font = '37px "DynaPuff", "Baloo 2", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KIZILAY', sgX + 86, sgY + 41);

  ctx.fillStyle = '#ffe047';
  ctx.beginPath();
  ctx.moveTo(sgX + 266, sgY + 34);
  ctx.lineTo(sgX + 284, sgY + 34);
  ctx.lineTo(sgX + 284, sgY + 25);
  ctx.lineTo(sgX + 300, sgY + 39);
  ctx.lineTo(sgX + 284, sgY + 53);
  ctx.lineTo(sgX + 284, sgY + 44);
  ctx.lineTo(sgX + 266, sgY + 44);
  ctx.closePath();
  ctx.fill();

  // ==================== 4. WIDE HERO BOULEVARD STAGE (100% ABOVE LOWER UI PANELS!) ====================
  const roadG = ctx.createLinearGradient(0, 654, 0, H);
  roadG.addColorStop(0, '#46526b');
  roadG.addColorStop(0.24, '#2c364d');
  roadG.addColorStop(0.6, '#1b2336');
  roadG.addColorStop(1, '#111726');
  ctx.fillStyle = roadG;
  ctx.fillRect(0, 654, W, H - 654);

  // Crisp boulevard road markings separating both hero vehicles cleanly!
  ctx.fillStyle = '#f2ead2';
  for (let i = 0; i < 6; i++) {
    const ly = 670 + i * 56;
    const lw = 8 + i * 1.4;
    ctx.fillRect(364 - lw / 2, ly, lw, 30);
  }

  // ==================== 5. LEFT HERO: BOLD, HIGH-CONTRAST YELLOW ANKARA TAXI (06 T) ====================
  // Kept strictly inside safe mobile horizontal bounds (x = 34..352) & completely ABOVE lower UI panels!
  const txX = 34;
  const txY = 668;

  // Warm subtle spotlight halo behind yellow taxi so it leaps off the twilight asphalt!
  const taxiRim = ctx.createRadialGradient(txX + 160, txY + 112, 24, txX + 160, txY + 112, 195);
  taxiRim.addColorStop(0, 'rgba(255, 224, 92, 0.42)');
  taxiRim.addColorStop(0.65, 'rgba(255, 198, 42, 0.14)');
  taxiRim.addColorStop(1, 'rgba(255, 198, 42, 0)');
  ctx.fillStyle = taxiRim;
  ctx.beginPath();
  ctx.ellipse(txX + 160, txY + 112, 195, 120, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm headlight beam glow ahead of taxi
  const hlGlow = ctx.createRadialGradient(txX + 324, txY + 118, 8, txX + 324, txY + 118, 72);
  hlGlow.addColorStop(0, 'rgba(255, 242, 148, 0.72)');
  hlGlow.addColorStop(1, 'rgba(255, 242, 148, 0)');
  ctx.fillStyle = hlGlow;
  ctx.beginPath();
  ctx.ellipse(txX + 324, txY + 118, 72, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  // Strong grounded tire shadow
  ctx.fillStyle = 'rgba(0,0,0,0.56)';
  ctx.beginPath();
  ctx.ellipse(txX + 160, txY + 172, 164, 23, 0, 0, Math.PI * 2);
  ctx.fill();

  // Prominent illuminated TAKSİ roof lightbox!
  drawOutlinedBox(ctx, txX + 98, txY - 29, 108, 34, '#fff078', 7, 5);
  ctx.fillStyle = INK;
  ctx.font = '22px "DynaPuff", "Baloo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAKSİ', txX + 152, txY - 11);

  // Larger, brighter Taxi cabin & deep blue-slate interior windshield
  drawOutlinedBox(ctx, txX + 40, txY + 3, 214, 74, '#ffca24', 19, 5.8);
  ctx.fillStyle = '#fff08a';
  roundRect(ctx, txX + 52, txY + 9, 190, 10, 5);
  ctx.fill();
  drawOutlinedBox(ctx, txX + 54, txY + 17, 186, 52, '#1f334a', 11, 4.4);

  // Expressive Illustrated Caricature Ankara Taxi Driver grinning & giving thumbs-up!
  drawOutlinedBox(ctx, txX + 122, txY + 46, 56, 26, '#222b3b', 6, 3.6);
  ctx.beginPath();
  ctx.arc(txX + 150, txY + 33, 19, 0, Math.PI * 2);
  ctx.fillStyle = '#f2bc91';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(txX + 150, txY + 23, 19, Math.PI, 0);
  ctx.fillStyle = '#1d2538';
  ctx.fill();
  ctx.stroke();
  drawOutlinedBox(ctx, txX + 131, txY + 21, 41, 6.5, '#ffca24', 3, 2.6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(txX + 143, txY + 32, 4.2, 0, Math.PI * 2);
  ctx.arc(txX + 157, txY + 32, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(txX + 144, txY + 32, 2.2, 0, Math.PI * 2);
  ctx.arc(txX + 158, txY + 32, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241b16';
  ctx.beginPath();
  ctx.ellipse(txX + 150, txY + 39.5, 16, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(txX + 142, txY + 43, 16, 4.2);
  drawOutlinedBox(ctx, txX + 190, txY + 40, 23, 17, '#f2bc91', 6, 3.4);
  drawOutlinedBox(ctx, txX + 205, txY + 26, 10, 18, '#f2bc91', 4, 3.2);

  // Vibrant golden-yellow taxi chassis with thick 6px comic outline!
  drawOutlinedBox(ctx, txX, txY + 64, 318, 96, '#ffca24', 20, 6);
  ctx.fillStyle = '#fff08a';
  roundRect(ctx, txX + 10, txY + 71, 298, 17, 7);
  ctx.fill();
  ctx.fillStyle = '#cc8a08';
  roundRect(ctx, txX + 8, txY + 136, 302, 17, 7);
  ctx.fill();

  // Unmistakable high-contrast black-and-white checkered taxi band!
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(txX + 14, txY + 96, 246, 20);
  for (let cx = txX + 14; cx < txX + 256; cx += 24) {
    ctx.fillStyle = INK;
    ctx.fillRect(cx, txY + 96, 12, 10);
    ctx.fillRect(cx + 12, txY + 106, 12, 10);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.strokeRect(txX + 14, txY + 96, 246, 20);

  // Bright headlight & crisp "06 T" Turkish license plate
  drawOutlinedBox(ctx, txX + 284, txY + 82, 28, 22, '#fff9c4', 6, 3.8);
  drawOutlinedBox(ctx, txX + 110, txY + 123, 96, 26, '#ffffff', 5, 3.8);
  ctx.fillStyle = '#1554a6';
  ctx.fillRect(txX + 112, txY + 125, 16, 22);
  ctx.fillStyle = INK;
  ctx.font = '18px "DynaPuff", "Baloo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('06 T', txX + 165, txY + 137);

  // Bold outlined taxi tires (completely visible above bottom buttons!)
  for (const wx of [txX + 70, txX + 246]) {
    ctx.beginPath();
    ctx.arc(wx, txY + 160, 31, 0, Math.PI * 2);
    ctx.fillStyle = '#1f2533';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wx, txY + 160, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#e4ecf5';
    ctx.fill();
    ctx.stroke();
  }

  // ==================== 6. RIGHT HERO: BALANCED EMERALD-GREEN TAG CAR ====================
  // Kept strictly inside safe mobile horizontal bounds (x = 376..684) & aligned on exact same road baseline!
  const tgX = 376;
  const tgY = 678;

  // Subtle vibrant emerald rim glow so the TAG vehicle balances the yellow taxi 1:1!
  const tagRim = ctx.createRadialGradient(tgX + 154, tgY + 104, 22, tgX + 154, tgY + 104, 185);
  tagRim.addColorStop(0, 'rgba(46, 219, 121, 0.36)');
  tagRim.addColorStop(0.65, 'rgba(26, 168, 86, 0.14)');
  tagRim.addColorStop(1, 'rgba(26, 168, 86, 0)');
  ctx.fillStyle = tagRim;
  ctx.beginPath();
  ctx.ellipse(tgX + 154, tgY + 104, 185, 115, 0, 0, Math.PI * 2);
  ctx.fill();

  // Headlight glow facing left toward boulevard center
  const tagHlGlow = ctx.createRadialGradient(tgX - 6, tgY + 110, 8, tgX - 6, tgY + 110, 64);
  tagHlGlow.addColorStop(0, 'rgba(180, 255, 212, 0.54)');
  tagHlGlow.addColorStop(1, 'rgba(180, 255, 212, 0)');
  ctx.fillStyle = tagHlGlow;
  ctx.beginPath();
  ctx.ellipse(tgX - 6, tgY + 110, 64, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.56)';
  ctx.beginPath();
  ctx.ellipse(tgX + 154, tgY + 160, 156, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Floating glowing emerald TAG badge above roof!
  drawOutlinedBox(ctx, tgX + 102, tgY - 34, 100, 30, '#1aa354', 15, 4.5);
  ctx.fillStyle = '#ffffff';
  ctx.font = '18px "DynaPuff", "Baloo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ TAG', tgX + 152, tgY - 18);

  // Cabin & expressive cool sunglassed TAG driver
  drawOutlinedBox(ctx, tgX + 44, tgY + 4, 206, 68, '#1fb862', 18, 5.5);
  ctx.fillStyle = '#6cf5a6';
  roundRect(ctx, tgX + 56, tgY + 10, 182, 9, 5);
  ctx.fill();
  drawOutlinedBox(ctx, tgX + 58, tgY + 18, 178, 46, '#1e3830', 10, 4.2);

  // Expressive TAG driver inside with dark sunglasses & confident grin!
  drawOutlinedBox(ctx, tgX + 110, tgY + 44, 50, 22, '#1c2638', 6, 3.2);
  ctx.beginPath();
  ctx.arc(tgX + 135, tgY + 34, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#f2be96';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.stroke();
  ctx.fillStyle = '#241c18';
  ctx.beginPath();
  ctx.arc(tgX + 135, tgY + 25, 17, Math.PI, 0);
  ctx.fill();
  drawOutlinedBox(ctx, tgX + 119, tgY + 28, 14, 9, '#141722', 2.5, 2.2);
  drawOutlinedBox(ctx, tgX + 137, tgY + 28, 14, 9, '#141722', 2.5, 2.2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(tgX + 135, tgY + 41, 6.5, 0.1 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Emerald-green TAG sedan body (balanced size & crisp contrast!)
  drawOutlinedBox(ctx, tgX, tgY + 60, 308, 92, '#1fb862', 18, 6);
  ctx.fillStyle = '#6cf5a6';
  roundRect(ctx, tgX + 10, tgY + 67, 288, 16, 6);
  ctx.fill();
  ctx.fillStyle = '#0f733b';
  roundRect(ctx, tgX + 8, tgY + 130, 292, 16, 6);
  ctx.fill();
  // Headlight facing left
  drawOutlinedBox(ctx, tgX + 6, tgY + 80, 26, 20, '#f2fff7', 5, 3.8);
  // Crisp high-contrast "06 TAG" door emblem!
  drawOutlinedBox(ctx, tgX + 94, tgY + 95, 114, 30, '#111622', 6, 3.8);
  ctx.fillStyle = '#7dffb3';
  ctx.font = '19px "DynaPuff", "Baloo 2", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('06 TAG', tgX + 151, tgY + 111);

  // Bold outlined TAG tires (aligned cleanly on same road baseline as taxi!)
  for (const wx of [tgX + 70, tgX + 238]) {
    ctx.beginPath();
    ctx.arc(wx, tgY + 150, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#1f2533';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wx, tgY + 150, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#e6f5ec';
    ctx.fill();
    ctx.stroke();
  }

  // Smooth dark twilight fade positioned CLEANLY BELOW both vehicles (only behind the 3 lower buttons!)
  const bottomFade = ctx.createLinearGradient(0, 882, 0, 978);
  bottomFade.addColorStop(0, 'rgba(15, 20, 34, 0)');
  bottomFade.addColorStop(1, 'rgba(15, 20, 34, 0.92)');
  ctx.fillStyle = bottomFade;
  ctx.fillRect(0, 882, W, H - 882);

  cachedAnkaraArtUrl = canvas.toDataURL('image/png');
  return cachedAnkaraArtUrl;
}
