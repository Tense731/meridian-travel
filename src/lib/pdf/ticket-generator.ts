import fs from "fs";
import path from "path";
import fontkit from "@pdf-lib/fontkit";
import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import QRCode from "qrcode";
import type { BookingRecord } from "@/types";
import { getAirline } from "@/data/aviation";
import {
  formatCabinLabel,
  formatCurrency,
  formatDateReadable,
  formatDateShort,
  formatDuration,
  formatSeatPreferenceLabel,
  formatSexLabel,
  formatTimeShort,
} from "@/lib/format";

interface LoadedFontBuffers {
  displayExtraBold: Uint8Array;
  displayBold: Uint8Array;
  sansRegular: Uint8Array;
  sansSemiBold: Uint8Array;
  sansBold: Uint8Array;
  monoSemiBold: Uint8Array;
  monoBold: Uint8Array;
}

let cachedFontBuffers: LoadedFontBuffers | null = null;

function loadFontBuffers(): LoadedFontBuffers | null {
  if (cachedFontBuffers) return cachedFontBuffers;
  try {
    const dir = path.join(process.cwd(), "src", "assets", "fonts");
    cachedFontBuffers = {
      displayExtraBold: fs.readFileSync(
        path.join(dir, "PlusJakartaSans-ExtraBold.ttf")
      ),
      displayBold: fs.readFileSync(path.join(dir, "PlusJakartaSans-Bold.ttf")),
      sansRegular: fs.readFileSync(
        path.join(dir, "PlusJakartaSans-Regular.ttf")
      ),
      sansSemiBold: fs.readFileSync(
        path.join(dir, "PlusJakartaSans-SemiBold.ttf")
      ),
      sansBold: fs.readFileSync(path.join(dir, "PlusJakartaSans-Bold.ttf")),
      monoSemiBold: fs.readFileSync(
        path.join(dir, "JetBrainsMono-SemiBold.ttf")
      ),
      monoBold: fs.readFileSync(path.join(dir, "JetBrainsMono-Bold.ttf")),
    };
    return cachedFontBuffers;
  } catch (err) {
    console.warn("Falling back to standard PDF fonts:", err);
    return null;
  }
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3).trimEnd()}...`;
}

function sanitizePdfText(text: string, unicodeReady: boolean): string {
  if (unicodeReady) {
    return text.replace(/[^\x20-\x7E\xA0-\xFF•—–→↔₦]/g, "");
  }
  return text
    .replace(/•/g, "*")
    .replace(/—/g, "-")
    .replace(/–/g, "-")
    .replace(/→/g, "->")
    .replace(/↔/g, "<->")
    .replace(/₦/g, "NGN ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function hexToRgb(hex: string | undefined, fallback: RGB): RGB {
  if (!hex) return fallback;
  const clean = hex.replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return rgb(r, g, b);
}

function getCabinPerks(cabinClass: string): string[] {
  switch (cabinClass) {
    case "FIRST":
      return [
        "Private suite with lie-flat bedding & turndown",
        "Dedicated First check-in, fast-track & flagship lounge",
        "On-demand gourmet dining & premium cellar list",
        "Priority boarding, bags & luxury amenity kit",
      ];
    case "BUSINESS":
      return [
        "Lie-flat cabin seat with direct aisle & power",
        "Priority check-in, fast-track & executive lounge",
        "Chef-curated multi-course meals & beverages",
        "Priority boarding, priority bags & amenity kit",
      ];
    case "PREMIUM_ECONOMY":
      return [
        "Wider recliner seat, extra legroom & power outlet",
        "Priority boarding & dedicated check-in counters",
        "Upgraded main meal service & complimentary drinks",
        "Personal HD screen, headset & travel comfort kit",
      ];
    default:
      return [
        "Ergonomic cabin seating with USB power access",
        "Complimentary international meals & refreshments",
        "Personal seatback entertainment & flight map",
        "Online seat selection via Manage Booking portal",
      ];
  }
}

export async function generateElectronicTicketPdf(
  booking: BookingRecord,
  appOrigin: string
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Meridian Digital Itinerary - ${booking.bookingReference}`);
  pdfDoc.setAuthor("Meridian Travel");
  pdfDoc.setSubject(`Flight Itinerary ${booking.bookingReference}`);

  const buffers = loadFontBuffers();
  let unicodeReady = false;
  let fontDisplayExtraBold: PDFFont;
  let fontDisplayBold: PDFFont;
  let fontRegular: PDFFont;
  let fontSemiBold: PDFFont;
  let fontBold: PDFFont;
  let fontMonoSemiBold: PDFFont;
  let fontMono: PDFFont;

  if (buffers) {
    pdfDoc.registerFontkit(fontkit);
    fontDisplayExtraBold = await pdfDoc.embedFont(buffers.displayExtraBold, {
      subset: true,
    });
    fontDisplayBold = await pdfDoc.embedFont(buffers.displayBold, {
      subset: true,
    });
    fontRegular = await pdfDoc.embedFont(buffers.sansRegular, { subset: true });
    fontSemiBold = await pdfDoc.embedFont(buffers.sansSemiBold, {
      subset: true,
    });
    fontBold = await pdfDoc.embedFont(buffers.sansBold, { subset: true });
    fontMonoSemiBold = await pdfDoc.embedFont(buffers.monoSemiBold, {
      subset: true,
    });
    fontMono = await pdfDoc.embedFont(buffers.monoBold, { subset: true });
    unicodeReady = true;
  } else {
    fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    fontSemiBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    fontDisplayBold = fontBold;
    fontDisplayExtraBold = fontBold;
    fontMono = await pdfDoc.embedFont(StandardFonts.CourierBold);
    fontMonoSemiBold = fontMono;
  }

  const clean = (s: string) => sanitizePdfText(s, unicodeReady);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 34;
  const contentWidth = pageWidth - margin * 2;

  // Luxury Aviation Color Palette
  const navyDeep = rgb(7 / 255, 23 / 255, 48 / 255);
  const navyMid = rgb(14 / 255, 41 / 255, 82 / 255);
  const navyAccent = rgb(21 / 255, 62 / 255, 117 / 255);
  const cobalt = rgb(22 / 255, 104 / 255, 227 / 255);
  const cobaltLight = rgb(59 / 255, 130 / 255, 246 / 255);
  const skySoft = rgb(239 / 255, 246 / 255, 255 / 255);
  const skyBorder = rgb(191 / 255, 219 / 255, 254 / 255);
  const skyText = rgb(186 / 255, 230 / 255, 253 / 255);
  const gold = rgb(212 / 255, 175 / 255, 55 / 255);
  const goldSoft = rgb(254 / 255, 249 / 255, 231 / 255);
  const goldText = rgb(146 / 255, 100 / 255, 14 / 255);
  const teal = rgb(13 / 255, 148 / 255, 136 / 255);
  const tealSoft = rgb(240 / 255, 253 / 255, 250 / 255);
  const indigo = rgb(79 / 255, 70 / 255, 229 / 255);
  const indigoSoft = rgb(238 / 255, 242 / 255, 255 / 255);
  const slateDark = rgb(15 / 255, 23 / 255, 42 / 255);
  const slateMid = rgb(71 / 255, 85 / 255, 105 / 255);
  const slateLight = rgb(248 / 255, 250 / 255, 252 / 255);
  const slateRowAlt = rgb(241 / 255, 245 / 255, 249 / 255);
  const borderGray = rgb(203 / 255, 213 / 255, 225 / 255);
  const amberBg = rgb(254 / 255, 243 / 255, 199 / 255);
  const amberText = rgb(146 / 255, 64 / 255, 14 / 255);
  const greenBg = rgb(220 / 255, 252 / 255, 231 / 255);
  const greenText = rgb(21 / 255, 128 / 255, 61 / 255);
  const greenDot = rgb(34 / 255, 197 / 255, 94 / 255);
  const redBg = rgb(254 / 255, 226 / 255, 226 / 255);
  const redText = rgb(185 / 255, 28 / 255, 28 / 255);
  const white = rgb(1, 1, 1);

  const verifyUrl = `${appOrigin.replace(/\/$/, "")}/verify/${booking.verificationToken}`;

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight;

  const drawContinuationHeader = (targetPage: PDFPage, subtitle: string) => {
    const barH = 58;
    targetPage.drawRectangle({
      x: 0,
      y: pageHeight - barH,
      width: pageWidth,
      height: barH,
      color: navyDeep,
    });
    targetPage.drawRectangle({
      x: pageWidth - 196,
      y: pageHeight - barH,
      width: 196,
      height: barH,
      color: navyMid,
    });
    targetPage.drawLine({
      start: { x: pageWidth - 196, y: pageHeight - barH },
      end: { x: pageWidth - 172, y: pageHeight },
      thickness: 1.5,
      color: cobalt,
    });
    targetPage.drawRectangle({
      x: 0,
      y: pageHeight - barH - 3,
      width: pageWidth,
      height: 3,
      color: cobalt,
    });
    targetPage.drawRectangle({
      x: 0,
      y: pageHeight - barH - 5,
      width: pageWidth,
      height: 2,
      color: gold,
    });

    // Mini Meridian monogram badge
    const lx = margin;
    const ly = pageHeight - 42;
    targetPage.drawRectangle({
      x: lx,
      y: ly,
      width: 24,
      height: 24,
      color: cobalt,
      borderColor: skyText,
      borderWidth: 0.7,
    });
    targetPage.drawLine({
      start: { x: lx + 5.5, y: ly + 5.5 },
      end: { x: lx + 5.5, y: ly + 17 },
      thickness: 1.8,
      color: white,
    });
    targetPage.drawLine({
      start: { x: lx + 5.5, y: ly + 17 },
      end: { x: lx + 12, y: ly + 10.5 },
      thickness: 1.8,
      color: white,
    });
    targetPage.drawLine({
      start: { x: lx + 12, y: ly + 10.5 },
      end: { x: lx + 18.5, y: ly + 17 },
      thickness: 1.8,
      color: white,
    });
    targetPage.drawLine({
      start: { x: lx + 18.5, y: ly + 17 },
      end: { x: lx + 18.5, y: ly + 5.5 },
      thickness: 1.8,
      color: white,
    });
    targetPage.drawCircle({
      x: lx + 19.5,
      y: ly + 19.5,
      size: 1.8,
      color: gold,
    });

    const miniBrand = "MERIDIAN";
    const miniBrandW = fontDisplayExtraBold.widthOfTextAtSize(miniBrand, 13.5);
    targetPage.drawText(miniBrand, {
      x: margin + 32,
      y: pageHeight - 28,
      size: 13.5,
      font: fontDisplayExtraBold,
      color: white,
    });
    targetPage.drawCircle({
      x: margin + 32 + miniBrandW + 4.5,
      y: pageHeight - 26,
      size: 1.9,
      color: gold,
    });
    targetPage.drawText(clean(subtitle), {
      x: margin + 32,
      y: pageHeight - 42,
      size: 7.3,
      font: fontSemiBold,
      color: skyText,
    });

    // Right reference block (right-aligned cleanly)
    const refLabel = "BOOKING REFERENCE";
    const refLabelW = fontSemiBold.widthOfTextAtSize(refLabel, 6.4);
    targetPage.drawText(refLabel, {
      x: pageWidth - margin - refLabelW,
      y: pageHeight - 22,
      size: 6.4,
      font: fontSemiBold,
      color: skyText,
    });
    const refValW = fontMono.widthOfTextAtSize(booking.bookingReference, 11);
    targetPage.drawText(booking.bookingReference, {
      x: pageWidth - margin - refValW,
      y: pageHeight - 36,
      size: 11,
      font: fontMono,
      color: white,
    });
    const tktValW = fontMonoSemiBold.widthOfTextAtSize(booking.ticketNumber, 7);
    targetPage.drawText(booking.ticketNumber, {
      x: pageWidth - margin - tktValW,
      y: pageHeight - 48,
      size: 7,
      font: fontMonoSemiBold,
      color: gold,
    });
  };

  const ensureSpace = (
    needed: number,
    continuationTitle = "ELECTRONIC FLIGHT ITINERARY (CONTINUED)"
  ) => {
    if (y - needed < 66) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      drawContinuationHeader(page, continuationTitle);
      y = pageHeight - 82;
    }
  };

  const drawSectionHeading = (title: string, badgeLabel?: string) => {
    page.drawRectangle({
      x: margin,
      y: y - 2,
      width: 4,
      height: 12.5,
      color: cobalt,
    });
    page.drawText(clean(title), {
      x: margin + 10,
      y,
      size: 10.5,
      font: fontDisplayBold,
      color: navyDeep,
    });
    if (badgeLabel) {
      const badgeTxt = clean(badgeLabel);
      const txtW = fontSemiBold.widthOfTextAtSize(badgeTxt, 6.8);
      const bw = txtW + 16;
      page.drawRectangle({
        x: pageWidth - margin - bw,
        y: y - 2.5,
        width: bw,
        height: 14.5,
        color: skySoft,
        borderColor: skyBorder,
        borderWidth: 0.6,
      });
      page.drawText(badgeTxt, {
        x: pageWidth - margin - bw + 8,
        y: y + 2,
        size: 6.8,
        font: fontSemiBold,
        color: cobalt,
      });
    }
    y -= 9;
    page.drawLine({
      start: { x: margin, y },
      end: { x: margin + 132, y },
      thickness: 1.5,
      color: cobalt,
    });
    page.drawLine({
      start: { x: margin + 132, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.7,
      color: skyBorder,
    });
    y -= 14;
  };

  // ============================================================================
  // PAGE 1 — LUXURY FLIGHT ITINERARY, BOARDING STUB & PASSENGER MANIFEST
  // ============================================================================
  const headerH = 96;
  page.drawRectangle({
    x: 0,
    y: pageHeight - headerH,
    width: pageWidth,
    height: headerH,
    color: navyDeep,
  });

  // Decorative geometric aviation ribbons on right side
  page.drawRectangle({
    x: pageWidth - 220,
    y: pageHeight - headerH,
    width: 220,
    height: headerH,
    color: navyMid,
  });
  page.drawRectangle({
    x: pageWidth - 150,
    y: pageHeight - headerH,
    width: 150,
    height: headerH,
    color: navyAccent,
  });
  page.drawLine({
    start: { x: pageWidth - 220, y: pageHeight - headerH },
    end: { x: pageWidth - 180, y: pageHeight },
    thickness: 2,
    color: cobalt,
  });
  page.drawLine({
    start: { x: pageWidth - 150, y: pageHeight - headerH },
    end: { x: pageWidth - 112, y: pageHeight },
    thickness: 1.2,
    color: gold,
  });
  page.drawCircle({
    x: pageWidth - 185,
    y: pageHeight - 46,
    size: 38,
    borderColor: cobaltLight,
    borderWidth: 0.6,
    borderOpacity: 0.25,
  });
  page.drawCircle({
    x: pageWidth - 185,
    y: pageHeight - 46,
    size: 24,
    borderColor: skyText,
    borderWidth: 0.5,
    borderOpacity: 0.2,
  });

  // Dual-tone bottom accent bar
  page.drawRectangle({
    x: 0,
    y: pageHeight - headerH - 4,
    width: pageWidth,
    height: 4,
    color: cobalt,
  });
  page.drawRectangle({
    x: 0,
    y: pageHeight - headerH - 6,
    width: pageWidth,
    height: 2,
    color: gold,
  });

  // Meridian Aviation Crest Emblem
  const logoX = margin;
  const logoY = pageHeight - 66;
  page.drawRectangle({
    x: logoX,
    y: logoY,
    width: 36,
    height: 36,
    color: cobalt,
    borderColor: skyText,
    borderWidth: 1,
  });
  page.drawCircle({
    x: logoX + 18,
    y: logoY + 18,
    size: 13,
    borderColor: skyText,
    borderWidth: 0.6,
    borderOpacity: 0.45,
  });
  page.drawLine({
    start: { x: logoX + 8.5, y: logoY + 8.5 },
    end: { x: logoX + 8.5, y: logoY + 25.5 },
    thickness: 2.5,
    color: white,
  });
  page.drawLine({
    start: { x: logoX + 8.5, y: logoY + 25.5 },
    end: { x: logoX + 18, y: logoY + 15.5 },
    thickness: 2.5,
    color: white,
  });
  page.drawLine({
    start: { x: logoX + 18, y: logoY + 15.5 },
    end: { x: logoX + 27.5, y: logoY + 25.5 },
    thickness: 2.5,
    color: white,
  });
  page.drawLine({
    start: { x: logoX + 27.5, y: logoY + 25.5 },
    end: { x: logoX + 27.5, y: logoY + 8.5 },
    thickness: 2.5,
    color: white,
  });
  page.drawCircle({
    x: logoX + 29,
    y: logoY + 29,
    size: 2.6,
    color: gold,
  });

  const brandWord = "MERIDIAN";
  const brandW = fontDisplayExtraBold.widthOfTextAtSize(brandWord, 20);
  page.drawText(brandWord, {
    x: margin + 46,
    y: pageHeight - 42,
    size: 20,
    font: fontDisplayExtraBold,
    color: white,
  });
  page.drawCircle({
    x: margin + 46 + brandW + 6,
    y: pageHeight - 39.5,
    size: 2.6,
    color: gold,
  });
  page.drawText(
    clean("INTERNATIONAL TRAVEL  •  ELECTRONIC FLIGHT ITINERARY"),
    {
      x: margin + 46,
      y: pageHeight - 57,
      size: 7.8,
      font: fontSemiBold,
      color: skyText,
    }
  );
  page.drawText("Priority Digital Boarding, Fare Receipt & Travel Dossier", {
    x: margin + 46,
    y: pageHeight - 71,
    size: 7.5,
    font: fontRegular,
    color: rgb(148 / 255, 163 / 255, 184 / 255),
  });

  // Top-right Status Pill Badge
  const isCancelled =
    booking.status === "CANCELLED" || booking.status === "REFUNDED";
  const statusBg = isCancelled
    ? redBg
    : booking.status === "PENDING"
      ? amberBg
      : greenBg;
  const statusFg = isCancelled
    ? redText
    : booking.status === "PENDING"
      ? amberText
      : greenText;
  const statusDotColor = isCancelled
    ? redText
    : booking.status === "PENDING"
      ? gold
      : greenDot;
  const statusLabel = booking.status;
  const statusTxtW = fontDisplayBold.widthOfTextAtSize(statusLabel, 8.8);
  const statusW = Math.max(92, statusTxtW + 34);
  const statusX = pageWidth - margin - statusW;
  const statusY = pageHeight - 47;
  page.drawRectangle({
    x: statusX,
    y: statusY,
    width: statusW,
    height: 24,
    color: statusBg,
    borderColor: white,
    borderWidth: 0.7,
  });
  page.drawCircle({
    x: statusX + 13,
    y: statusY + 12,
    size: 3.2,
    color: statusDotColor,
  });
  page.drawText(statusLabel, {
    x: statusX + 22,
    y: statusY + 8.5,
    size: 8.8,
    font: fontDisplayBold,
    color: statusFg,
  });

  const firstSlice = booking.slices[0];
  const heroRoute = clean(
    firstSlice
      ? `${firstSlice.origin} ${booking.slices.length > 1 ? "↔" : "→"} ${firstSlice.destination}`
      : booking.bookingReference
  );
  const heroRouteW = fontMono.widthOfTextAtSize(heroRoute, 11);
  page.drawText(heroRoute, {
    x: pageWidth - margin - heroRouteW,
    y: statusY - 18,
    size: 11,
    font: fontMono,
    color: white,
  });

  y = pageHeight - headerH - 22;

  // --- BOARDING-PASS STYLE REFERENCE & QR STUB CARD ---
  const qrPngBuffer = await QRCode.toBuffer(verifyUrl, {
    type: "png",
    width: 200,
    margin: 1,
    color: { dark: "#071730", light: "#FFFFFF" },
  });
  const qrImage = await pdfDoc.embedPng(qrPngBuffer);

  const summaryBoxH = 114;
  const stubDividerX = pageWidth - margin - 122;

  page.drawRectangle({
    x: margin,
    y: y - summaryBoxH,
    width: contentWidth,
    height: summaryBoxH,
    color: skySoft,
    borderColor: skyBorder,
    borderWidth: 1,
  });
  page.drawRectangle({
    x: stubDividerX,
    y: y - summaryBoxH,
    width: margin + contentWidth - stubDividerX,
    height: summaryBoxH,
    color: white,
    borderColor: skyBorder,
    borderWidth: 1,
  });
  page.drawRectangle({
    x: margin,
    y: y - summaryBoxH,
    width: 5,
    height: summaryBoxH,
    color: cobalt,
  });

  for (let dotY = y - 10; dotY > y - summaryBoxH + 8; dotY -= 7) {
    page.drawLine({
      start: { x: stubDividerX, y: dotY },
      end: { x: stubDividerX, y: dotY - 3.5 },
      thickness: 0.9,
      color: borderGray,
    });
  }
  page.drawCircle({
    x: stubDividerX,
    y,
    size: 5.5,
    color: white,
    borderColor: skyBorder,
    borderWidth: 0.8,
  });
  page.drawCircle({
    x: stubDividerX,
    y: y - summaryBoxH,
    size: 5.5,
    color: white,
    borderColor: skyBorder,
    borderWidth: 0.8,
  });

  const drawMeta = (
    label: string,
    value: string,
    x: number,
    rowY: number,
    opts?: { mono?: boolean; highlight?: RGB; size?: number }
  ) => {
    page.drawText(label.toUpperCase(), {
      x,
      y: rowY,
      size: 6.7,
      font: fontSemiBold,
      color: slateMid,
    });
    page.drawText(clean(value), {
      x,
      y: rowY - 15,
      size: opts?.size ?? (opts?.mono ? 12 : 9.6),
      font: opts?.mono ? fontMono : fontDisplayBold,
      color: opts?.highlight ?? slateDark,
    });
  };

  drawMeta("Booking Reference", booking.bookingReference, margin + 18, y - 22, {
    mono: true,
    highlight: navyDeep,
    size: 13.5,
  });
  drawMeta(
    "Electronic Ticket Number",
    booking.ticketNumber,
    margin + 186,
    y - 22,
    {
      mono: true,
      highlight: cobalt,
      size: 11,
    }
  );

  page.drawLine({
    start: { x: margin + 18, y: y - 55 },
    end: { x: stubDividerX - 16, y: y - 55 },
    thickness: 0.6,
    color: skyBorder,
  });

  const isPremiumCabin =
    booking.cabinClass === "BUSINESS" || booking.cabinClass === "FIRST";
  const cabinBadgeBg = isPremiumCabin ? goldSoft : white;
  const cabinBadgeBorder = isPremiumCabin ? gold : cobaltLight;
  const cabinBadgeFg = isPremiumCabin ? goldText : cobalt;
  const cabinText = clean(
    `${formatCabinLabel(booking.cabinClass).toUpperCase()}  •  ${booking.tripType.toUpperCase()}`
  );

  page.drawText("CABIN & JOURNEY TYPE", {
    x: margin + 18,
    y: y - 69,
    size: 6.7,
    font: fontSemiBold,
    color: slateMid,
  });
  const cabinTxtW = fontSemiBold.widthOfTextAtSize(cabinText, 7.2);
  const cabinW = Math.min(158, cabinTxtW + 16);
  page.drawRectangle({
    x: margin + 18,
    y: y - 93,
    width: cabinW,
    height: 18.5,
    color: cabinBadgeBg,
    borderColor: cabinBadgeBorder,
    borderWidth: 0.8,
  });
  page.drawText(cabinText, {
    x: margin + 26,
    y: y - 86.5,
    size: 7.2,
    font: fontSemiBold,
    color: cabinBadgeFg,
  });

  drawMeta(
    "Date Issued",
    formatDateReadable(booking.createdAt),
    margin + 186,
    y - 69,
    { size: 9.5 }
  );

  // Right QR Stub Header Band + QR Code
  const stubWidth = margin + contentWidth - stubDividerX;
  page.drawRectangle({
    x: stubDividerX,
    y: y - 19,
    width: stubWidth,
    height: 19,
    color: navyDeep,
  });
  const qrHdrTxt = "QR VERIFICATION";
  const qrHdrW = fontSemiBold.widthOfTextAtSize(qrHdrTxt, 6.8);
  page.drawText(qrHdrTxt, {
    x: stubDividerX + (stubWidth - qrHdrW) / 2,
    y: y - 12.5,
    size: 6.8,
    font: fontSemiBold,
    color: skyText,
  });

  const qrSize = 73;
  const qrX = stubDividerX + (stubWidth - qrSize) / 2;
  const qrY = y - summaryBoxH + 18;
  page.drawImage(qrImage, { x: qrX, y: qrY, width: qrSize, height: qrSize });
  const scanTxt = "SCAN TO VERIFY";
  const scanW = fontSemiBold.widthOfTextAtSize(scanTxt, 6.8);
  page.drawText(scanTxt, {
    x: stubDividerX + (stubWidth - scanW) / 2,
    y: y - summaryBoxH + 6.5,
    size: 6.8,
    font: fontSemiBold,
    color: cobalt,
  });

  y -= summaryBoxH + 22;

  // --- SECTION: PASSENGER MANIFEST (DETAILED APIS TRAVELER CARDS) ---
  drawSectionHeading(
    "PASSENGER MANIFEST & APIS DETAILS",
    `${booking.passengers.length} TRAVELER${booking.passengers.length === 1 ? "" : "S"}`
  );

  booking.passengers.forEach((pax, idx) => {
    ensureSpace(108, "PASSENGER MANIFEST (CONTINUED)");
    const cardH = 98;
    const hdrH = 25;

    // Card frame
    page.drawRectangle({
      x: margin,
      y: y - cardH,
      width: contentWidth,
      height: cardH,
      color: white,
      borderColor: borderGray,
      borderWidth: 0.9,
    });

    // Navy top header strip for passenger identity
    page.drawRectangle({
      x: margin,
      y: y - hdrH,
      width: contentWidth,
      height: hdrH,
      color: navyDeep,
    });
    // Left emerald-cobalt accent bar
    page.drawRectangle({
      x: margin,
      y: y - cardH,
      width: 4,
      height: cardH,
      color: cobalt,
    });
    page.drawRectangle({
      x: margin,
      y: y - hdrH,
      width: 4,
      height: hdrH,
      color: greenDot,
    });

    // Passenger index pill (PAX 01)
    const paxTag = `PAX ${String(idx + 1).padStart(2, "0")}`;
    const paxTagW = fontMono.widthOfTextAtSize(paxTag, 6.8) + 10;
    page.drawRectangle({
      x: margin + 12,
      y: y - 19,
      width: paxTagW,
      height: 13,
      color: cobalt,
    });
    page.drawText(paxTag, {
      x: margin + 17,
      y: y - 15,
      size: 6.8,
      font: fontMono,
      color: white,
    });

    // Full legal passport name
    const fullName = clean(
      `${pax.lastName.toUpperCase()} / ${pax.firstName.toUpperCase()}`
    );
    page.drawText(truncateText(fullName, 34), {
      x: margin + 18 + paxTagW,
      y: y - 15.5,
      size: 9.2,
      font: fontDisplayBold,
      color: white,
    });

    // Right-aligned pills in passenger header: SEAT + SEX + TYPE
    let rightCursor = pageWidth - margin - 10;

    const seatLabel = `SEAT ${pax.seatNumber || "TBA"}`;
    const seatTxtW = fontMono.widthOfTextAtSize(seatLabel, 7.2);
    const seatPillW = seatTxtW + 14;
    rightCursor -= seatPillW;
    page.drawRectangle({
      x: rightCursor,
      y: y - 19.5,
      width: seatPillW,
      height: 14,
      color: skySoft,
    });
    page.drawText(seatLabel, {
      x: rightCursor + 7,
      y: y - 15,
      size: 7.2,
      font: fontMono,
      color: cobalt,
    });

    const sexTag = formatSexLabel(pax.gender).toUpperCase();
    const sexTxtW = fontSemiBold.widthOfTextAtSize(sexTag, 6.8);
    const sexPillW = sexTxtW + 12;
    rightCursor -= sexPillW + 6;
    page.drawRectangle({
      x: rightCursor,
      y: y - 19.5,
      width: sexPillW,
      height: 14,
      color: navyAccent,
      borderColor: cobaltLight,
      borderWidth: 0.5,
    });
    page.drawText(sexTag, {
      x: rightCursor + 6,
      y: y - 15,
      size: 6.8,
      font: fontSemiBold,
      color: skyText,
    });

    const typeTag = pax.passengerType.toUpperCase();
    const typeTxtW = fontSemiBold.widthOfTextAtSize(typeTag, 6.8);
    const typePillW = typeTxtW + 12;
    rightCursor -= typePillW + 6;
    page.drawRectangle({
      x: rightCursor,
      y: y - 19.5,
      width: typePillW,
      height: 14,
      color: goldSoft,
    });
    page.drawText(typeTag, {
      x: rightCursor + 6,
      y: y - 15,
      size: 6.8,
      font: fontSemiBold,
      color: goldText,
    });

    // Subtle horizontal separator between Row 1 and Row 2 inside passenger card
    const midDividerY = y - hdrH - 36;
    page.drawLine({
      start: { x: margin + 12, y: midDividerY },
      end: { x: pageWidth - margin - 12, y: midDividerY },
      thickness: 0.5,
      color: slateRowAlt,
    });

    const drawPaxField = (
      label: string,
      value: string,
      fx: number,
      fy: number,
      opts?: { mono?: boolean; color?: RGB; bold?: boolean }
    ) => {
      page.drawText(label, {
        x: fx,
        y: fy,
        size: 6.2,
        font: fontSemiBold,
        color: slateMid,
      });
      page.drawText(clean(value), {
        x: fx,
        y: fy - 11.5,
        size: opts?.mono ? 8 : 7.8,
        font: opts?.mono
          ? fontMonoSemiBold
          : opts?.bold
            ? fontSemiBold
            : fontRegular,
        color: opts?.color ?? slateDark,
      });
    };

    // Row 1: Identity & Passport APIS (4 clean columns)
    const r1Y = y - hdrH - 13;
    const c1 = margin + 14;
    const c2 = margin + 132;
    const c3 = margin + 244;
    const c4 = margin + 352;

    drawPaxField(
      "DATE OF BIRTH",
      pax.dateOfBirth ? formatDateShort(pax.dateOfBirth) : "Not provided",
      c1,
      r1Y,
      { bold: true }
    );
    drawPaxField(
      "NATIONALITY",
      truncateText(pax.nationality || "Not provided", 22),
      c2,
      r1Y,
      { bold: true }
    );
    drawPaxField(
      "PASSPORT NUMBER",
      pax.passportNumberMasked || "Not provided",
      c3,
      r1Y,
      { mono: true, color: navyDeep }
    );
    const passportMeta = pax.passportExpiry
      ? `${truncateText(pax.passportIssuingCountry || pax.nationality || "—", 16)} • Exp ${formatDateShort(pax.passportExpiry)}`
      : pax.passportIssuingCountry || "Not provided";
    drawPaxField(
      "ISSUING COUNTRY & EXPIRY",
      truncateText(passportMeta, 36),
      c4,
      r1Y,
      { bold: true }
    );

    // Row 2: Contact, Seat Preference & Special Assistance
    const r2Y = midDividerY - 12;
    const paxEmail = pax.email || booking.contactEmail || "—";
    const paxPhone = pax.phone || booking.contactPhone || "—";
    const seatPrefStr = `${pax.seatNumber || "At check-in"} (${formatSeatPreferenceLabel(pax.seatPreference)})`;
    const specialParts = [
      ...pax.specialAssistance,
      ...(pax.specialAssistanceNotes ? [pax.specialAssistanceNotes] : []),
    ];
    const hasSpecial = specialParts.length > 0;
    const specialText = hasSpecial
      ? truncateText(specialParts.join(" • "), 36)
      : "Standard cabin service";

    drawPaxField("PASSENGER EMAIL", truncateText(paxEmail, 24), c1, r2Y);
    drawPaxField("PHONE NUMBER", truncateText(paxPhone, 20), c2, r2Y, {
      mono: true,
    });
    drawPaxField("SEAT & PREFERENCE", truncateText(seatPrefStr, 22), c3, r2Y, {
      bold: true,
      color: cobalt,
    });
    drawPaxField("SPECIAL ASSISTANCE & NOTES", specialText, c4, r2Y, {
      bold: hasSpecial,
      color: hasSpecial ? teal : slateMid,
    });

    y -= cardH + 10;
  });

  y -= 10;

  // --- SECTION: FLIGHT ITINERARY ---
  const totalSegments = booking.slices.reduce(
    (sum, s) => sum + s.segments.length,
    0
  );
  ensureSpace(120);
  drawSectionHeading(
    "FLIGHT ITINERARY",
    `${totalSegments} FLIGHT SEGMENT${totalSegments === 1 ? "" : "S"}`
  );

  for (const slice of booking.slices) {
    const isReturn = slice.sliceIndex > 0;
    const legBadgeBg = isReturn ? teal : cobalt;
    for (const seg of slice.segments) {
      ensureSpace(116);
      const airline = getAirline(seg.airlineCode);
      const brandPrimary = hexToRgb(airline?.primaryColor, navyDeep);
      const brandAccent = hexToRgb(airline?.accentColor, cobalt);

      const cardH = 104;
      page.drawRectangle({
        x: margin,
        y: y - cardH,
        width: contentWidth,
        height: cardH,
        color: white,
        borderColor: borderGray,
        borderWidth: 0.9,
      });

      page.drawRectangle({
        x: margin,
        y: y - 26,
        width: contentWidth,
        height: 26,
        color: slateRowAlt,
      });

      page.drawRectangle({
        x: margin,
        y: y - cardH,
        width: 4.5,
        height: cardH,
        color: brandPrimary,
      });
      page.drawRectangle({
        x: margin,
        y: y - 26,
        width: 4.5,
        height: 26,
        color: brandAccent,
      });

      // Carrier Badge Emblem in card header
      page.drawRectangle({
        x: margin + 12,
        y: y - 22,
        width: 28,
        height: 18,
        color: brandPrimary,
      });
      page.drawRectangle({
        x: margin + 12,
        y: y - 22,
        width: 28,
        height: 3,
        color: brandAccent,
      });
      const codeW = fontMono.widthOfTextAtSize(seg.airlineCode, 8.2);
      page.drawText(seg.airlineCode, {
        x: margin + 12 + (28 - codeW) / 2,
        y: y - 15.5,
        size: 8.2,
        font: fontMono,
        color: white,
      });

      const sliceLabel = slice.label.toUpperCase();
      const sliceTxtW = fontSemiBold.widthOfTextAtSize(sliceLabel, 6.7);
      const slicePillW = Math.max(48, sliceTxtW + 14);
      page.drawRectangle({
        x: margin + 46,
        y: y - 20,
        width: slicePillW,
        height: 14,
        color: legBadgeBg,
      });
      page.drawText(sliceLabel, {
        x: margin + 46 + (slicePillW - sliceTxtW) / 2,
        y: y - 15.5,
        size: 6.7,
        font: fontSemiBold,
        color: white,
      });

      const airlineTitle = clean(`${seg.airlineName} `);
      const airlineTitleX = margin + 54 + slicePillW;
      const airlineTitleW = fontDisplayBold.widthOfTextAtSize(airlineTitle, 8.8);
      page.drawText(airlineTitle, {
        x: airlineTitleX,
        y: y - 16,
        size: 8.8,
        font: fontDisplayBold,
        color: navyDeep,
      });
      const fltNumX = airlineTitleX + airlineTitleW + 2;
      const fltNumW = fontMono.widthOfTextAtSize(seg.flightNumber, 8.8);
      page.drawText(seg.flightNumber, {
        x: fltNumX,
        y: y - 16,
        size: 8.8,
        font: fontMono,
        color: cobalt,
      });
      page.drawText(clean(`•  ${seg.aircraft}`), {
        x: fltNumX + fltNumW + 7,
        y: y - 16,
        size: 7.4,
        font: fontRegular,
        color: slateMid,
      });

      const segCabin = clean(formatCabinLabel(seg.cabinClass));
      const segCabinTxtW = fontSemiBold.widthOfTextAtSize(segCabin, 7.3);
      const segCabinW = Math.max(66, segCabinTxtW + 18);
      const isSegPrem =
        seg.cabinClass === "BUSINESS" || seg.cabinClass === "FIRST";
      page.drawRectangle({
        x: pageWidth - margin - segCabinW - 10,
        y: y - 20.5,
        width: segCabinW,
        height: 15,
        color: isSegPrem ? goldSoft : skySoft,
        borderColor: isSegPrem ? gold : skyBorder,
        borderWidth: 0.6,
      });
      page.drawText(segCabin, {
        x: pageWidth - margin - segCabinW - 10 + (segCabinW - segCabinTxtW) / 2,
        y: y - 15.5,
        size: 7.3,
        font: fontSemiBold,
        color: isSegPrem ? goldText : cobalt,
      });

      // Departure block
      const origW = fontDisplayExtraBold.widthOfTextAtSize(seg.origin, 21);
      page.drawText(seg.origin, {
        x: margin + 18,
        y: y - 53,
        size: 21,
        font: fontDisplayExtraBold,
        color: navyDeep,
      });
      page.drawText(formatTimeShort(seg.departureAt), {
        x: margin + 18 + origW + 9,
        y: y - 51,
        size: 13.5,
        font: fontMono,
        color: cobalt,
      });
      page.drawText(
        clean(`${seg.originCity} — ${truncateText(seg.originName, 26)}`),
        {
          x: margin + 18,
          y: y - 69,
          size: 7.4,
          font: fontRegular,
          color: slateMid,
        }
      );
      const depDateStr = clean(formatDateReadable(seg.departureAt));
      const depDateW = fontSemiBold.widthOfTextAtSize(depDateStr, 7.6);
      page.drawText(depDateStr, {
        x: margin + 18,
        y: y - 85,
        size: 7.6,
        font: fontSemiBold,
        color: slateDark,
      });
      const depTermText = `Terminal ${seg.originTerminal || "TBA"}`;
      const depTermTxtW = fontSemiBold.widthOfTextAtSize(depTermText, 6.9);
      const depTermW = depTermTxtW + 12;
      page.drawRectangle({
        x: margin + 18 + depDateW + 8,
        y: y - 89,
        width: depTermW,
        height: 13,
        color: skySoft,
        borderColor: skyBorder,
        borderWidth: 0.5,
      });
      page.drawText(depTermText, {
        x: margin + 18 + depDateW + 14,
        y: y - 85,
        size: 6.9,
        font: fontSemiBold,
        color: cobalt,
      });

      // Middle Flight Route Trajectory Graphic
      const centerX = margin + contentWidth / 2;
      const lineY = y - 58;
      const lineStartX = centerX - 56;
      const lineEndX = centerX + 56;

      const durText = formatDuration(seg.durationMinutes);
      const durTxtW = fontSemiBold.widthOfTextAtSize(durText, 7.6);
      const durW = durTxtW + 16;
      page.drawRectangle({
        x: centerX - durW / 2,
        y: lineY + 8,
        width: durW,
        height: 14,
        color: isReturn ? tealSoft : skySoft,
        borderColor: isReturn ? teal : skyBorder,
        borderWidth: 0.6,
      });
      page.drawText(durText, {
        x: centerX - durTxtW / 2,
        y: lineY + 12,
        size: 7.6,
        font: fontSemiBold,
        color: isReturn ? teal : cobalt,
      });

      for (let dx = lineStartX + 6; dx < lineEndX - 10; dx += 6) {
        page.drawLine({
          start: { x: dx, y: lineY },
          end: { x: Math.min(dx + 3.2, lineEndX - 8), y: lineY },
          thickness: 1.2,
          color: isReturn ? teal : cobaltLight,
        });
      }
      page.drawCircle({
        x: lineStartX,
        y: lineY,
        size: 3.5,
        color: white,
        borderColor: isReturn ? teal : cobalt,
        borderWidth: 1.5,
      });
      page.drawCircle({
        x: lineEndX,
        y: lineY,
        size: 3.5,
        color: isReturn ? teal : cobalt,
      });
      page.drawCircle({
        x: centerX,
        y: lineY,
        size: 7,
        color: isReturn ? teal : cobalt,
      });
      page.drawLine({
        start: { x: centerX - 3.5, y: lineY },
        end: { x: centerX + 3.8, y: lineY },
        thickness: 1.6,
        color: white,
      });
      page.drawLine({
        start: { x: centerX + 1, y: lineY },
        end: { x: centerX - 1.5, y: lineY + 3.5 },
        thickness: 1.4,
        color: white,
      });
      page.drawLine({
        start: { x: centerX + 1, y: lineY },
        end: { x: centerX - 1.5, y: lineY - 3.5 },
        thickness: 1.4,
        color: white,
      });
      const nonstopTxt = "NONSTOP SERVICE";
      const nonstopW = fontSemiBold.widthOfTextAtSize(nonstopTxt, 6.4);
      page.drawText(nonstopTxt, {
        x: centerX - nonstopW / 2,
        y: lineY - 17,
        size: 6.4,
        font: fontSemiBold,
        color: slateMid,
      });

      // Arrival block
      const arrX = pageWidth - margin - 186;
      const destW = fontDisplayExtraBold.widthOfTextAtSize(seg.destination, 21);
      page.drawText(seg.destination, {
        x: arrX,
        y: y - 53,
        size: 21,
        font: fontDisplayExtraBold,
        color: navyDeep,
      });
      page.drawText(formatTimeShort(seg.arrivalAt), {
        x: arrX + destW + 9,
        y: y - 51,
        size: 13.5,
        font: fontMono,
        color: cobalt,
      });
      page.drawText(
        clean(`${seg.destinationCity} — ${truncateText(seg.destinationName, 26)}`),
        {
          x: arrX,
          y: y - 69,
          size: 7.4,
          font: fontRegular,
          color: slateMid,
        }
      );
      const arrDateStr = clean(formatDateReadable(seg.arrivalAt));
      const arrDateW = fontSemiBold.widthOfTextAtSize(arrDateStr, 7.6);
      page.drawText(arrDateStr, {
        x: arrX,
        y: y - 85,
        size: 7.6,
        font: fontSemiBold,
        color: slateDark,
      });
      const arrTermText = `Terminal ${seg.destinationTerminal || "TBA"}`;
      const arrTermTxtW = fontSemiBold.widthOfTextAtSize(arrTermText, 6.9);
      const arrTermW = arrTermTxtW + 12;
      page.drawRectangle({
        x: arrX + arrDateW + 8,
        y: y - 89,
        width: arrTermW,
        height: 13,
        color: tealSoft,
        borderColor: teal,
        borderWidth: 0.45,
      });
      page.drawText(arrTermText, {
        x: arrX + arrDateW + 14,
        y: y - 85,
        size: 6.9,
        font: fontSemiBold,
        color: teal,
      });

      y -= cardH + 12;
    }
  }

  // Quick Trip Overview Strip at bottom of Page 1 (if space remains)
  if (y - 78 > 68) {
    y -= 6;
    const stripH = 58;
    page.drawRectangle({
      x: margin,
      y: y - stripH,
      width: contentWidth,
      height: stripH,
      color: slateLight,
      borderColor: skyBorder,
      borderWidth: 0.8,
    });
    page.drawRectangle({
      x: margin,
      y: y - stripH,
      width: 4,
      height: stripH,
      color: gold,
    });
    const totalFlightMin = booking.slices.reduce(
      (sum, s) => sum + s.totalDurationMinutes,
      0
    );
    const overviewCols = [
      {
        label: "TOTAL TRAVEL TIME",
        val: formatDuration(totalFlightMin),
        x: margin + 16,
      },
      {
        label: "BAGGAGE INCLUDED",
        val: `${booking.baggage.carryOnPieces}x Cabin + ${booking.baggage.checkedPieces}x Checked`,
        x: margin + 132,
      },
      {
        label: "PRIMARY CONTACT",
        val: truncateText(booking.contactEmail, 24),
        x: margin + 278,
      },
      {
        label: "TOTAL FARE",
        val: formatCurrency(booking.grandTotal, booking.currency),
        x: margin + 432,
        highlight: cobalt,
      },
    ];
    for (const c of overviewCols) {
      page.drawText(c.label, {
        x: c.x,
        y: y - 19,
        size: 6.5,
        font: fontSemiBold,
        color: slateMid,
      });
      page.drawText(clean(c.val), {
        x: c.x,
        y: y - 34,
        size: c.highlight ? 10.8 : 8.5,
        font: c.highlight ? fontMono : fontDisplayBold,
        color: c.highlight ?? navyDeep,
      });
    }
    page.drawText(
      "See Page 2 for full itemized fare receipt, baggage dimensions, airport check-in timeline, cabin perks & travel requirements.",
      {
        x: margin + 16,
        y: y - 49.5,
        size: 6.9,
        font: fontRegular,
        color: slateMid,
      }
    );
  }

  // ============================================================================
  // PAGE 2 — FARE RECEIPT, BAGGAGE GUIDE, CHECK-IN TIMELINE & TRAVEL DOSSIER
  // ============================================================================
  page = pdfDoc.addPage([pageWidth, pageHeight]);
  drawContinuationHeader(
    page,
    "TRAVEL DOSSIER  •  FARE RECEIPT, BAGGAGE POLICY & PASSENGER GUIDE"
  );
  y = pageHeight - 82;

  // --- SECTION 1: ITEMIZED FARE BREAKDOWN & RECEIPT ---
  drawSectionHeading(
    "ITEMIZED FARE BREAKDOWN & RECEIPT",
    `CURRENCY: ${booking.currency}`
  );

  const paxCount = Math.max(1, booking.passengers.length);
  const receiptH = 128;
  page.drawRectangle({
    x: margin,
    y: y - receiptH,
    width: contentWidth,
    height: receiptH,
    color: white,
    borderColor: borderGray,
    borderWidth: 0.9,
  });

  page.drawRectangle({
    x: margin,
    y: y - 22,
    width: contentWidth,
    height: 22,
    color: navyDeep,
  });
  page.drawRectangle({
    x: margin,
    y: y - 24,
    width: contentWidth,
    height: 2,
    color: gold,
  });
  page.drawText("CHARGE DESCRIPTION", {
    x: margin + 12,
    y: y - 14.5,
    size: 7,
    font: fontSemiBold,
    color: skyText,
  });
  page.drawText("BASIS / DETAILS", {
    x: margin + 228,
    y: y - 14.5,
    size: 7,
    font: fontSemiBold,
    color: skyText,
  });
  const amtHdr = "AMOUNT";
  const amtHdrW = fontSemiBold.widthOfTextAtSize(amtHdr, 7);
  page.drawText(amtHdr, {
    x: pageWidth - margin - 14 - amtHdrW,
    y: y - 14.5,
    size: 7,
    font: fontSemiBold,
    color: skyText,
  });

  const fareLines = [
    {
      desc: `Published Airfare (${formatCabinLabel(booking.cabinClass)})`,
      detail: `${paxCount} passenger(s) — ${booking.tripType} itinerary`,
      amount: formatCurrency(booking.baseFareTotal, booking.currency),
    },
    {
      desc: "Airport, Security & Government Taxes",
      detail: "International departure, facility & aviation duties",
      amount: formatCurrency(booking.taxesAndFeesTotal, booking.currency),
    },
    {
      desc: "Meridian Ticketing & 24/7 Support Desk Fee",
      detail: `Mode: ${booking.bookingMethod}`,
      amount: formatCurrency(booking.serviceFeeTotal, booking.currency),
    },
  ];

  let rowTop = y - 24;
  fareLines.forEach((line, idx) => {
    const rh = 24;
    if (idx % 2 === 1) {
      page.drawRectangle({
        x: margin + 1,
        y: rowTop - rh,
        width: contentWidth - 2,
        height: rh,
        color: slateLight,
      });
    }
    page.drawText(clean(line.desc), {
      x: margin + 12,
      y: rowTop - 15,
      size: 8.1,
      font: fontSemiBold,
      color: slateDark,
    });
    page.drawText(clean(truncateText(line.detail, 54)), {
      x: margin + 228,
      y: rowTop - 15,
      size: 7.3,
      font: fontRegular,
      color: slateMid,
    });
    const amtTxt = clean(line.amount);
    const amtW = fontMonoSemiBold.widthOfTextAtSize(amtTxt, 8.8);
    page.drawText(amtTxt, {
      x: pageWidth - margin - 14 - amtW,
      y: rowTop - 15,
      size: 8.8,
      font: fontMonoSemiBold,
      color: slateDark,
    });
    rowTop -= rh;
  });

  // Highlighted Cobalt Total Band
  const totalBandH = 32;
  page.drawRectangle({
    x: margin,
    y: y - receiptH,
    width: contentWidth,
    height: totalBandH,
    color: skySoft,
    borderColor: skyBorder,
    borderWidth: 0.8,
  });
  page.drawText("TOTAL ITINERARY FARE", {
    x: margin + 12,
    y: y - receiptH + 12,
    size: 9.8,
    font: fontDisplayBold,
    color: navyDeep,
  });
  page.drawText(
    clean(
      `Includes all listed taxes & fees  •  Contact: ${booking.contactPhone}`
    ),
    {
      x: margin + 154,
      y: y - receiptH + 12.5,
      size: 7.2,
      font: fontRegular,
      color: slateMid,
    }
  );
  const grandTotalTxt = clean(
    formatCurrency(booking.grandTotal, booking.currency)
  );
  const grandTotalW = fontMono.widthOfTextAtSize(grandTotalTxt, 12.5);
  page.drawText(grandTotalTxt, {
    x: pageWidth - margin - 14 - grandTotalW,
    y: y - receiptH + 11.5,
    size: 12.5,
    font: fontMono,
    color: cobalt,
  });

  y -= receiptH + 22;

  // --- SECTION 2: DETAILED BAGGAGE ALLOWANCE MATRIX ---
  drawSectionHeading("BAGGAGE ALLOWANCE & PACKING GUIDELINES", "PER PASSENGER");

  const colW = (contentWidth - 14) / 2;
  const bagCardH = 112;

  // Left: Carry-On Baggage Card
  page.drawRectangle({
    x: margin,
    y: y - bagCardH,
    width: colW,
    height: bagCardH,
    color: white,
    borderColor: borderGray,
    borderWidth: 0.8,
  });
  page.drawRectangle({
    x: margin,
    y: y - 24,
    width: colW,
    height: 24,
    color: navyMid,
  });
  page.drawRectangle({
    x: margin,
    y: y - 26,
    width: colW,
    height: 2,
    color: cobaltLight,
  });
  page.drawText("CARRY-ON / CABIN BAGGAGE", {
    x: margin + 12,
    y: y - 15.5,
    size: 8.1,
    font: fontDisplayBold,
    color: white,
  });

  const carryBadge = `${booking.baggage.carryOnPieces}x ${booking.baggage.carryOnWeightKg}kg`;
  const carryBadgeTxtW = fontMono.widthOfTextAtSize(carryBadge, 7.3);
  const carryBadgeW = carryBadgeTxtW + 14;
  page.drawRectangle({
    x: margin + colW - carryBadgeW - 10,
    y: y - 19,
    width: carryBadgeW,
    height: 14,
    color: cobalt,
  });
  page.drawText(carryBadge, {
    x: margin + colW - carryBadgeW - 10 + 7,
    y: y - 15,
    size: 7.3,
    font: fontMono,
    color: white,
  });

  const carryBullets = [
    `Allowance: ${booking.baggage.carryOnPieces} cabin bag(s), up to ${booking.baggage.carryOnWeightKg} kg each`,
    "Size limit: 55 × 40 × 23 cm + 1 small personal item",
    "Liquids & gels: max 100 ml each in 1L clear zip bag",
    "Keep power banks & spare batteries in cabin baggage",
  ];
  carryBullets.forEach((b, i) => {
    const by = y - 41 - i * 17;
    page.drawCircle({ x: margin + 13, y: by + 2.5, size: 2.1, color: cobalt });
    page.drawText(clean(truncateText(b, 56)), {
      x: margin + 21,
      y: by,
      size: 7.1,
      font: i === 0 ? fontSemiBold : fontRegular,
      color: i === 0 ? navyDeep : slateMid,
    });
  });

  // Right: Checked Hold Baggage Card
  const rightX = margin + colW + 14;
  page.drawRectangle({
    x: rightX,
    y: y - bagCardH,
    width: colW,
    height: bagCardH,
    color: white,
    borderColor: borderGray,
    borderWidth: 0.8,
  });
  page.drawRectangle({
    x: rightX,
    y: y - 24,
    width: colW,
    height: 24,
    color: navyMid,
  });
  page.drawRectangle({
    x: rightX,
    y: y - 26,
    width: colW,
    height: 2,
    color: teal,
  });
  page.drawText("CHECKED HOLD BAGGAGE", {
    x: rightX + 12,
    y: y - 15.5,
    size: 8.1,
    font: fontDisplayBold,
    color: white,
  });

  const checkedBadge =
    booking.baggage.checkedPieces > 0
      ? `${booking.baggage.checkedPieces}x ${booking.baggage.checkedWeightKg}kg`
      : "Cabin Only";
  const checkedBadgeTxtW = fontMono.widthOfTextAtSize(checkedBadge, 7.3);
  const checkedBadgeW = checkedBadgeTxtW + 14;
  page.drawRectangle({
    x: rightX + colW - checkedBadgeW - 10,
    y: y - 19,
    width: checkedBadgeW,
    height: 14,
    color: teal,
  });
  page.drawText(checkedBadge, {
    x: rightX + colW - checkedBadgeW - 10 + 7,
    y: y - 15,
    size: 7.3,
    font: fontMono,
    color: white,
  });

  const checkedBullets = [
    booking.baggage.checkedPieces > 0
      ? `Included: ${booking.baggage.checkedPieces} checked bag(s), up to ${booking.baggage.checkedWeightKg} kg each`
      : "No hold baggage included (available to add online)",
    "Linear size limit: 158 cm (L + W + H) per suitcase",
    "Airport bag drop closes 60 min before departure",
    "Keep passports, medication & valuables in carry-on",
  ];
  checkedBullets.forEach((b, i) => {
    const by = y - 41 - i * 17;
    page.drawCircle({ x: rightX + 13, y: by + 2.5, size: 2.1, color: teal });
    page.drawText(clean(truncateText(b, 56)), {
      x: rightX + 21,
      y: by,
      size: 7.1,
      font: i === 0 ? fontSemiBold : fontRegular,
      color: i === 0 ? navyDeep : slateMid,
    });
  });

  y -= bagCardH + 22;

  // --- SECTION 3: AIRPORT CHECK-IN & BOARDING TIMELINE ---
  drawSectionHeading(
    "AIRPORT CHECK-IN & BOARDING TIMELINE",
    "INTERNATIONAL GUIDE"
  );

  const stepCount = 4;
  const stepGap = 10;
  const stepW = (contentWidth - stepGap * (stepCount - 1)) / stepCount;
  const stepH = 74;

  const timelineSteps = [
    {
      num: "01",
      time: "24h Before",
      title: "Online Check-In",
      line1: "Confirm seat & passport",
      line2: "details online early.",
      color: cobalt,
      bg: skySoft,
    },
    {
      num: "02",
      time: "3h Before",
      title: "Airport Arrival",
      line1: "Arrive at departure",
      line2: "terminal with travel ID.",
      color: indigo,
      bg: indigoSoft,
    },
    {
      num: "03",
      time: "60m Before",
      title: "Bag Drop Cutoff",
      line1: "Complete baggage drop",
      line2: "& security screening.",
      color: teal,
      bg: tealSoft,
    },
    {
      num: "04",
      time: "30m Before",
      title: "Gate Boarding",
      line1: "Be at departure gate;",
      line2: "doors close 20m prior.",
      color: goldText,
      bg: goldSoft,
    },
  ];

  timelineSteps.forEach((step, idx) => {
    const sx = margin + idx * (stepW + stepGap);
    page.drawRectangle({
      x: sx,
      y: y - stepH,
      width: stepW,
      height: stepH,
      color: step.bg,
      borderColor: borderGray,
      borderWidth: 0.7,
    });
    page.drawRectangle({
      x: sx,
      y: y - 4,
      width: stepW,
      height: 4,
      color: step.color,
    });
    page.drawRectangle({
      x: sx + 8,
      y: y - 22,
      width: 20,
      height: 13,
      color: step.color,
    });
    const numW = fontMono.widthOfTextAtSize(step.num, 7.2);
    page.drawText(step.num, {
      x: sx + 8 + (20 - numW) / 2,
      y: y - 18.2,
      size: 7.2,
      font: fontMono,
      color: white,
    });
    page.drawText(step.time, {
      x: sx + 34,
      y: y - 18.2,
      size: 7.6,
      font: fontSemiBold,
      color: step.color,
    });
    page.drawText(step.title, {
      x: sx + 8,
      y: y - 38,
      size: 8.5,
      font: fontDisplayBold,
      color: navyDeep,
    });
    page.drawText(clean(step.line1), {
      x: sx + 8,
      y: y - 52,
      size: 7,
      font: fontRegular,
      color: slateMid,
    });
    page.drawText(clean(step.line2), {
      x: sx + 8,
      y: y - 62,
      size: 7,
      font: fontRegular,
      color: slateMid,
    });
  });

  y -= stepH + 22;

  // --- SECTION 4: FARE RULES & CABIN EXPERIENCE ---
  drawSectionHeading("FARE CONDITIONS & ONBOARD CABIN PRIVILEGES");

  const condCardH = 114;

  // Left: Cancellation & Change Policy
  page.drawRectangle({
    x: margin,
    y: y - condCardH,
    width: colW,
    height: condCardH,
    color: slateLight,
    borderColor: borderGray,
    borderWidth: 0.8,
  });
  page.drawRectangle({
    x: margin,
    y: y - 22,
    width: colW,
    height: 22,
    color: navyDeep,
  });
  page.drawRectangle({
    x: margin,
    y: y - 24,
    width: colW,
    height: 2,
    color: greenDot,
  });
  page.drawText("CANCELLATION & CHANGE RULES", {
    x: margin + 12,
    y: y - 14.5,
    size: 8,
    font: fontDisplayBold,
    color: white,
  });

  const condBullets = [
    `Refundability: ${booking.conditions.refundable ? "Refundable fare rules apply" : "24h grace window; non-refundable after"}`,
    `Grace Window: Free cancellation within ${booking.conditions.freeCancellationHours}h of booking`,
    `Date Changes: ${booking.conditions.changeable ? `Permitted (${formatCurrency(booking.conditions.changeFeeUsd, "USD")} fee)` : "Subject to fare rules"}`,
    `Fare Rule: ${truncateText(booking.conditions.summary, 44)}`,
    "No-show may forfeit remaining unused segments",
  ];
  condBullets.forEach((line, idx) => {
    const ly = y - 38 - idx * 14.8;
    page.drawCircle({
      x: margin + 13,
      y: ly + 2.5,
      size: 2,
      color: idx === 0 ? greenDot : cobalt,
    });
    page.drawText(clean(truncateText(line, 56)), {
      x: margin + 21,
      y: ly,
      size: 7.1,
      font: idx === 0 ? fontSemiBold : fontRegular,
      color: idx === 0 ? navyDeep : slateMid,
    });
  });

  // Right: Cabin Experience & Onboard Privileges
  page.drawRectangle({
    x: rightX,
    y: y - condCardH,
    width: colW,
    height: condCardH,
    color: isPremiumCabin ? goldSoft : skySoft,
    borderColor: isPremiumCabin ? gold : skyBorder,
    borderWidth: 0.8,
  });
  page.drawRectangle({
    x: rightX,
    y: y - 22,
    width: colW,
    height: 22,
    color: navyDeep,
  });
  page.drawRectangle({
    x: rightX,
    y: y - 24,
    width: colW,
    height: 2,
    color: gold,
  });
  page.drawText(
    clean(`${formatCabinLabel(booking.cabinClass).toUpperCase()} PRIVILEGES`),
    {
      x: rightX + 12,
      y: y - 14.5,
      size: 8,
      font: fontDisplayBold,
      color: white,
    }
  );

  const cabinPerks = getCabinPerks(booking.cabinClass);
  cabinPerks.forEach((perk, idx) => {
    const py = y - 39 - idx * 17.5;
    page.drawCircle({
      x: rightX + 13,
      y: py + 2.5,
      size: 2.2,
      color: isPremiumCabin ? gold : cobalt,
    });
    page.drawText(clean(truncateText(perk, 56)), {
      x: rightX + 21,
      y: py,
      size: 7.1,
      font: idx === 0 ? fontSemiBold : fontRegular,
      color: navyDeep,
    });
  });

  y -= condCardH + 20;

  // --- SECTION 5: TRAVEL DOCUMENTS & 24/7 SUPPORT CARD ---
  const docCardH = 92;
  page.drawRectangle({
    x: margin,
    y: y - docCardH,
    width: contentWidth,
    height: docCardH,
    color: navyDeep,
  });
  page.drawRectangle({
    x: margin,
    y: y - 3,
    width: contentWidth,
    height: 3,
    color: gold,
  });

  page.drawText("INTERNATIONAL TRAVEL DOCUMENTS & 24/7 MERIDIAN SUPPORT DESK", {
    x: margin + 14,
    y: y - 18,
    size: 8.3,
    font: fontDisplayBold,
    color: gold,
  });
  page.drawText(
    clean(
      "• Passports should hold at least 6 months validity beyond return travel date and match passenger names exactly."
    ),
    {
      x: margin + 14,
      y: y - 34,
      size: 7.2,
      font: fontRegular,
      color: white,
    }
  );
  page.drawText(
    clean(
      "• Travelers are responsible for verifying destination visas, transit permits, ETA/ESTA & health entry requirements."
    ),
    {
      x: margin + 14,
      y: y - 47,
      size: 7.2,
      font: fontRegular,
      color: skyText,
    }
  );
  page.drawLine({
    start: { x: margin + 14, y: y - 58 },
    end: { x: pageWidth - margin - 14, y: y - 58 },
    thickness: 0.6,
    color: navyAccent,
  });
  page.drawText(
    clean(
      `24/7 Global Support: +44 7908 160906   •   Email: meridianair@support.com   •   Booking Ref: ${booking.bookingReference}`
    ),
    {
      x: margin + 14,
      y: y - 73,
      size: 7.6,
      font: fontSemiBold,
      color: white,
    }
  );
  page.drawText(
    clean(
      `Manage Booking & Live Flight Tracking: ${appOrigin.replace(/\/$/, "")}/track?bookingRef=${booking.bookingReference}`
    ),
    {
      x: margin + 14,
      y: y - 84,
      size: 6.9,
      font: fontRegular,
      color: skyText,
    }
  );

  // ============================================================================
  // STAMP PROFESSIONAL WATERMARK, EDGE MICRO-PRINT & UNIFORM FOOTER ON ALL PAGES
  // ============================================================================
  const allPages = pdfDoc.getPages();
  const totalPages = allPages.length;

  allPages.forEach((p, idx) => {
    const wmCenterX = pageWidth / 2;
    const wmCenterY = pageHeight / 2 - 20;

    // Delicate concentric meridian rings
    p.drawCircle({
      x: wmCenterX,
      y: wmCenterY,
      size: 165,
      borderColor: cobalt,
      borderWidth: 1.2,
      borderOpacity: 0.055,
    });
    p.drawCircle({
      x: wmCenterX,
      y: wmCenterY,
      size: 122,
      borderColor: navyDeep,
      borderWidth: 0.9,
      borderOpacity: 0.05,
    });
    p.drawCircle({
      x: wmCenterX,
      y: wmCenterY,
      size: 78,
      borderColor: gold,
      borderWidth: 0.9,
      borderOpacity: 0.075,
    });
    p.drawLine({
      start: { x: wmCenterX - 180, y: wmCenterY },
      end: { x: wmCenterX + 180, y: wmCenterY },
      thickness: 0.7,
      color: cobalt,
      opacity: 0.045,
    });
    p.drawLine({
      start: { x: wmCenterX, y: wmCenterY - 180 },
      end: { x: wmCenterX, y: wmCenterY + 180 },
      thickness: 0.7,
      color: cobalt,
      opacity: 0.045,
    });

    // Diagonal primary brand watermark
    if (isCancelled) {
      p.drawText("CANCELLED", {
        x: 132,
        y: 298,
        size: 72,
        font: fontDisplayExtraBold,
        color: redText,
        rotate: degrees(34),
        opacity: 0.14,
      });
    } else {
      p.drawText("MERIDIAN TRAVEL", {
        x: 98,
        y: 286,
        size: 44,
        font: fontDisplayExtraBold,
        color: navyDeep,
        rotate: degrees(34),
        opacity: 0.055,
      });
      p.drawText(
        clean(
          `DIGITAL ITINERARY   •   ${booking.bookingReference}   •   VERIFIED RECORD`
        ),
        {
          x: 138,
          y: 272,
          size: 11.5,
          font: fontDisplayBold,
          color: cobalt,
          rotate: degrees(34),
          opacity: 0.075,
        }
      );
    }

    // Subtle Vertical Security Micro-Print along Right Margin
    p.drawText(
      clean(
        `MERIDIAN INTERNATIONAL TRAVEL   •   REF ${booking.bookingReference}   •   TICKET ${booking.ticketNumber}   •   PAGE ${idx + 1}/${totalPages}`
      ),
      {
        x: pageWidth - 14,
        y: 195,
        size: 5.8,
        font: fontMonoSemiBold,
        color: navyMid,
        rotate: degrees(90),
        opacity: 0.28,
      }
    );

    // Uniform Dual-Tone Footer & Page Numbering
    p.drawRectangle({
      x: margin,
      y: 46,
      width: contentWidth,
      height: 1.5,
      color: cobalt,
    });
    p.drawRectangle({
      x: margin + contentWidth * 0.65,
      y: 46,
      width: contentWidth * 0.35,
      height: 1.5,
      color: gold,
    });
    p.drawText(
      clean(
        `Verify online: ${verifyUrl}  •  24/7 Desk: +44 7908 160906  •  meridianair@support.com`
      ),
      {
        x: margin,
        y: 32,
        size: 6.5,
        font: fontSemiBold,
        color: navyMid,
      }
    );
    p.drawText(
      "Sample project itinerary generated by Meridian Travel — not valid for actual airline boarding.",
      {
        x: margin,
        y: 20,
        size: 6.5,
        font: fontRegular,
        color: slateMid,
      }
    );
    const pageTag = `Page ${idx + 1} of ${totalPages}`;
    const pageTagW = fontSemiBold.widthOfTextAtSize(pageTag, 7.2);
    p.drawText(pageTag, {
      x: pageWidth - margin - pageTagW,
      y: 20,
      size: 7.2,
      font: fontSemiBold,
      color: navyMid,
    });
  });

  return pdfDoc.save();
}
