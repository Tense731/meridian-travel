import { PDFDocument, StandardFonts, degrees, rgb, type PDFPage, type RGB } from "pdf-lib";
import QRCode from "qrcode";
import type { BookingRecord } from "@/types";
import { getAirline } from "@/data/aviation";
import {
  formatCabinLabel,
  formatCurrency,
  formatDateReadable,
  formatDuration,
  formatSexLabel,
  formatTimeShort,
} from "@/lib/format";

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3).trimEnd()}...`;
}

function sanitizePdfText(text: string): string {
  return text
    .replace(/•/g, "*")
    .replace(/—/g, "-")
    .replace(/–/g, "-")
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

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.CourierBold);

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
    const barH = 56;
    targetPage.drawRectangle({
      x: 0,
      y: pageHeight - barH,
      width: pageWidth,
      height: barH,
      color: navyDeep,
    });
    targetPage.drawRectangle({
      x: pageWidth - 190,
      y: pageHeight - barH,
      width: 190,
      height: barH,
      color: navyMid,
    });
    targetPage.drawLine({
      start: { x: pageWidth - 190, y: pageHeight - barH },
      end: { x: pageWidth - 166, y: pageHeight },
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

    targetPage.drawText("MERIDIAN", {
      x: margin + 32,
      y: pageHeight - 28,
      size: 13,
      font: fontBold,
      color: white,
    });
    targetPage.drawCircle({
      x: margin + 98,
      y: pageHeight - 26.5,
      size: 1.8,
      color: gold,
    });
    targetPage.drawText(sanitizePdfText(subtitle), {
      x: margin + 32,
      y: pageHeight - 41,
      size: 7.4,
      font: fontBold,
      color: skyText,
    });

    // Right reference pill
    targetPage.drawText("BOOKING REF", {
      x: pageWidth - margin - 135,
      y: pageHeight - 23,
      size: 6.5,
      font: fontBold,
      color: skyText,
    });
    targetPage.drawText(booking.bookingReference, {
      x: pageWidth - margin - 135,
      y: pageHeight - 36,
      size: 10.5,
      font: fontMono,
      color: white,
    });
    targetPage.drawText(booking.ticketNumber, {
      x: pageWidth - margin - 135,
      y: pageHeight - 47,
      size: 6.8,
      font: fontMono,
      color: gold,
    });
  };

  const ensureSpace = (needed: number, continuationTitle = "ELECTRONIC FLIGHT ITINERARY (CONTINUED)") => {
    if (y - needed < 66) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      drawContinuationHeader(page, continuationTitle);
      y = pageHeight - 80;
    }
  };

  // Helper for colorful section headings
  const drawSectionHeading = (title: string, badgeLabel?: string) => {
    page.drawRectangle({
      x: margin,
      y: y - 2,
      width: 4,
      height: 12,
      color: cobalt,
    });
    page.drawText(title, {
      x: margin + 10,
      y,
      size: 10.2,
      font: fontBold,
      color: navyDeep,
    });
    if (badgeLabel) {
      const bw = Math.max(66, badgeLabel.length * 5.0 + 14);
      page.drawRectangle({
        x: pageWidth - margin - bw,
        y: y - 2,
        width: bw,
        height: 14,
        color: skySoft,
        borderColor: skyBorder,
        borderWidth: 0.6,
      });
      page.drawText(badgeLabel, {
        x: pageWidth - margin - bw + 7,
        y: y + 2,
        size: 6.8,
        font: fontBold,
        color: cobalt,
      });
    }
    y -= 9;
    page.drawLine({
      start: { x: margin, y },
      end: { x: margin + 128, y },
      thickness: 1.5,
      color: cobalt,
    });
    page.drawLine({
      start: { x: margin + 128, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.7,
      color: skyBorder,
    });
    y -= 14;
  };

  // ============================================================================
  // PAGE 1 — LUXURY FLIGHT ITINERARY, BOARDING STUB & PASSENGER MANIFEST
  // ============================================================================
  const headerH = 94;
  page.drawRectangle({
    x: 0,
    y: pageHeight - headerH,
    width: pageWidth,
    height: headerH,
    color: navyDeep,
  });

  // Decorative geometric aviation ribbons on right side of banner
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
    opacity: 0.25,
  });
  page.drawCircle({
    x: pageWidth - 185,
    y: pageHeight - 46,
    size: 24,
    borderColor: skyText,
    borderWidth: 0.5,
    opacity: 0.2,
  });

  // Dual-tone bottom accent bar (Cobalt + Champagne Gold hairline)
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

  // Redesigned Meridian Aviation Crest Emblem in PDF header
  const logoX = margin;
  const logoY = pageHeight - 64;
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
    opacity: 0.45,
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

  page.drawText("MERIDIAN", {
    x: margin + 46,
    y: pageHeight - 40,
    size: 19,
    font: fontBold,
    color: white,
  });
  page.drawCircle({
    x: margin + 142,
    y: pageHeight - 38,
    size: 2.6,
    color: gold,
  });
  page.drawText("INTERNATIONAL TRAVEL  |  ELECTRONIC FLIGHT ITINERARY", {
    x: margin + 46,
    y: pageHeight - 56,
    size: 8,
    font: fontBold,
    color: skyText,
  });
  page.drawText("Priority Digital Boarding, Fare Receipt & Travel Dossier", {
    x: margin + 46,
    y: pageHeight - 69,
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
  const statusW = Math.max(92, statusLabel.length * 6.8 + 30);
  const statusX = pageWidth - margin - statusW;
  const statusY = pageHeight - 46;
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
    x: statusX + 12,
    y: statusY + 12,
    size: 3.2,
    color: statusDotColor,
  });
  page.drawText(statusLabel, {
    x: statusX + 21,
    y: statusY + 8.5,
    size: 9,
    font: fontBold,
    color: statusFg,
  });

  const firstSlice = booking.slices[0];
  const heroRoute = firstSlice
    ? `${firstSlice.origin} ${booking.slices.length > 1 ? "<->" : "->"} ${firstSlice.destination}`
    : booking.bookingReference;
  page.drawText(heroRoute, {
    x: statusX + 4,
    y: statusY - 16,
    size: 10.5,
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

  const summaryBoxH = 112;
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

  // Perforated vertical tear line + top/bottom cutouts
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
      size: 6.8,
      font: fontBold,
      color: slateMid,
    });
    page.drawText(sanitizePdfText(value), {
      x,
      y: rowY - 14,
      size: opts?.size ?? (opts?.mono ? 12 : 9.5),
      font: opts?.mono ? fontMono : fontBold,
      color: opts?.highlight ?? slateDark,
    });
  };

  drawMeta("Booking Reference", booking.bookingReference, margin + 18, y - 22, {
    mono: true,
    highlight: navyDeep,
    size: 13.5,
  });
  drawMeta("Electronic Ticket Number", booking.ticketNumber, margin + 188, y - 22, {
    mono: true,
    highlight: cobalt,
    size: 11,
  });

  page.drawLine({
    start: { x: margin + 18, y: y - 54 },
    end: { x: stubDividerX - 16, y: y - 54 },
    thickness: 0.6,
    color: skyBorder,
  });

  const isPremiumCabin =
    booking.cabinClass === "BUSINESS" || booking.cabinClass === "FIRST";
  const cabinBadgeBg = isPremiumCabin ? goldSoft : white;
  const cabinBadgeBorder = isPremiumCabin ? gold : cobaltLight;
  const cabinBadgeFg = isPremiumCabin ? goldText : cobalt;
  const cabinText = `${formatCabinLabel(booking.cabinClass).toUpperCase()}  |  ${booking.tripType.toUpperCase()}`;

  page.drawText("CABIN & JOURNEY TYPE", {
    x: margin + 18,
    y: y - 68,
    size: 6.8,
    font: fontBold,
    color: slateMid,
  });
  const cabinW = Math.min(156, Math.max(106, cabinText.length * 4.9 + 16));
  page.drawRectangle({
    x: margin + 18,
    y: y - 91,
    width: cabinW,
    height: 18,
    color: cabinBadgeBg,
    borderColor: cabinBadgeBorder,
    borderWidth: 0.8,
  });
  page.drawText(sanitizePdfText(cabinText), {
    x: margin + 25,
    y: y - 85,
    size: 7.4,
    font: fontBold,
    color: cabinBadgeFg,
  });

  drawMeta("Date Issued", formatDateReadable(booking.createdAt), margin + 188, y - 68, {
    size: 9.5,
  });

  // Right QR Stub Header Band + QR Code
  const stubWidth = margin + contentWidth - stubDividerX;
  page.drawRectangle({
    x: stubDividerX,
    y: y - 18,
    width: stubWidth,
    height: 18,
    color: navyDeep,
  });
  page.drawText("QR VERIFICATION", {
    x: stubDividerX + 24,
    y: y - 12,
    size: 7,
    font: fontBold,
    color: skyText,
  });

  const qrSize = 72;
  const qrX = stubDividerX + (stubWidth - qrSize) / 2;
  const qrY = y - summaryBoxH + 17;
  page.drawImage(qrImage, { x: qrX, y: qrY, width: qrSize, height: qrSize });
  page.drawText("SCAN TO VERIFY", {
    x: stubDividerX + 28,
    y: y - summaryBoxH + 6,
    size: 6.8,
    font: fontBold,
    color: cobalt,
  });

  y -= summaryBoxH + 22;

  // --- SECTION: PASSENGER MANIFEST ---
  drawSectionHeading(
    "PASSENGER MANIFEST",
    `${booking.passengers.length} TRAVELER${booking.passengers.length === 1 ? "" : "S"}`
  );

  page.drawRectangle({
    x: margin,
    y: y - 19,
    width: contentWidth,
    height: 20,
    color: navyDeep,
  });
  const cols = [
    { label: "PASSENGER NAME", x: margin + 10 },
    { label: "SEX", x: margin + 156 },
    { label: "TYPE", x: margin + 210 },
    { label: "SEAT", x: margin + 262 },
    { label: "PASSPORT", x: margin + 318 },
    { label: "SPECIAL REQUESTS", x: margin + 406 },
  ];
  for (const col of cols) {
    page.drawText(col.label, {
      x: col.x,
      y: y - 12.5,
      size: 7.2,
      font: fontBold,
      color: skyText,
    });
  }
  y -= 20;

  booking.passengers.forEach((pax, idx) => {
    ensureSpace(32);
    const rowH = 26;
    page.drawRectangle({
      x: margin,
      y: y - rowH,
      width: contentWidth,
      height: rowH,
      color: idx % 2 === 0 ? white : slateLight,
      borderColor: borderGray,
      borderWidth: 0.5,
    });
    const fullName = `${pax.lastName.toUpperCase()} / ${pax.firstName.toUpperCase()}`;
    const hasSpecial = pax.specialAssistance.length > 0;
    const assistance = hasSpecial
      ? truncateText(pax.specialAssistance[0], 26)
      : "Standard";

    page.drawCircle({
      x: cols[0].x + 2,
      y: y - 13,
      size: 2.3,
      color: greenDot,
    });
    page.drawText(sanitizePdfText(truncateText(fullName, 23)), {
      x: cols[0].x + 8,
      y: y - 16,
      size: 8.5,
      font: fontBold,
      color: slateDark,
    });
    page.drawText(sanitizePdfText(truncateText(formatSexLabel(pax.gender), 11)), {
      x: cols[1].x,
      y: y - 16,
      size: 8,
      font: fontRegular,
      color: slateDark,
    });
    page.drawText(pax.passengerType, {
      x: cols[2].x,
      y: y - 16,
      size: 7.8,
      font: fontBold,
      color: slateMid,
    });

    const seatLabel = pax.seatNumber || "TBA";
    const seatPillW = Math.max(34, seatLabel.length * 6 + 14);
    page.drawRectangle({
      x: cols[3].x - 2,
      y: y - 19.5,
      width: seatPillW,
      height: 14,
      color: skySoft,
      borderColor: skyBorder,
      borderWidth: 0.6,
    });
    page.drawText(seatLabel, {
      x: cols[3].x + 4,
      y: y - 15.5,
      size: 8,
      font: fontMono,
      color: cobalt,
    });

    page.drawText(sanitizePdfText(pax.passportNumberMasked || "Not provided"), {
      x: cols[4].x,
      y: y - 16,
      size: 8,
      font: fontMono,
      color: slateMid,
    });
    page.drawText(sanitizePdfText(assistance), {
      x: cols[5].x,
      y: y - 16,
      size: 7.5,
      font: hasSpecial ? fontBold : fontRegular,
      color: hasSpecial ? teal : slateMid,
    });
    y -= rowH;
  });

  y -= 22;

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
      page.drawText(seg.airlineCode, {
        x: margin + 18,
        y: y - 15.5,
        size: 8.2,
        font: fontBold,
        color: white,
      });

      const sliceLabel = slice.label.toUpperCase();
      const slicePillW = Math.max(52, sliceLabel.length * 5.2 + 12);
      page.drawRectangle({
        x: margin + 46,
        y: y - 20,
        width: slicePillW,
        height: 14,
        color: legBadgeBg,
      });
      page.drawText(sliceLabel, {
        x: margin + 52,
        y: y - 16,
        size: 6.8,
        font: fontBold,
        color: white,
      });

      page.drawText(
        sanitizePdfText(`${seg.airlineName}  ${seg.flightNumber}`),
        {
          x: margin + 54 + slicePillW,
          y: y - 16,
          size: 8.8,
          font: fontBold,
          color: navyDeep,
        }
      );
      page.drawText(sanitizePdfText(`(${seg.aircraft})`), {
        x:
          margin +
          54 +
          slicePillW +
          (seg.airlineName.length + seg.flightNumber.length + 2) * 5.0 +
          6,
        y: y - 16,
        size: 7.5,
        font: fontRegular,
        color: slateMid,
      });

      const segCabin = formatCabinLabel(seg.cabinClass);
      const segCabinW = Math.max(70, segCabin.length * 5.2 + 16);
      const isSegPrem =
        seg.cabinClass === "BUSINESS" || seg.cabinClass === "FIRST";
      page.drawRectangle({
        x: pageWidth - margin - segCabinW - 10,
        y: y - 20,
        width: segCabinW,
        height: 15,
        color: isSegPrem ? goldSoft : skySoft,
        borderColor: isSegPrem ? gold : skyBorder,
        borderWidth: 0.6,
      });
      page.drawText(sanitizePdfText(segCabin), {
        x: pageWidth - margin - segCabinW - 2,
        y: y - 15.5,
        size: 7.5,
        font: fontBold,
        color: isSegPrem ? goldText : cobalt,
      });

      // Departure block
      page.drawText(seg.origin, {
        x: margin + 18,
        y: y - 53,
        size: 21,
        font: fontBold,
        color: navyDeep,
      });
      page.drawText(formatTimeShort(seg.departureAt), {
        x: margin + 70,
        y: y - 51,
        size: 14,
        font: fontMono,
        color: cobalt,
      });
      page.drawText(
        sanitizePdfText(
          `${seg.originCity} - ${truncateText(seg.originName, 26)}`
        ),
        {
          x: margin + 18,
          y: y - 69,
          size: 7.5,
          font: fontRegular,
          color: slateMid,
        }
      );
      page.drawText(sanitizePdfText(formatDateReadable(seg.departureAt)), {
        x: margin + 18,
        y: y - 85,
        size: 7.8,
        font: fontBold,
        color: slateDark,
      });
      const depTermText = `Terminal ${seg.originTerminal || "TBA"}`;
      const depTermW = depTermText.length * 4.6 + 12;
      page.drawRectangle({
        x: margin + 114,
        y: y - 89,
        width: depTermW,
        height: 13,
        color: skySoft,
        borderColor: skyBorder,
        borderWidth: 0.5,
      });
      page.drawText(depTermText, {
        x: margin + 120,
        y: y - 85,
        size: 7,
        font: fontBold,
        color: cobalt,
      });

      // Middle Flight Route Trajectory Graphic
      const centerX = margin + contentWidth / 2;
      const lineY = y - 58;
      const lineStartX = centerX - 58;
      const lineEndX = centerX + 58;

      const durText = formatDuration(seg.durationMinutes);
      const durW = durText.length * 5.2 + 16;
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
        x: centerX - durW / 2 + 8,
        y: lineY + 12,
        size: 7.8,
        font: fontBold,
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
      page.drawText("NONSTOP SERVICE", {
        x: centerX - 31,
        y: lineY - 17,
        size: 6.6,
        font: fontBold,
        color: slateMid,
      });

      // Arrival block
      const arrX = pageWidth - margin - 186;
      page.drawText(seg.destination, {
        x: arrX,
        y: y - 53,
        size: 21,
        font: fontBold,
        color: navyDeep,
      });
      page.drawText(formatTimeShort(seg.arrivalAt), {
        x: arrX + 52,
        y: y - 51,
        size: 14,
        font: fontMono,
        color: cobalt,
      });
      page.drawText(
        sanitizePdfText(
          `${seg.destinationCity} - ${truncateText(seg.destinationName, 26)}`
        ),
        {
          x: arrX,
          y: y - 69,
          size: 7.5,
          font: fontRegular,
          color: slateMid,
        }
      );
      page.drawText(sanitizePdfText(formatDateReadable(seg.arrivalAt)), {
        x: arrX,
        y: y - 85,
        size: 7.8,
        font: fontBold,
        color: slateDark,
      });
      const arrTermText = `Terminal ${seg.destinationTerminal || "TBA"}`;
      const arrTermW = arrTermText.length * 4.6 + 12;
      page.drawRectangle({
        x: arrX + 96,
        y: y - 89,
        width: arrTermW,
        height: 13,
        color: tealSoft,
        borderColor: teal,
        borderWidth: 0.45,
      });
      page.drawText(arrTermText, {
        x: arrX + 102,
        y: y - 85,
        size: 7,
        font: fontBold,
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
        y: y - 20,
        size: 6.6,
        font: fontBold,
        color: slateMid,
      });
      page.drawText(sanitizePdfText(c.val), {
        x: c.x,
        y: y - 35,
        size: c.highlight ? 10.5 : 8.5,
        font: c.highlight ? fontMono : fontBold,
        color: c.highlight ?? navyDeep,
      });
    }
    page.drawText(
      "See Page 2 for full itemized fare receipt, baggage dimensions, airport check-in timeline, cabin perks & travel requirements.",
      {
        x: margin + 16,
        y: y - 50,
        size: 7,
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
    "TRAVEL DOSSIER  |  FARE RECEIPT, BAGGAGE POLICY & PASSENGER GUIDE"
  );
  y = pageHeight - 80;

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

  // Table header bar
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
    size: 7.4,
    font: fontBold,
    color: skyText,
  });
  page.drawText("BASIS / DETAILS", {
    x: margin + 230,
    y: y - 14.5,
    size: 7.4,
    font: fontBold,
    color: skyText,
  });
  page.drawText("AMOUNT", {
    x: pageWidth - margin - 78,
    y: y - 14.5,
    size: 7.4,
    font: fontBold,
    color: skyText,
  });

  const fareLines = [
    {
      desc: `Published Airfare (${formatCabinLabel(booking.cabinClass)})`,
      detail: `${paxCount} passenger(s) - ${booking.tripType} itinerary`,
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
    page.drawText(sanitizePdfText(line.desc), {
      x: margin + 12,
      y: rowTop - 15,
      size: 8.2,
      font: fontBold,
      color: slateDark,
    });
    page.drawText(sanitizePdfText(truncateText(line.detail, 54)), {
      x: margin + 230,
      y: rowTop - 15,
      size: 7.4,
      font: fontRegular,
      color: slateMid,
    });
    page.drawText(sanitizePdfText(line.amount), {
      x: pageWidth - margin - 88,
      y: rowTop - 15,
      size: 8.8,
      font: fontMono,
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
    font: fontBold,
    color: navyDeep,
  });
  page.drawText(
    sanitizePdfText(
      `Includes all listed taxes & fees  |  Contact: ${booking.contactPhone}`
    ),
    {
      x: margin + 150,
      y: y - receiptH + 12.5,
      size: 7.4,
      font: fontRegular,
      color: slateMid,
    }
  );
  page.drawText(
    sanitizePdfText(formatCurrency(booking.grandTotal, booking.currency)),
    {
      x: pageWidth - margin - 94,
      y: y - receiptH + 11.5,
      size: 12.5,
      font: fontMono,
      color: cobalt,
    }
  );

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
    size: 8.2,
    font: fontBold,
    color: white,
  });

  const carryBadge = `${booking.baggage.carryOnPieces}x ${booking.baggage.carryOnWeightKg}kg`;
  page.drawRectangle({
    x: margin + colW - 60,
    y: y - 19,
    width: 50,
    height: 14,
    color: cobalt,
  });
  page.drawText(carryBadge, {
    x: margin + colW - 52,
    y: y - 15,
    size: 7.4,
    font: fontBold,
    color: white,
  });

  const carryBullets = [
    `Allowance: ${booking.baggage.carryOnPieces} cabin bag(s), up to ${booking.baggage.carryOnWeightKg} kg each`,
    "Size limit: 55 x 40 x 23 cm + 1 small personal item",
    "Liquids & gels: max 100 ml each in 1L clear zip bag",
    "Keep power banks & spare batteries in cabin baggage",
  ];
  carryBullets.forEach((b, i) => {
    const by = y - 41 - i * 17;
    page.drawCircle({ x: margin + 13, y: by + 2.5, size: 2.1, color: cobalt });
    page.drawText(sanitizePdfText(truncateText(b, 56)), {
      x: margin + 21,
      y: by,
      size: 7.1,
      font: i === 0 ? fontBold : fontRegular,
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
    size: 8.2,
    font: fontBold,
    color: white,
  });

  const checkedBadge =
    booking.baggage.checkedPieces > 0
      ? `${booking.baggage.checkedPieces}x ${booking.baggage.checkedWeightKg}kg`
      : "Cabin Only";
  page.drawRectangle({
    x: rightX + colW - 64,
    y: y - 19,
    width: 54,
    height: 14,
    color: teal,
  });
  page.drawText(checkedBadge, {
    x: rightX + colW - 58,
    y: y - 15,
    size: 7.4,
    font: fontBold,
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
    page.drawText(sanitizePdfText(truncateText(b, 56)), {
      x: rightX + 21,
      y: by,
      size: 7.1,
      font: i === 0 ? fontBold : fontRegular,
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
    page.drawText(step.num, {
      x: sx + 13,
      y: y - 18.2,
      size: 7.4,
      font: fontBold,
      color: white,
    });
    page.drawText(step.time, {
      x: sx + 34,
      y: y - 18.2,
      size: 7.8,
      font: fontBold,
      color: step.color,
    });
    page.drawText(step.title, {
      x: sx + 8,
      y: y - 38,
      size: 8.5,
      font: fontBold,
      color: navyDeep,
    });
    page.drawText(sanitizePdfText(step.line1), {
      x: sx + 8,
      y: y - 52,
      size: 7,
      font: fontRegular,
      color: slateMid,
    });
    page.drawText(sanitizePdfText(step.line2), {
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
    font: fontBold,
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
    page.drawText(sanitizePdfText(truncateText(line, 56)), {
      x: margin + 21,
      y: ly,
      size: 7.1,
      font: idx === 0 ? fontBold : fontRegular,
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
    sanitizePdfText(`${formatCabinLabel(booking.cabinClass).toUpperCase()} PRIVILEGES`),
    {
      x: rightX + 12,
      y: y - 14.5,
      size: 8,
      font: fontBold,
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
    page.drawText(sanitizePdfText(truncateText(perk, 56)), {
      x: rightX + 21,
      y: py,
      size: 7.1,
      font: idx === 0 ? fontBold : fontRegular,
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
    size: 8.4,
    font: fontBold,
    color: gold,
  });
  page.drawText(
    "* Passports should hold at least 6 months validity beyond return travel date and match passenger names exactly.",
    {
      x: margin + 14,
      y: y - 34,
      size: 7.3,
      font: fontRegular,
      color: white,
    }
  );
  page.drawText(
    "* Travelers are responsible for verifying destination visas, transit permits, ETA/ESTA & health entry requirements.",
    {
      x: margin + 14,
      y: y - 47,
      size: 7.3,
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
    sanitizePdfText(
      `24/7 Global Support: +44 7908 160906   |   Email: meridianair@support.com   |   Booking Ref: ${booking.bookingReference}`
    ),
    {
      x: margin + 14,
      y: y - 73,
      size: 7.8,
      font: fontBold,
      color: white,
    }
  );
  page.drawText(
    sanitizePdfText(
      `Manage Booking & Live Flight Tracking: ${appOrigin.replace(/\/$/, "")}/track?bookingRef=${booking.bookingReference}`
    ),
    {
      x: margin + 14,
      y: y - 84,
      size: 7,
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
    // 1. Subtle Geometric Meridian Compass & Diagonal Security Watermark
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

    // Subtle meridian crosshairs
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
        x: 138,
        y: 300,
        size: 74,
        font: fontBold,
        color: redText,
        rotate: degrees(34),
        opacity: 0.14,
      });
    } else {
      p.drawText("MERIDIAN TRAVEL", {
        x: 102,
        y: 288,
        size: 46,
        font: fontBold,
        color: navyDeep,
        rotate: degrees(34),
        opacity: 0.055,
      });
      p.drawText(
        sanitizePdfText(
          `DIGITAL ITINERARY   |   ${booking.bookingReference}   |   VERIFIED RECORD`
        ),
        {
          x: 140,
          y: 274,
          size: 12.5,
          font: fontBold,
          color: cobalt,
          rotate: degrees(34),
          opacity: 0.075,
        }
      );
    }

    // 2. Subtle Vertical Security Micro-Print along Right Margin
    p.drawText(
      sanitizePdfText(
        `MERIDIAN INTERNATIONAL TRAVEL   *   REF ${booking.bookingReference}   *   TICKET ${booking.ticketNumber}   *   PAGE ${idx + 1}/${totalPages}`
      ),
      {
        x: pageWidth - 14,
        y: 195,
        size: 6,
        font: fontMono,
        color: navyMid,
        rotate: degrees(90),
        opacity: 0.28,
      }
    );

    // 3. Uniform Dual-Tone Footer & Page Numbering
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
      sanitizePdfText(
        `Verify online: ${verifyUrl}  |  24/7 Desk: +44 7908 160906 | meridianair@support.com`
      ),
      {
        x: margin,
        y: 32,
        size: 6.7,
        font: fontBold,
        color: navyMid,
      }
    );
    p.drawText(
      "Sample project itinerary generated by Meridian Travel - not valid for actual airline boarding.",
      {
        x: margin,
        y: 20,
        size: 6.7,
        font: fontRegular,
        color: slateMid,
      }
    );
    const pageTag = `Page ${idx + 1} of ${totalPages}`;
    p.drawText(pageTag, {
      x: pageWidth - margin - 46,
      y: 20,
      size: 7.2,
      font: fontBold,
      color: navyMid,
    });
  });

  return pdfDoc.save();
}
