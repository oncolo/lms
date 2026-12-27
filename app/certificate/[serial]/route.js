import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QR from 'qrcode';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { all, get } from '@/lib/db';

export const dynamic = 'force-dynamic';

const W = 842; // A4 Landscape
const H = 595;

// Royal Blue + Navy + Gold Prestige Palette
const NAVY = rgb(0.043, 0.110, 0.278);       // #0B1C47
const ROYAL = rgb(0.082, 0.275, 0.722);      // #1546B8
const BLUE_SOFT = rgb(0.922, 0.949, 0.988);  // #EBF2FC
const GOLD = rgb(0.796, 0.635, 0.184);       // #CBA22F
const GOLD_LIGHT = rgb(0.925, 0.847, 0.608); // #ECD89B
const GOLD_DARK = rgb(0.604, 0.459, 0.094);  // #9A7518
const IVORY = rgb(0.992, 0.992, 0.984);      // #FDFDFB
const WHITE = rgb(1, 1, 1);
const INK = rgb(0.075, 0.110, 0.200);
const MUTED = rgb(0.380, 0.435, 0.525);
const BORDER_SOFT = rgb(0.843, 0.875, 0.925);

function safe(t) {
  return String(t || '').replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim();
}

function drawCornerOrnament(page, x, y, dx, dy) {
  // Architectural gold bracket corner
  page.drawLine({ start: { x, y }, end: { x: x + dx * 28, y }, thickness: 2.2, color: GOLD });
  page.drawLine({ start: { x, y }, end: { x, y: y + dy * 28 }, thickness: 2.2, color: GOLD });
  page.drawLine({
    start: { x: x + dx * 6, y: y + dy * 6 },
    end: { x: x + dx * 20, y: y + dy * 6 },
    thickness: 0.9,
    color: GOLD_DARK,
  });
  page.drawLine({
    start: { x: x + dx * 6, y: y + dy * 6 },
    end: { x: x + dx * 6, y: y + dy * 20 },
    thickness: 0.9,
    color: GOLD_DARK,
  });
  page.drawRectangle({ x: x + dx * 1.5 - 2, y: y + dy * 1.5 - 2, width: 4, height: 4, color: ROYAL });
}

