import { PDFDocument, StandardFonts, rgb, type RGB } from "pdf-lib";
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

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight;

  const ensureSpace = (needed: number) => {
    if (y - needed < 62) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      // Subtle top accent bar on continuation pages
      page.drawRectangle({
        x: 0,
        y: pageHeight - 8,
        width: pageWidth,
        height: 8,
        color: navyDeep,
      });
      page.drawRectangle({
        x: 0,
        y: pageHeight - 11,
        width: pageWidth,
        height: 3,
        color: gold,
      });
      y = pageHeight - 36;
    }
  };

  // --- LUXURY LAYERED TOP HEADER BANNER ---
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
  // Subtle diagonal light beam accents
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
  // Subtle concentric globe rings watermark in header center-right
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
  // Subtle meridian circle inside emblem
  page.drawCircle({
    x: logoX + 18,
    y: logoY + 18,
    size: 13,
    borderColor: skyText,
    borderWidth: 0.6,
    opacity: 0.45,
  });
  // Geometric "M" twin-wing monogram lines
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
  // Champagne gold compass star apex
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
  // Gold accent dot after MERIDIAN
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
  page.drawText("Priority Digital Boarding & Reservation Receipt", {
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

  // Route summary sub-label under status badge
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
  const verifyUrl = `${appOrigin.replace(/\/$/, "")}/verify/${booking.verificationToken}`;
  const qrPngBuffer = await QRCode.toBuffer(verifyUrl, {
    type: "png",
    width: 200,
    margin: 1,
    color: { dark: "#071730", light: "#FFFFFF" },
  });
  const qrImage = await pdfDoc.embedPng(qrPngBuffer);

  const summaryBoxH = 112;
  const stubDividerX = pageWidth - margin - 122;

  // Main left card background (soft sky tint)
  page.drawRectangle({
    x: margin,
    y: y - summaryBoxH,
    width: contentWidth,
    height: summaryBoxH,
    color: skySoft,
    borderColor: skyBorder,
    borderWidth: 1,
  });

  // Right QR Stub white background
  page.drawRectangle({
    x: stubDividerX,
    y: y - summaryBoxH,
    width: margin + contentWidth - stubDividerX,
    height: summaryBoxH,
    color: white,
    borderColor: skyBorder,
    borderWidth: 1,
  });

  // Bold cobalt vertical accent stripe on left edge of ticket card
  page.drawRectangle({
    x: margin,
    y: y - summaryBoxH,
    width: 5,
    height: summaryBoxH,
    color: cobalt,
  });

  // Classic boarding-pass perforated vertical tear line + top/bottom notch circles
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
    y: y,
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

  // Left card metadata fields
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

  // Subtle divider line inside left card
  page.drawLine({
    start: { x: margin + 18, y: y - 54 },
    end: { x: stubDividerX - 16, y: y - 54 },
    thickness: 0.6,
    color: skyBorder,
  });

  // Cabin badge + Trip Type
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
      y: y,
      size: 10.5,
      font: fontBold,
      color: navyDeep,
    });
    if (badgeLabel) {
      const bw = badgeLabel.length * 5.2 + 14;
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
        size: 7,
        font: fontBold,
        color: cobalt,
      });
    }
    y -= 9;
    page.drawLine({
      start: { x: margin, y },
      end: { x: margin + 120, y },
      thickness: 1.5,
      color: cobalt,
    });
    page.drawLine({
      start: { x: margin + 120, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.7,
      color: skyBorder,
    });
    y -= 14;
  };

  // --- SECTION: PASSENGER DETAILS ---
  drawSectionHeading(
    "PASSENGER MANIFEST",
    `${booking.passengers.length} TRAVELER${booking.passengers.length === 1 ? "" : "S"}`
  );

  // Navy header bar with gold top accent line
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
    ensureSpace(30);
    const rowH = 25;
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

    // Verified emerald dot next to passenger name
    page.drawCircle({
      x: cols[0].x + 2,
      y: y - 12.5,
      size: 2.3,
      color: greenDot,
    });
    page.drawText(sanitizePdfText(truncateText(fullName, 23)), {
      x: cols[0].x + 8,
      y: y - 15.5,
      size: 8.5,
      font: fontBold,
      color: slateDark,
    });
    page.drawText(sanitizePdfText(truncateText(formatSexLabel(pax.gender), 11)), {
      x: cols[1].x,
      y: y - 15.5,
      size: 8,
      font: fontRegular,
      color: slateDark,
    });
    page.drawText(pax.passengerType, {
      x: cols[2].x,
      y: y - 15.5,
      size: 7.8,
      font: fontBold,
      color: slateMid,
    });

    // Colorful cobalt Seat Pill
    const seatLabel = pax.seatNumber || "TBA";
    const seatPillW = Math.max(34, seatLabel.length * 6 + 14);
    page.drawRectangle({
      x: cols[3].x - 2,
      y: y - 19,
      width: seatPillW,
      height: 14,
      color: skySoft,
      borderColor: skyBorder,
      borderWidth: 0.6,
    });
    page.drawText(seatLabel, {
      x: cols[3].x + 4,
      y: y - 15,
      size: 8,
      font: fontMono,
      color: cobalt,
    });

    page.drawText(sanitizePdfText(pax.passportNumberMasked || "Not provided"), {
      x: cols[4].x,
      y: y - 15.5,
      size: 8,
      font: fontMono,
      color: slateMid,
    });
    page.drawText(sanitizePdfText(assistance), {
      x: cols[5].x,
      y: y - 15.5,
      size: 7.5,
      font: hasSpecial ? fontBold : fontRegular,
      color: hasSpecial ? teal : slateMid,
    });
    y -= rowH;
  });

  y -= 20;

  // --- SECTION: FLIGHT ITINERARY ---
  const totalSegments = booking.slices.reduce(
    (sum, s) => sum + s.segments.length,
    0
  );
  ensureSpace(105);
  drawSectionHeading(
    "FLIGHT ITINERARY",
    `${totalSegments} FLIGHT SEGMENT${totalSegments === 1 ? "" : "S"}`
  );

  for (const slice of booking.slices) {
    const isReturn = slice.sliceIndex > 0;
    const legBadgeBg = isReturn ? teal : cobalt;
    for (const seg of slice.segments) {
      ensureSpace(112);
      const airline = getAirline(seg.airlineCode);
      const brandPrimary = hexToRgb(airline?.primaryColor, navyDeep);
      const brandAccent = hexToRgb(airline?.accentColor, cobalt);

      const cardH = 98;
      // Card outer frame
      page.drawRectangle({
        x: margin,
        y: y - cardH,
        width: contentWidth,
        height: cardH,
        color: white,
        borderColor: borderGray,
        borderWidth: 0.9,
      });

      // Top segment ribbon bar
      page.drawRectangle({
        x: margin,
        y: y - 26,
        width: contentWidth,
        height: 26,
        color: slateRowAlt,
      });

      // Airline brand color left vertical stripe
      page.drawRectangle({
        x: margin,
        y: y - cardH,
        width: 4.5,
        height: cardH,
        color: brandPrimary,
      });
      // Airline accent secondary strip at top of left edge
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

      // Outbound / Return colored pill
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

      // Airline Name, Flight Number & Aircraft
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
        x: margin + 54 + slicePillW + (seg.airlineName.length + seg.flightNumber.length + 2) * 5.0 + 6,
        y: y - 16,
        size: 7.5,
        font: fontRegular,
        color: slateMid,
      });

      // Cabin Class pill on right of segment header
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

      // --- DEPARTURE BLOCK ---
      page.drawText(seg.origin, {
        x: margin + 18,
        y: y - 52,
        size: 21,
        font: fontBold,
        color: navyDeep,
      });
      page.drawText(formatTimeShort(seg.departureAt), {
        x: margin + 70,
        y: y - 50,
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
          y: y - 68,
          size: 7.5,
          font: fontRegular,
          color: slateMid,
        }
      );
      page.drawText(sanitizePdfText(formatDateReadable(seg.departureAt)), {
        x: margin + 18,
        y: y - 83,
        size: 7.8,
        font: fontBold,
        color: slateDark,
      });
      // Terminal Pill (Departure)
      const depTermText = `Terminal ${seg.originTerminal || "TBA"}`;
      const depTermW = depTermText.length * 4.6 + 12;
      page.drawRectangle({
        x: margin + 114,
        y: y - 87,
        width: depTermW,
        height: 13,
        color: skySoft,
        borderColor: skyBorder,
        borderWidth: 0.5,
      });
      page.drawText(depTermText, {
        x: margin + 120,
        y: y - 83,
        size: 7,
        font: fontBold,
        color: cobalt,
      });

      // --- MIDDLE FLIGHT ROUTE TRAJECTORY GRAPHIC ---
      const centerX = margin + contentWidth / 2;
      const lineY = y - 56;
      const lineStartX = centerX - 58;
      const lineEndX = centerX + 58;

      // Duration pill above flight line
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

      // Dashed trajectory track
      for (let dx = lineStartX + 6; dx < lineEndX - 10; dx += 6) {
        page.drawLine({
          start: { x: dx, y: lineY },
          end: { x: Math.min(dx + 3.2, lineEndX - 8), y: lineY },
          thickness: 1.2,
          color: isReturn ? teal : cobaltLight,
        });
      }
      // Origin ring & Destination solid dot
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
      // Stylized vector aircraft marker at center of route
      page.drawCircle({
        x: centerX,
        y: lineY,
        size: 7,
        color: isReturn ? teal : cobalt,
      });
      // White miniature jet fuselage + swept wings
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

      // --- ARRIVAL BLOCK ---
      const arrX = pageWidth - margin - 186;
      page.drawText(seg.destination, {
        x: arrX,
        y: y - 52,
        size: 21,
        font: fontBold,
        color: navyDeep,
      });
      page.drawText(formatTimeShort(seg.arrivalAt), {
        x: arrX + 52,
        y: y - 50,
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
          y: y - 68,
          size: 7.5,
          font: fontRegular,
          color: slateMid,
        }
      );
      page.drawText(sanitizePdfText(formatDateReadable(seg.arrivalAt)), {
        x: arrX,
        y: y - 83,
        size: 7.8,
        font: fontBold,
        color: slateDark,
      });
      // Terminal Pill (Arrival)
      const arrTermText = `Terminal ${seg.destinationTerminal || "TBA"}`;
      const arrTermW = arrTermText.length * 4.6 + 12;
      page.drawRectangle({
        x: arrX + 96,
        y: y - 87,
        width: arrTermW,
        height: 13,
        color: tealSoft,
        borderColor: teal,
        borderWidth: 0.45,
      });
      page.drawText(arrTermText, {
        x: arrX + 102,
        y: y - 83,
        size: 7,
        font: fontBold,
        color: teal,
      });

      y -= cardH + 11;
    }
  }

  y -= 8;

  // --- SECTION: COLORFUL BAGGAGE & FARE SUMMARY CARDS ---
  ensureSpace(136);
  const colW = (contentWidth - 14) / 2;
  const boxH = 114;

  // LEFT CARD: Baggage & Travel Conditions
  page.drawRectangle({
    x: margin,
    y: y - boxH,
    width: colW,
    height: boxH,
    color: slateLight,
    borderColor: borderGray,
    borderWidth: 0.8,
  });
  page.drawRectangle({
    x: margin,
    y: y - 22,
    width: colW,
    height: 22,
    color: navyMid,
  });
  page.drawRectangle({
    x: margin,
    y: y - 24,
    width: colW,
    height: 2,
    color: teal,
  });
  page.drawText("BAGGAGE & BOOKING DETAILS", {
    x: margin + 12,
    y: y - 14.5,
    size: 8.2,
    font: fontBold,
    color: white,
  });

  const drawInfoBullet = (label: string, val: string, rowY: number, accent: RGB) => {
    page.drawCircle({
      x: margin + 14,
      y: rowY + 3,
      size: 2.3,
      color: accent,
    });
    page.drawText(sanitizePdfText(label), {
      x: margin + 22,
      y: rowY,
      size: 7.4,
      font: fontBold,
      color: slateMid,
    });
    page.drawText(sanitizePdfText(truncateText(val, 50)), {
      x: margin + 22,
      y: rowY - 10,
      size: 7.4,
      font: fontBold,
      color: slateDark,
    });
  };

  drawInfoBullet("Baggage Allowance", booking.baggage.summary, y - 37, cobalt);
  drawInfoBullet(
    "Fare Conditions",
    booking.conditions.refundable
      ? "Flexible / Refundable ticket"
      : "Standard 24h free cancellation",
    y - 62,
    greenDot
  );
  drawInfoBullet(
    "Traveler Contact",
    `${booking.contactEmail} | ${booking.contactPhone}`,
    y - 87,
    gold
  );

  // RIGHT CARD: Fare Summary with Highlighted Total Band
  const rightX = margin + colW + 14;
  page.drawRectangle({
    x: rightX,
    y: y - boxH,
    width: colW,
    height: boxH,
    color: white,
    borderColor: borderGray,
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
  page.drawText(`FARE SUMMARY (${booking.currency})`, {
    x: rightX + 12,
    y: y - 14.5,
    size: 8.2,
    font: fontBold,
    color: white,
  });

  const drawFareRow = (label: string, val: string, rowY: number) => {
    page.drawText(label, {
      x: rightX + 12,
      y: rowY,
      size: 8.2,
      font: fontRegular,
      color: slateMid,
    });
    page.drawText(sanitizePdfText(val), {
      x: rightX + colW - 88,
      y: rowY,
      size: 8.8,
      font: fontMono,
      color: slateDark,
    });
  };

  drawFareRow(
    "Base Airfare",
    formatCurrency(booking.baseFareTotal, booking.currency),
    y - 40
  );
  drawFareRow(
    "Taxes & Airport Fees",
    formatCurrency(booking.taxesAndFeesTotal, booking.currency),
    y - 56
  );
  drawFareRow(
    "Platform & Desk Fee",
    formatCurrency(booking.serviceFeeTotal, booking.currency),
    y - 72
  );

  // Highlighted Cobalt-Tint Total Bar at bottom of Fare Summary card
  page.drawRectangle({
    x: rightX,
    y: y - boxH,
    width: colW,
    height: 30,
    color: skySoft,
    borderColor: skyBorder,
    borderWidth: 0.7,
  });
  page.drawText("TOTAL FARE", {
    x: rightX + 12,
    y: y - boxH + 11,
    size: 9.5,
    font: fontBold,
    color: navyDeep,
  });
  page.drawText(
    sanitizePdfText(formatCurrency(booking.grandTotal, booking.currency)),
    {
      x: rightX + colW - 92,
      y: y - boxH + 10.5,
      size: 11.5,
      font: fontMono,
      color: cobalt,
    }
  );

  // --- FOOTER BAR ---
  page.drawRectangle({
    x: margin,
    y: 46,
    width: contentWidth,
    height: 1.5,
    color: cobalt,
  });
  page.drawRectangle({
    x: margin + contentWidth * 0.65,
    y: 46,
    width: contentWidth * 0.35,
    height: 1.5,
    color: gold,
  });
  page.drawText(
    sanitizePdfText(
      `Verify online: ${verifyUrl}  |  24/7 Desk: +44 7908 160906 | meridianair@support.com`
    ),
    {
      x: margin,
      y: 32,
      size: 6.8,
      font: fontBold,
      color: navyMid,
    }
  );
  page.drawText(
    "Sample project itinerary generated by Meridian Travel - not valid for actual airline boarding.",
    {
      x: margin,
      y: 20,
      size: 6.8,
      font: fontRegular,
      color: slateMid,
    }
  );

  return pdfDoc.save();
}
