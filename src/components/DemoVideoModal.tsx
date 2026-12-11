import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Play, Volume2, VolumeX, X } from 'lucide-react';

interface DemoVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGetStarted: () => void;
}

const TOTAL_DURATION = 30;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function typeSlice(text: string, progress: number): string {
  const count = Math.floor(text.length * clamp01(progress));
  return text.slice(0, count);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const safeW = Math.max(0, w);
  const safeH = Math.max(0, h);
  const safeR = Math.max(0, Math.min(r, safeW / 2, safeH / 2));

  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, safeW, safeH, safeR);
    return;
  }
  ctx.moveTo(x + safeR, y);
  ctx.lineTo(x + safeW - safeR, y);
  ctx.quadraticCurveTo(x + safeW, y, x + safeW, y + safeR);
  ctx.lineTo(x + safeW, y + safeH - safeR);
  ctx.quadraticCurveTo(x + safeW, y + safeH, x + safeW - safeR, y + safeH);
  ctx.lineTo(x + safeR, y + safeH);
  ctx.quadraticCurveTo(x, y + safeH, x, y + safeH - safeR);
  ctx.lineTo(x, y + safeR);
  ctx.quadraticCurveTo(x, y, x + safeR, y);
  ctx.closePath();
}

function drawCursor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  clickProgress: number
) {
  if (clickProgress > 0 && clickProgress < 1) {
    const rippleRadius = 10 + clickProgress * 32;
    ctx.save();
    ctx.strokeStyle = `rgba(13, 122, 111, ${(1 - clickProgress) * 0.8})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, rippleRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 26);
  ctx.lineTo(7, 20);
  ctx.lineTo(13, 32);
  ctx.lineTo(18, 29);
  ctx.lineTo(12, 17);
  ctx.lineTo(22, 17);
  ctx.closePath();
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  ctx.restore();
}

function renderWalkthroughFrame(ctx: CanvasRenderingContext2D, timeSec: number) {
  const W = 1280;
  const H = 720;

  // Clean outer backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#EDF4F2');
  bgGrad.addColorStop(1, '#DFEBE8');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Full-visibility app browser frame (tight margin so mobile stays large & legible)
  const fx = 24;
  const fy = 18;
  const fw = 1232;
  const fh = 684;

  ctx.save();
  ctx.shadowColor = 'rgba(15, 23, 42, 0.12)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, fx, fy, fw, fh, 18);
  ctx.fillStyle = '#F7F9FA';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, fx, fy, fw, fh, 18);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  drawRoundedRect(ctx, fx, fy, fw, fh, 18);
  ctx.clip();

  // Top app header bar inside video
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(fx, fy, fw, 74);
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(fx, fy + 74, fw, 2);

  const chapterIndex = Math.min(4, Math.floor(timeSec / 6));
  const localT = timeSec - chapterIndex * 6; // 0..6

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Apex Care Pharmacy', fx + 32, fy + 46);

  const navLabels =
    chapterIndex === 3
      ? ['Medicines', 'All Inventory', 'Categories', 'Owner Login']
      : ['Stock Inventory', 'Add Medicine', 'Sales & Reports', 'Store Profile'];

  ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
  let navX = fx + 365;
  navLabels.forEach((lbl, idx) => {
    const active =
      (chapterIndex === 1 && idx === 1) ||
      (chapterIndex === 2 && idx === 0) ||
      (chapterIndex === 3 && idx === 1) ||
      (chapterIndex === 4 && idx === 2);
    ctx.fillStyle = active ? '#0D7A6F' : '#64748B';
    ctx.fillText(lbl, navX, fy + 45);
    if (active) {
      ctx.fillStyle = '#0D7A6F';
      ctx.fillRect(navX, fy + 53, ctx.measureText(lbl).width, 3);
    }
    navX += 206;
  });

  const cx = fx + 36;
  const cy = fy + 102;
  const cw = fw - 72;

  // SCENE 1: Store Signup & Login (0..6s)
  if (chapterIndex === 0) {
    const enter = easeOutCubic(localT / 0.55);

    ctx.save();
    ctx.globalAlpha = enter;
    ctx.fillStyle = '#0D7A6F';
    ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('MEDICAL STORE SAAS', cx, cy + 44);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 44px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Create your private', cx, cy + 104);
    ctx.fillText('pharmacy console.', cx, cy + 158);

    ctx.fillStyle = '#334155';
    ctx.font = '500 22px "DM Sans", system-ui, sans-serif';
    ctx.fillText('• Fast store owner signup', cx, cy + 232);
    ctx.fillText('• Track shelves, stock & bills', cx, cy + 276);
    ctx.fillText('• Export Excel sales reports', cx, cy + 320);

    // Right Signup card (large high-contrast fields for mobile readability)
    const cardX = cx + 490;
    const cardY = cy + 6;
    const cardW = cw - 490;
    const cardH = 544;

    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Tabs
    drawRoundedRect(ctx, cardX + 24, cardY + 22, cardW - 48, 50, 10);
    ctx.fillStyle = '#F1F5F9';
    ctx.fill();
    drawRoundedRect(ctx, cardX + 28, cardY + 26, (cardW - 56) / 2, 42, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Create Account', cardX + 94, cardY + 53);
    ctx.fillStyle = '#64748B';
    ctx.fillText('Owner Login', cardX + 412, cardY + 53);

    const fields = [
      {
        label: 'Owner Name *',
        val: typeSlice('Rahul Sharma', (localT - 0.5) / 1.0),
        x: 24,
        y: 102,
        w: 294,
      },
      {
        label: 'Store Name *',
        val: typeSlice('Apex Care Pharmacy', (localT - 1.2) / 1.0),
        x: 342,
        y: 102,
        w: 294,
      },
      {
        label: 'Email Address *',
        val: typeSlice('rahul@apexcare.in', (localT - 2.0) / 1.0),
        x: 24,
        y: 204,
        w: 294,
      },
      {
        label: 'Password *',
        val: typeSlice('••••••••••', (localT - 2.6) / 0.8),
        x: 342,
        y: 204,
        w: 294,
      },
      {
        label: 'Mobile & Address (Optional)',
        val: typeSlice('+91 98765 43210 · MG Road', (localT - 3.2) / 0.9),
        x: 24,
        y: 306,
        w: 612,
      },
    ];

    fields.forEach((f) => {
      ctx.fillStyle = '#334155';
      ctx.font = '600 16px "DM Sans", system-ui, sans-serif';
      ctx.fillText(f.label, cardX + f.x, cardY + f.y);

      drawRoundedRect(ctx, cardX + f.x, cardY + f.y + 10, f.w, 50, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = f.val.length > 0 ? '#0D7A6F' : '#CBD5E1';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '600 19px "DM Sans", system-ui, sans-serif';
      ctx.fillText(f.val, cardX + f.x + 14, cardY + f.y + 42);
    });

    const clicked = localT >= 4.6;
    drawRoundedRect(ctx, cardX + 24, cardY + 402, cardW - 48, 56, 12);
    ctx.fillStyle = clicked ? '#0A6259' : '#0D7A6F';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 20px "DM Sans", system-ui, sans-serif';
    ctx.fillText(
      clicked ? '✓ Account Created — Opening Store...' : 'Create Store Account',
      cardX + (clicked ? 148 : 226),
      cardY + 437
    );

    if (clicked) {
      drawRoundedRect(ctx, cardX + 24, cardY + 474, cardW - 48, 48, 10);
      ctx.fillStyle = '#ECFDF5';
      ctx.fill();
      ctx.fillStyle = '#15803D';
      ctx.font = '700 17px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Authenticated dashboard ready', cardX + 206, cardY + 504);
    }

    const curX = localT < 4.0 ? cardX + 420 : cardX + 330;
    const curY = localT < 4.0 ? cardY + 340 : cardY + 432;
    const clickP = localT >= 4.5 && localT <= 5.3 ? (localT - 4.5) / 0.8 : 0;
    drawCursor(ctx, curX, curY, clickP);
    ctx.restore();
  }

  // SCENE 2: Add Medicine, Custom Pack Size & Shelf Row (6..12s)
  else if (chapterIndex === 1) {
    drawRoundedRect(ctx, cx, cy + 6, 560, 544, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Add Medicine to Stock', cx + 26, cy + 50);

    const medName = typeSlice('Amoxycillin Syrup', (localT - 0.3) / 0.9);
    const catName = localT > 1.3 ? 'Pediatric Care' : 'Antibiotics';
    const formName = 'Syrup (Bottle)';
    const packVal = typeSlice('200ml', (localT - 2.0) / 0.8);
    const shelfVal = typeSlice('Row B-4 · Rack 2', (localT - 2.7) / 0.9);
    const discVal = typeSlice('10%', (localT - 3.3) / 0.5);

    const drawBox = (
      bx: number,
      by: number,
      bw: number,
      lbl: string,
      val: string,
      activeBorder = false
    ) => {
      ctx.fillStyle = '#334155';
      ctx.font = '600 16px "DM Sans", system-ui, sans-serif';
      ctx.fillText(lbl, bx, by);
      drawRoundedRect(ctx, bx, by + 10, bw, 46, 10);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = activeBorder ? '#0D7A6F' : '#CBD5E1';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 19px "DM Sans", system-ui, sans-serif';
      ctx.fillText(val, bx + 14, by + 40);
    };

    drawBox(cx + 26, cy + 92, 508, 'Medicine Name *', medName, medName.length > 0);
    drawBox(cx + 26, cy + 178, 508, 'Category (or + Add New)', catName, localT > 1.3);
    drawBox(cx + 26, cy + 264, 246, 'Product Form', formName, true);
    drawBox(cx + 288, cy + 264, 246, 'Pack / Size', packVal || '100ml', localT > 2.0);
    drawBox(cx + 26, cy + 354, 326, 'Row / Shelf Location', shelfVal, shelfVal.length > 0);
    drawBox(cx + 368, cy + 354, 166, 'Discount %', discVal, discVal.length > 0);

    const added = localT >= 4.4;
    drawRoundedRect(ctx, cx + 26, cy + 462, 508, 54, 12);
    ctx.fillStyle = added ? '#0A6259' : '#0D7A6F';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 19px "DM Sans", system-ui, sans-serif';
    ctx.fillText(
      added ? '✓ Saved to Live Stock' : '+ Add Medicine to Stock',
      cx + (added ? 176 : 162),
      cy + 496
    );

    const rx = cx + 586;
    const rw = cw - 586;
    drawRoundedRect(ctx, rx, cy + 6, rw, 544, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Live Shelf Inventory', rx + 28, cy + 50);

    drawRoundedRect(ctx, rx + 28, cy + 84, rw - 56, 114, 12);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 21px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Paracetamol 650mg', rx + 46, cy + 122);
    ctx.fillStyle = '#475569';
    ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Shelf: Row A-1  ·  38 units  ·  ₹34.00', rx + 46, cy + 162);

    if (added) {
      const pop = easeOutCubic((localT - 4.4) / 0.5);
      ctx.save();
      ctx.globalAlpha = pop;
      drawRoundedRect(ctx, rx + 28, cy + 220, rw - 56, 148, 12);
      ctx.fillStyle = '#F0F9F7';
      ctx.fill();
      ctx.strokeStyle = '#0D7A6F';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 24px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Amoxycillin Syrup', rx + 46, cy + 264);
      ctx.fillStyle = '#0D7A6F';
      ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Syrup (Bottle) · 200ml  ·  Row B-4', rx + 46, cy + 302);
      ctx.fillStyle = '#15803D';
      ctx.font = '700 20px "IBM Plex Mono", monospace';
      ctx.fillText('25 units  ·  ₹135.00 (10% off)', rx + 46, cy + 340);
      ctx.restore();
    }

    const curX = localT < 3.9 ? cx + 410 : cx + 280;
    const curY = localT < 3.9 ? cy + 300 : cy + 488;
    const clickP = localT >= 4.3 && localT <= 5.0 ? (localT - 4.3) / 0.7 : 0;
    drawCursor(ctx, curX, curY, clickP);
  }

  // SCENE 3: Live Stock & Counter Billing Receipt (12..18s)
  else if (chapterIndex === 2) {
    drawRoundedRect(ctx, cx, cy + 6, 650, 544, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Counter Stock & Quick Sale', cx + 26, cy + 50);

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(cx + 2, cy + 76, 646, 44);
    ctx.fillStyle = '#475569';
    ctx.font = '700 15px "DM Sans", system-ui, sans-serif';
    ctx.fillText('MEDICINE & SHELF', cx + 26, cy + 104);
    ctx.fillText('STOCK', cx + 380, cy + 104);
    ctx.fillText('SELL', cx + 528, cy + 104);

    const soldDone = localT >= 3.6;
    const rows = [
      {
        name: 'Amoxycillin Syrup',
        sub: '200ml · Shelf Row B-4',
        qty: soldDone ? 23 : 25,
        highlight: true,
      },
      {
        name: 'Paracetamol 650mg',
        sub: '15 Tabs · Shelf Row A-1',
        qty: 38,
        highlight: false,
      },
      {
        name: 'Cetirizine 10mg',
        sub: '10 Tabs · Shelf Row C-2',
        qty: 42,
        highlight: false,
      },
    ];

    rows.forEach((r, i) => {
      const ry = cy + 136 + i * 118;
      if (r.highlight) {
        drawRoundedRect(ctx, cx + 16, ry, 618, 98, 12);
        ctx.fillStyle = '#F0F9F7';
        ctx.fill();
      }
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 21px "DM Sans", system-ui, sans-serif';
      ctx.fillText(r.name, cx + 28, ry + 38);
      ctx.fillStyle = '#475569';
      ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
      ctx.fillText(r.sub, cx + 28, ry + 70);

      ctx.fillStyle = '#15803D';
      ctx.font = '700 24px "IBM Plex Mono", monospace';
      ctx.fillText(`${r.qty}`, cx + 388, ry + 56);

      drawRoundedRect(ctx, cx + 516, ry + 24, 92, 46, 10);
      ctx.fillStyle = r.highlight ? '#0D7A6F' : '#E2E8F0';
      ctx.fill();
      ctx.fillStyle = r.highlight ? '#FFFFFF' : '#334155';
      ctx.font = '700 17px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Sell', cx + 547, ry + 53);
    });

    const mx = cx + 676;
    const mw = cw - 676;
    drawRoundedRect(ctx, mx, cy + 6, mw, 544, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = soldDone ? '#0D7A6F' : '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (!soldDone) {
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('Record Counter Sale', mx + 28, cy + 50);
      ctx.fillStyle = '#475569';
      ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Amoxycillin Syrup · 200ml', mx + 28, cy + 82);

      ctx.fillStyle = '#334155';
      ctx.font = '600 16px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Quantity Sold', mx + 28, cy + 132);
      drawRoundedRect(ctx, mx + 28, cy + 144, mw - 56, 50, 10);
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 22px "IBM Plex Mono", monospace';
      ctx.fillText('2 units', mx + 44, cy + 177);

      ctx.fillStyle = '#334155';
      ctx.font = '600 16px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Payment Method', mx + 28, cy + 230);
      ['Cash', 'UPI', 'Card'].forEach((pm, idx) => {
        const px = mx + 28 + idx * 144;
        drawRoundedRect(ctx, px, cy + 244, 132, 48, 10);
        ctx.fillStyle = pm === 'UPI' ? '#0D7A6F' : '#F8FAFC';
        ctx.fill();
        ctx.strokeStyle = pm === 'UPI' ? '#0D7A6F' : '#CBD5E1';
        ctx.stroke();
        ctx.fillStyle = pm === 'UPI' ? '#FFFFFF' : '#334155';
        ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
        ctx.fillText(pm, px + 48, cy + 275);
      });

      drawRoundedRect(ctx, mx + 28, cy + 324, mw - 56, 86, 12);
      ctx.fillStyle = '#F8FAFC';
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.font = '600 16px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Total Amount (2 × ₹135)', mx + 44, cy + 356);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 30px "IBM Plex Mono", monospace';
      ctx.fillText('₹270.00', mx + 44, cy + 394);

      drawRoundedRect(ctx, mx + 28, cy + 444, mw - 56, 56, 12);
      ctx.fillStyle = '#0D7A6F';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 19px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Complete Sale & Print Bill', mx + 106, cy + 479);
    } else {
      const pop = easeOutCubic((localT - 3.6) / 0.5);
      ctx.save();
      ctx.globalAlpha = pop;
      ctx.fillStyle = '#0D7A6F';
      ctx.font = '700 17px "DM Sans", system-ui, sans-serif';
      ctx.fillText('COUNTER RECEIPT', mx + 28, cy + 52);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('Apex Care Pharmacy', mx + 28, cy + 92);
      ctx.fillStyle = '#475569';
      ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Bill #CW-1048 · Paid via UPI', mx + 28, cy + 126);

      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(mx + 28, cy + 152, mw - 56, 2);

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 21px "DM Sans", system-ui, sans-serif';
      ctx.fillText('Amoxycillin Syrup (200ml)', mx + 28, cy + 202);
      ctx.fillStyle = '#475569';
      ctx.font = '600 20px "IBM Plex Mono", monospace';
      ctx.fillText('2 × ₹135.00      ₹270.00', mx + 28, cy + 242);

      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(mx + 28, cy + 276, mw - 56, 2);

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 30px "IBM Plex Mono", monospace';
      ctx.fillText('Total: ₹270.00', mx + 28, cy + 332);

      drawRoundedRect(ctx, mx + 28, cy + 382, mw - 56, 62, 12);
      ctx.fillStyle = '#ECFDF5';
      ctx.fill();
      ctx.fillStyle = '#15803D';
      ctx.font = '700 18px "DM Sans", system-ui, sans-serif';
      ctx.fillText('✓ Stock updated: 25 → 23 units', mx + 64, cy + 419);
      ctx.restore();
    }

    const curX = localT < 1.8 ? cx + 562 : mx + 225;
    const curY = localT < 1.8 ? cy + 184 : cy + 472;
    const clickP = localT >= 3.3 && localT <= 4.1 ? (localT - 3.3) / 0.8 : 0;
    drawCursor(ctx, curX, curY, clickP);
  }

  // SCENE 4: Public Storefront & Full Catalog Directory (18..24s)
  else if (chapterIndex === 3) {
    drawRoundedRect(ctx, cx, cy + 6, cw, 150, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Live Medicine Search & Full Catalog', cx + 30, cy + 54);

    const searchWord = typeSlice('Amoxycillin', (localT - 0.5) / 1.2);
    drawRoundedRect(ctx, cx + 30, cy + 78, 760, 56, 10);
    ctx.fillStyle = '#F8FAFC';
    ctx.fill();
    ctx.strokeStyle = '#0D7A6F';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 21px "DM Sans", system-ui, sans-serif';
    ctx.fillText(
      searchWord || 'Search medicine name or salt...',
      cx + 48,
      cy + 114
    );

    drawRoundedRect(ctx, cx + 812, cy + 78, cw - 842, 56, 10);
    ctx.fillStyle = '#0D7A6F';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 19px "DM Sans", system-ui, sans-serif';
    ctx.fillText('View All Medicines →', cx + 876, cy + 113);

    // 2 wide bold cards for crystal-clear mobile readability
    const cards = [
      {
        title: 'Amoxycillin Syrup',
        form: 'Syrup (Bottle) · 200ml',
        cat: 'Pediatric Care',
        stock: '23 units available',
        price: '₹135.00',
        match: true,
      },
      {
        title: 'Paracetamol 650mg',
        form: 'Tablet / Strip · 15 Tablets',
        cat: 'Pain & Fever',
        stock: '38 units available',
        price: '₹34.00',
        match: localT < 1.2,
      },
    ];

    cards.forEach((c, idx) => {
      const cardW = (cw - 28) / 2;
      const cardX = cx + idx * (cardW + 28);
      const cardY = cy + 182;
      ctx.save();
      ctx.globalAlpha = c.match ? 1 : 0.35;
      drawRoundedRect(ctx, cardX, cardY, cardW, 366, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = c.match && localT >= 1.2 ? '#0D7A6F' : '#CBD5E1';
      ctx.lineWidth = c.match && localT >= 1.2 ? 2.5 : 1.5;
      ctx.stroke();

      ctx.fillStyle = '#0D7A6F';
      ctx.font = '600 17px "DM Sans", system-ui, sans-serif';
      ctx.fillText(c.cat, cardX + 30, cardY + 48);

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(c.title, cardX + 30, cardY + 94);

      ctx.fillStyle = '#475569';
      ctx.font = '500 19px "DM Sans", system-ui, sans-serif';
      ctx.fillText(c.form, cardX + 30, cardY + 134);

      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(cardX + 30, cardY + 168, cardW - 60, 2);

      ctx.fillStyle = '#15803D';
      ctx.font = '700 19px "DM Sans", system-ui, sans-serif';
      ctx.fillText(c.stock, cardX + 30, cardY + 218);

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 36px "IBM Plex Mono", monospace';
      ctx.fillText(c.price, cardX + 30, cardY + 280);

      ctx.fillStyle = '#64748B';
      ctx.font = '500 16px "DM Sans", system-ui, sans-serif';
      ctx.fillText('12 items on home · Full directory available', cardX + 30, cardY + 332);
      ctx.restore();
    });

    const curX = localT < 2.8 ? cx + 260 : cx + 960;
    const curY = cy + 106;
    const clickP = localT >= 3.2 && localT <= 4.0 ? (localT - 3.2) / 0.8 : 0;
    drawCursor(ctx, curX, curY, clickP);
  }

  // SCENE 5: Sales Analytics & Excel (.csv) Export (24..30s)
  else {
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Sales & Revenue Reports', cx, cy + 40);

    ['7 Days', '1 Month', '3 Months'].forEach((lbl, idx) => {
      const bx = cx + 410 + idx * 124;
      drawRoundedRect(ctx, bx, cy + 8, 112, 42, 10);
      ctx.fillStyle = idx === 0 ? '#0D7A6F' : '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();
      ctx.fillStyle = idx === 0 ? '#FFFFFF' : '#334155';
      ctx.font = '700 16px "DM Sans", system-ui, sans-serif';
      ctx.fillText(lbl, bx + 22, cy + 35);
    });

    const exported = localT >= 4.0;
    drawRoundedRect(ctx, cx + cw - 270, cy + 6, 270, 46, 10);
    ctx.fillStyle = exported ? '#15803D' : '#0D7A6F';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 17px "DM Sans", system-ui, sans-serif';
    ctx.fillText(
      exported ? '✓ Exported Excel (.csv)' : 'Export to Excel (.csv)',
      cx + cw - 236,
      cy + 35
    );

    const kpis = [
      { label: '7-Day Revenue', value: '₹18,450.00' },
      { label: 'Units Dispensed', value: '142 units' },
      { label: 'Counter Receipts', value: '48 bills' },
    ];
    const kpiW = (cw - 40) / 3;
    kpis.forEach((k, idx) => {
      const kx = cx + idx * (kpiW + 20);
      drawRoundedRect(ctx, kx, cy + 74, kpiW, 118, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = '600 17px "DM Sans", system-ui, sans-serif';
      ctx.fillText(k.label, kx + 26, cy + 112);
      ctx.fillStyle = '#0F172A';
      ctx.font = '700 32px "IBM Plex Mono", monospace';
      ctx.fillText(k.value, kx + 26, cy + 160);
    });

    drawRoundedRect(ctx, cx, cy + 212, cw, 336, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('Daily Sales Visualization', cx + 30, cy + 254);

    const bars = [
      { day: 'Mon', h: 106 },
      { day: 'Tue', h: 140 },
      { day: 'Wed', h: 122 },
      { day: 'Thu', h: 180 },
      { day: 'Fri', h: 162 },
      { day: 'Sat', h: 212 },
      { day: 'Sun', h: 170 },
    ];
    const barGrow = easeOutCubic(localT / 1.4);
    bars.forEach((b, idx) => {
      const bx = cx + 72 + idx * 152;
      const baseLine = cy + 498;
      const curH = b.h * barGrow;
      drawRoundedRect(ctx, bx, baseLine - curH, 76, curH, 8);
      ctx.fillStyle = idx === 5 ? '#0D7A6F' : '#5EA89F';
      ctx.fill();

      ctx.fillStyle = '#475569';
      ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
      ctx.fillText(b.day, bx + 18, baseLine + 30);
    });

    if (exported) {
      drawRoundedRect(ctx, cx + cw - 410, cy + 228, 380, 48, 10);
      ctx.fillStyle = '#ECFDF5';
      ctx.fill();
      ctx.strokeStyle = '#86EFAC';
      ctx.stroke();
      ctx.fillStyle = '#15803D';
      ctx.font = '700 17px "DM Sans", system-ui, sans-serif';
      ctx.fillText('✓ sales-report-7days.csv downloaded', cx + cw - 380, cy + 258);
    }

    const curX = localT < 2.5 ? cx + 465 : cx + cw - 135;
    const curY = cy + 29;
    const clickP = localT >= 3.8 && localT <= 4.6 ? (localT - 3.8) / 0.8 : 0;
    drawCursor(ctx, curX, curY, clickP);
  }

  ctx.restore();
}

/**
 * Royalty-free, self-contained Web Audio ambient groove (Cmaj9 -> Am9 -> Fmaj7 -> G6)
 * so the walkthrough video plays with pleasant background music without external URLs.
 */
class AmbientDemoSoundtrack {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private timerId: number | null = null;
  private step = 0;

  private readonly chords = [
    { bass: 130.81, arp: [261.63, 329.63, 392.0, 493.88, 587.33, 493.88, 392.0, 329.63] }, // Cmaj9
    { bass: 110.0, arp: [220.0, 261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 261.63] },  // Am9
    { bass: 87.31, arp: [174.61, 220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 220.0] },   // Fmaj7
    { bass: 98.0, arp: [196.0, 246.94, 293.66, 329.63, 392.0, 329.63, 293.66, 246.94] },   // G6
  ];

  start(muted: boolean) {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.filter = this.ctx.createBiquadFilter();
        this.filter.type = 'lowpass';
        this.filter.frequency.value = 1450;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = muted ? 0 : 0.14;

        this.filter.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }

      if (this.timerId === null) {
        this.playBeat();
        this.timerId = window.setInterval(() => this.playBeat(), 285);
      }
    } catch {
      // Ignore Web Audio restriction errors so visual playback continues smoothly
    }
  }

  setMuted(muted: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.14, now, 0.04);
    if (!muted && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private playBeat() {
    if (!this.ctx || !this.filter || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const chordIdx = Math.floor(this.step / 8) % this.chords.length;
    const noteIdx = this.step % 8;
    const chord = this.chords[chordIdx];

    // Warm root pad on beat 0 & 4
    if (noteIdx === 0 || noteIdx === 4) {
      const padOsc = this.ctx.createOscillator();
      const padGain = this.ctx.createGain();
      padOsc.type = 'sine';
      padOsc.frequency.setValueAtTime(chord.bass, now);
      padGain.gain.setValueAtTime(0.001, now);
      padGain.gain.linearRampToValueAtTime(0.22, now + 0.08);
      padGain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
      padOsc.connect(padGain);
      padGain.connect(this.filter);
      padOsc.start(now);
      padOsc.stop(now + 1.15);
    }

    // Soft electric-marimba arpeggio
    const arpOsc = this.ctx.createOscillator();
    const arpGain = this.ctx.createGain();
    arpOsc.type = 'triangle';
    arpOsc.frequency.setValueAtTime(chord.arp[noteIdx], now);
    arpGain.gain.setValueAtTime(0.001, now);
    arpGain.gain.linearRampToValueAtTime(0.16, now + 0.015);
    arpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    arpOsc.connect(arpGain);
    arpGain.connect(this.filter);
    arpOsc.start(now);
    arpOsc.stop(now + 0.36);

    this.step = (this.step + 1) % (this.chords.length * 8);
  }

  stop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.filter = null;
    }
    this.step = 0;
  }
}

export const DemoVideoModal: React.FC<DemoVideoModalProps> = ({
  isOpen,
  onClose,
  onGetStarted,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const soundtrackRef = useRef<AmbientDemoSoundtrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);

  const timeRef = useRef(0);
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) {
      soundtrackRef.current?.stop();
      soundtrackRef.current = null;
      return;
    }
    timeRef.current = 0;
    lastTickRef.current = null;
    setIsPlaying(true);

    const player = new AmbientDemoSoundtrack();
    soundtrackRef.current = player;
    player.start(isMuted);

    return () => {
      player.stop();
      soundtrackRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    soundtrackRef.current?.setMuted(!isPlaying || isMuted);
  }, [isPlaying, isMuted]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      renderWalkthroughFrame(ctx, timeRef.current);
    };

    const tick = (now: number) => {
      if (isPlaying) {
        if (lastTickRef.current !== null) {
          const dt = (now - lastTickRef.current) / 1000;
          const next = timeRef.current + dt;
          timeRef.current = next >= TOTAL_DURATION ? next % TOTAL_DURATION : next;
        }
        lastTickRef.current = now;
      } else {
        lastTickRef.current = null;
      }

      draw();
      rafId = requestAnimationFrame(tick);
    };

    draw();
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, isPlaying]);

  if (!isOpen) return null;

  const handleTogglePlay = () => {
    soundtrackRef.current?.start(isMuted);
    setIsPlaying((prev) => !prev);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-video-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden my-auto"
        onClick={(e) => {
          e.stopPropagation();
          if (isPlaying && !isMuted) {
            soundtrackRef.current?.start(false);
          }
        }}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="demo-video-title"
              className="text-sm sm:text-lg font-bold text-slate-900 truncate"
            >
              How CareWell Medicals Works
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundtrackRef.current?.start(!isMuted);
                setIsMuted((prev) => !prev);
              }}
              aria-label={isMuted ? 'Unmute background music' : 'Mute background music'}
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-5 h-5" />
              ) : (
                <Volume2 className="w-5 h-5 text-[#0D7A6F]" />
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close demo video"
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 16:9 HD Walkthrough Video Surface (continuous loop) */}
        <div className="relative bg-slate-950">
          <canvas
            ref={canvasRef}
            width={1280}
            height={720}
            onClick={handleTogglePlay}
            aria-label="Product walkthrough video player"
            className="w-full aspect-video block cursor-pointer"
          />

          {!isPlaying && (
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label="Play demo video"
              className="absolute inset-0 flex items-center justify-center bg-slate-900/25 transition-opacity cursor-pointer"
            >
              <span className="w-16 h-16 rounded-full bg-[#0D7A6F] text-white shadow-lg flex items-center justify-center hover:bg-[#0A6259] transition-colors">
                <Play className="w-7 h-7 ml-0.5" />
              </span>
            </button>
          )}
        </div>

        {/* Footer Login CTA */}
        <div className="px-4 sm:px-6 py-3.5 bg-white border-t border-slate-200 flex items-center justify-end sm:justify-between gap-3">
          <p className="hidden sm:block text-xs text-slate-500">
            Ready to manage your medical store? Sign in or register in under 30 seconds.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onGetStarted();
            }}
            className="w-full sm:w-auto px-4 py-2.5 sm:py-2 bg-[#0D7A6F] hover:bg-[#0A6259] text-white text-sm font-medium rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span>Owner Login / Get Started</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