export async function GET(_, { params }) {
  try {
    const rawSerial = (await params).serial;
    const serial = decodeURIComponent(String(rawSerial || '')).trim().toUpperCase();
    if (!serial) return new Response('Invalid certificate serial', { status: 400 });

    const c = (await all('cert', { serial }))[0];
    if (!c) return new Response('Certificate not found', { status: 404 });
    if (c.revoked) return new Response('This certificate has been revoked.', { status: 410 });

    const [course, holder] = await Promise.all([get('course', c.course), get('user', c.uid)]);
    if (!course || !holder) return new Response('Certificate holder or course not found', { status: 404 });

    const doc = await PDFDocument.create();
    doc.setTitle(`Certificate ${c.serial}`);
    doc.setAuthor('Universal Training & Business Consultancy Service Company');

    const page = doc.addPage([W, H]);

    // Prestige serif + clean sans pairing
    const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);
    const serifReg = await doc.embedFont(StandardFonts.TimesRoman);
    const serifItalic = await doc.embedFont(StandardFonts.TimesRomanItalic);
    const sansBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const sansReg = await doc.embedFont(StandardFonts.Helvetica);

    const cx = (text, size, font = sansBold) => (W - font.widthOfTextAtSize(safe(text), size)) / 2;

    // ── Outer Parchment Background ───────────────────────────────────────────
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: NAVY });
    page.drawRectangle({ x: 10, y: 10, width: W - 20, height: H - 20, color: WHITE });
    page.drawRectangle({ x: 16, y: 16, width: W - 32, height: H - 32, color: IVORY, borderColor: GOLD, borderWidth: 2 });
    page.drawRectangle({ x: 24, y: 24, width: W - 48, height: H - 48, borderColor: ROYAL, borderWidth: 0.9 });
    page.drawRectangle({ x: 28, y: 28, width: W - 56, height: H - 56, borderColor: GOLD_LIGHT, borderWidth: 0.8 });

    // Corner ornaments inside inner frame
    drawCornerOrnament(page, 34, H - 34, 1, -1);
    drawCornerOrnament(page, W - 34, H - 34, -1, -1);
    drawCornerOrnament(page, 34, 34, 1, 1);
    drawCornerOrnament(page, W - 34, 34, -1, 1);

    // Subtle decorative geometric top band
    page.drawRectangle({ x: 16, y: H - 104, width: W - 32, height: 88, color: NAVY });
    page.drawRectangle({ x: 16, y: H - 108, width: W - 32, height: 4, color: GOLD });
    page.drawRectangle({ x: 16, y: H - 110, width: W - 32, height: 1.5, color: ROYAL });

    // Subtle watermark behind body
    page.drawCircle({ x: W / 2, y: H / 2 - 20, size: 125, color: BLUE_SOFT, opacity: 0.42 });
    page.drawCircle({ x: W / 2, y: H / 2 - 20, size: 112, borderColor: GOLD_LIGHT, borderWidth: 1, opacity: 0.45 });

    // ── Header with Official Company Logo ────────────────────────────────────
    const logoPath = resolve('public/images/universal-lms-logo.png');
    let logoDrawn = false;
    if (existsSync(logoPath)) {
      try {
        const logoBytes = readFileSync(logoPath);
        const logoImg = await doc.embedPng(logoBytes);
        const maxH = 54;
        const maxW = 110;
        const scale = Math.min(maxW / logoImg.width, maxH / logoImg.height);
        const lw = logoImg.width * scale;
        const lh = logoImg.height * scale;
        // Clean white rounded badge behind logo
        page.drawRectangle({ x: 46, y: H - 89, width: lw + 16, height: 62, color: WHITE, borderColor: GOLD, borderWidth: 1.2 });
        page.drawImage(logoImg, { x: 54, y: H - 89 + (62 - lh) / 2, width: lw, height: lh });
        logoDrawn = true;
      } catch (e) {
        console.error('Logo embed failed:', e?.message);
      }
    }

    const headerX = logoDrawn ? 185 : 54;
    const org = 'UNIVERSAL TRAINING & BUSINESS CONSULTANCY';
    page.drawText(org, {
      x: logoDrawn ? headerX : cx(org, 15, sansBold),
      y: H - 48,
      size: logoDrawn ? 14 : 15,
      font: sansBold,
      color: WHITE,
    });
    const subOrg = 'Service Company  |  Addis Ababa, Ethiopia  |  Est. 2017';
    page.drawText(subOrg, {
      x: logoDrawn ? headerX : cx(subOrg, 9.5, sansReg),
      y: H - 66,
      size: 9.5,
      font: sansReg,
      color: rgb(0.76, 0.83, 0.95),
    });
    const accred = 'Official Digital Credential  |  EMI Partnership  |  QR-Verified';
    page.drawText(accred, {
      x: logoDrawn ? headerX : cx(accred, 8.5, sansBold),
      y: H - 82,
      size: 8.5,
      font: sansBold,
      color: GOLD_LIGHT,
    });

    // Right header badge: Serial tag
    page.drawRectangle({ x: W - 188, y: H - 80, width: 144, height: 42, color: ROYAL, borderColor: GOLD, borderWidth: 1 });
    const badgeTop = 'SERIAL NUMBER';
    page.drawText(badgeTop, {
      x: W - 188 + (144 - sansBold.widthOfTextAtSize(badgeTop, 7)) / 2,
      y: H - 53,
      size: 7,
      font: sansBold,
      color: GOLD_LIGHT,
    });
    const badgeVal = safe(c.serial);
    page.drawText(badgeVal, {
      x: W - 188 + (144 - sansBold.widthOfTextAtSize(badgeVal, 9.5)) / 2,
      y: H - 70,
      size: 9.5,
      font: sansBold,
      color: WHITE,
    });

    // ── Certificate Title ────────────────────────────────────────────────────
    const kicker = 'OFFICIAL ACADEMIC & PROFESSIONAL AWARD';
    page.drawText(kicker, { x: cx(kicker, 8.5, sansBold), y: H - 140, size: 8.5, font: sansBold, color: ROYAL });

    const title = 'Certificate of Completion';
    const titleSize = 36;
    const titleX = cx(title, titleSize, serifBold);
    page.drawText(title, { x: titleX, y: H - 180, size: titleSize, font: serifBold, color: NAVY });

    // Gold decorative divider under title
    const divW = 240;
    const divX = (W - divW) / 2;
    page.drawLine({ start: { x: divX, y: H - 191 }, end: { x: divX + divW / 2 - 14, y: H - 191 }, thickness: 1.5, color: GOLD });
    page.drawCircle({ x: W / 2, y: H - 191, size: 4, color: ROYAL, borderColor: GOLD, borderWidth: 1.2 });
    page.drawLine({ start: { x: W / 2 + 14, y: H - 191 }, end: { x: divX + divW, y: H - 191 }, thickness: 1.5, color: GOLD });

    // ── Recipient Section ────────────────────────────────────────────────────
    const presented = 'This is proudly presented to';
    page.drawText(presented, { x: cx(presented, 12.5, serifItalic), y: H - 220, size: 12.5, font: serifItalic, color: MUTED });

    const rawName = safe(holder.name || holder.email || 'Trainee');
    const nameSize = rawName.length > 28 ? 26 : rawName.length > 20 ? 30 : 34;
    const nameX = cx(rawName, nameSize, serifBold);
    const nameW = serifBold.widthOfTextAtSize(rawName, nameSize);
    page.drawText(rawName, { x: nameX, y: H - 262, size: nameSize, font: serifBold, color: ROYAL });

    // Elegant underline beneath recipient name
    const lineHalf = Math.max(nameW / 2 + 24, 140);
    page.drawLine({ start: { x: W / 2 - lineHalf, y: H - 270 }, end: { x: W / 2 + lineHalf, y: H - 270 }, thickness: 1.2, color: GOLD });

    // ── Course Body ──────────────────────────────────────────────────────────
    const bodyLine = 'for successfully completing all coursework, continuous assessments, and final examination in';
    page.drawText(bodyLine, { x: cx(bodyLine, 11.5, serifReg), y: H - 298, size: 11.5, font: serifReg, color: MUTED });

    const ctitle = safe(course.title || 'Professional Training Program');
    const courseSize = ctitle.length > 42 ? 17 : ctitle.length > 30 ? 20 : 23;
    page.drawText(ctitle, { x: cx(ctitle, courseSize, serifBold), y: H - 328, size: courseSize, font: serifBold, color: NAVY });

    if (course.emi) {
      const emi = 'Delivered in partnership with the Ethiopian Management Institute (EMI)';
      page.drawText(emi, { x: cx(emi, 10, serifItalic), y: H - 349, size: 10, font: serifItalic, color: ROYAL });
    }

    // ── 3-Column Achievement Strip ───────────────────────────────────────────
    const stripY = H - 418;
    const stripH = 52;
    const boxes = [
      { label: 'FINAL SCORE', value: `${c.score ?? 0}%`, x: 110, w: 185, accent: ROYAL },
      { label: 'DATE ISSUED', value: safe(c.date || '-'), x: 315, w: 205, accent: NAVY },
      { label: 'CREDENTIAL STATUS', value: 'VERIFIED & VALID', x: 540, w: 192, accent: GOLD_DARK },
    ];
    for (const b of boxes) {
      page.drawRectangle({ x: b.x, y: stripY, width: b.w, height: stripH, color: WHITE, borderColor: BORDER_SOFT, borderWidth: 1 });
      page.drawRectangle({ x: b.x, y: stripY + stripH - 3, width: b.w, height: 3, color: b.accent });
      page.drawText(b.label, {
        x: b.x + (b.w - sansBold.widthOfTextAtSize(b.label, 7.5)) / 2,
        y: stripY + 34,
        size: 7.5,
        font: sansBold,
        color: MUTED,
      });
      const vs = b.label === 'FINAL SCORE' ? 18 : b.label === 'DATE ISSUED' ? 13 : 10.5;
      page.drawText(b.value, {
        x: b.x + (b.w - sansBold.widthOfTextAtSize(b.value, vs)) / 2,
        y: stripY + (vs === 18 ? 11 : 13),
        size: vs,
        font: sansBold,
        color: b.accent,
      });
    }

    // ── Gold Seal Emblem (Left) ──────────────────────────────────────────────
    const sealX = 112;
    const sealY = 104;
    page.drawCircle({ x: sealX, y: sealY, size: 38, color: GOLD, borderColor: GOLD_DARK, borderWidth: 1.8 });
    page.drawCircle({ x: sealX, y: sealY, size: 31, color: NAVY, borderColor: GOLD_LIGHT, borderWidth: 1.2 });
    const s1 = 'OFFICIAL';
    const s2 = 'SEAL';
    const s3 = 'EST. 2017';
    page.drawText(s1, { x: sealX - sansBold.widthOfTextAtSize(s1, 6.5) / 2, y: sealY + 10, size: 6.5, font: sansBold, color: GOLD_LIGHT });
    page.drawText(s2, { x: sealX - serifBold.widthOfTextAtSize(s2, 11) / 2, y: sealY - 4, size: 11, font: serifBold, color: WHITE });
    page.drawText(s3, { x: sealX - sansBold.widthOfTextAtSize(s3, 6) / 2, y: sealY - 15, size: 6, font: sansBold, color: GOLD_LIGHT });

    // ── Dual Signature Lines (Center) ────────────────────────────────────────
    const sigY = 108;
    page.drawLine({ start: { x: 205, y: sigY }, end: { x: 385, y: sigY }, thickness: 1, color: NAVY });
    const sig1 = 'Authorized Signatory';
    page.drawText(sig1, { x: 205 + (180 - sansBold.widthOfTextAtSize(sig1, 9)) / 2, y: sigY - 14, size: 9, font: sansBold, color: INK });
    const sig1Sub = 'Universal Training & Consultancy';
    page.drawText(sig1Sub, { x: 205 + (180 - sansReg.widthOfTextAtSize(sig1Sub, 7.5)) / 2, y: sigY - 25, size: 7.5, font: sansReg, color: MUTED });

    page.drawLine({ start: { x: 435, y: sigY }, end: { x: 615, y: sigY }, thickness: 1, color: NAVY });
    const sig2 = 'Academic & Training Director';
    page.drawText(sig2, { x: 435 + (180 - sansBold.widthOfTextAtSize(sig2, 9)) / 2, y: sigY - 14, size: 9, font: sansBold, color: INK });
    const sig2Sub = 'Addis Ababa, Ethiopia';
    page.drawText(sig2Sub, { x: 435 + (180 - sansReg.widthOfTextAtSize(sig2Sub, 7.5)) / 2, y: sigY - 25, size: 7.5, font: sansReg, color: MUTED });

    // ── Framed QR Verification Block (Right) ─────────────────────────────────
    const baseUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const qrUrl = `${baseUrl}/certificate/${encodeURIComponent(c.serial)}`;
    const qrPng = await QR.toBuffer(qrUrl, {
      type: 'png',
      width: 240,
      margin: 1,
      color: { dark: '#0B1C47', light: '#FFFFFF' },
    });
    const qrImg = await doc.embedPng(qrPng);
    const qrBoxX = W - 152;
    const qrBoxY = 74;
    page.drawRectangle({ x: qrBoxX - 6, y: qrBoxY - 14, width: 100, height: 112, color: WHITE, borderColor: GOLD, borderWidth: 1.2 });
    page.drawImage(qrImg, { x: qrBoxX, y: qrBoxY + 4, width: 88, height: 88 });
    const scanTxt = 'SCAN CERTIFICATE';
    page.drawText(scanTxt, {
      x: qrBoxX - 6 + (100 - sansBold.widthOfTextAtSize(scanTxt, 7)) / 2,
      y: qrBoxY - 7,
      size: 7,
      font: sansBold,
      color: ROYAL,
    });

    // ── Footer Bar ───────────────────────────────────────────────────────────
    page.drawRectangle({ x: 16, y: 16, width: W - 32, height: 34, color: NAVY });
    page.drawRectangle({ x: 16, y: 50, width: W - 32, height: 2.5, color: GOLD });

    const verifyTxt = `Verify online: ${qrUrl}`;
    page.drawText(verifyTxt, { x: cx(verifyTxt, 8, sansReg), y: 35, size: 8, font: sansReg, color: rgb(0.82, 0.87, 0.96) });
    const copyTxt = `Copyright ${new Date().getFullYear()} Universal Training & Business Consultancy Service Company  |  universaltraining11@gmail.com`;
    page.drawText(copyTxt, { x: cx(copyTxt, 7, sansReg), y: 23, size: 7, font: sansReg, color: rgb(0.62, 0.69, 0.82) });

    const bytes = await doc.save();
    return new Response(Buffer.from(bytes), {
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `inline; filename="${c.serial}.pdf"`,
        'x-content-type-options': 'nosniff',
        'cache-control': 'private, no-store',
      },
    });
  } catch (err) {
    console.error('Certificate PDF error:', err);
    return new Response('Failed to generate certificate PDF', { status: 500 });
  }
}
