import PDFDocument from 'pdfkit';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '../db/supabase';
import { ensureProfileForUser } from './auth.service';
import { calculateBudgetFinancials, mapBudgetRow } from './budget.service';
import { mapProfileRow } from './profile.service';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type MappedBudget = ReturnType<typeof mapBudgetRow>;
export type MappedProfile = ReturnType<typeof mapProfileRow>;

function createHttpError(message: string, statusCode: number): Error & { statusCode: number } {
  const err = new Error(message) as Error & { statusCode: number };
  err.statusCode = statusCode;
  return err;
}

export function sanitizePdfFilenamePart(value: string): string {
  const cleaned = String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'sin-numero';
}

function formatPdfMoney(amount: number, currency = 'ARS'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: currency || 'ARS',
      maximumFractionDigits: safeAmount % 1 === 0 ? 0 : 2,
    }).format(safeAmount);
  } catch {
    return `$${safeAmount.toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;
  }
}

function decodeLogoDataUrl(dataUrl: string): Buffer | null {
  const match = /^data:image\/(png|jpeg|jpg);base64,([A-Za-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  try {
    const buf = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
    return buf.length > 0 && buf.length <= 500_000 ? buf : null;
  } catch {
    return null;
  }
}

export function generateBudgetPdfBuffer(
  budget: MappedBudget,
  profile: MappedProfile
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'A4',
        margins: { top: 38, bottom: 56, left: 38, right: 38 },
        bufferPages: true,
        info: {
          Title: `Presupuesto ${budget.budget_number}`,
          Author: profile.business_name || profile.full_name || 'OficioPro',
        },
      });

      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer | Uint8Array) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err: Error) => reject(err));

      const currency = profile.currency || 'ARS';
      const showLogo = profile.plan_tier !== 'free' && Boolean(profile.logo_data_url);
      const showWatermark = profile.plan_tier === 'free';
      const isPricedMaterials = budget.materials_mode === 'with_prices';
      const pageLeft = 38;
      const pageRight = doc.page.width - 38;
      const contentWidth = pageRight - pageLeft;
      const pageBottomLimit = doc.page.height - 72;

      const items = Array.isArray(budget.items)
        ? (budget.items as Array<Record<string, unknown>>)
        : [];
      const materials = Array.isArray(budget.materials)
        ? (budget.materials as Array<Record<string, unknown>>)
        : [];

      const totals = calculateBudgetFinancials({
        items: items.map((it) => ({
          quantity: Number(it.quantity) || 0,
          unit_price: Number(it.unit_price) || 0,
        })),
        materials: materials.map((mat) => ({
          cantidad: Number(mat.cantidad) || 0,
          unit_price: typeof mat.unit_price === 'number' ? mat.unit_price : Number(mat.unit_price) || 0,
          aporta_cliente: Boolean(mat.aporta_cliente),
        })),
        materials_mode: budget.materials_mode,
        discount_amount: budget.discount_amount,
        incluir_iva: budget.incluir_iva,
        anticipo_monto: budget.anticipo_monto,
        anticipo_cobrado: budget.anticipo_cobrado,
      });

      const parsedCreated = new Date(budget.created_at);
      const issueDate = Number.isNaN(parsedCreated.getTime())
        ? new Date().toLocaleDateString('es-AR')
        : parsedCreated.toLocaleDateString('es-AR');

      let expDate = '';
      if (budget.fecha_vencimiento) {
        const parsedExp = new Date(`${budget.fecha_vencimiento}T12:00:00`);
        if (!Number.isNaN(parsedExp.getTime())) {
          expDate = parsedExp.toLocaleDateString('es-AR');
        }
      }

      let y = 38;

      // --- Header ---
      let brandTextX = pageLeft;
      const brandMaxWidth = contentWidth * 0.62;
      if (showLogo) {
        const logoBuf = decodeLogoDataUrl(profile.logo_data_url);
        if (logoBuf) {
          try {
            doc.image(logoBuf, pageLeft, y, { fit: [46, 46] });
            brandTextX = pageLeft + 56;
          } catch {
            // ignore corrupt or unsupported image bytes
          }
        }
      }

      const rightColX = pageLeft + contentWidth * 0.64;
      const rightColW = contentWidth * 0.36;

      let leftY = y;
      const businessName =
        profile.business_name || profile.full_name || 'Prestador de Servicios';
      doc
        .font('Helvetica-Bold')
        .fontSize(15)
        .fillColor('#0F172A')
        .text(businessName, brandTextX, leftY, {
          width: Math.max(120, brandMaxWidth - (brandTextX - pageLeft)),
        });
      leftY = doc.y + 2;

      if (profile.trade_specialty) {
        doc
          .font('Helvetica')
          .fontSize(9.5)
          .fillColor('#475569')
          .text(profile.trade_specialty, brandTextX, leftY, {
            width: Math.max(120, brandMaxWidth - (brandTextX - pageLeft)),
          });
        leftY = doc.y + 3;
      }

      const emitterMeta = [
        profile.cuit_dni ? `CUIT/DNI: ${profile.cuit_dni}` : '',
        profile.phone ? `Tel: ${profile.phone}` : '',
        profile.email ? profile.email : '',
        profile.address
          ? `${profile.address}${profile.zone ? ` (${profile.zone})` : ''}`
          : profile.zone,
      ]
        .filter(Boolean)
        .join(' · ');

      if (emitterMeta) {
        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor('#475569')
          .text(emitterMeta, brandTextX, leftY, {
            width: Math.max(120, brandMaxWidth - (brandTextX - pageLeft)),
            lineGap: 1.5,
          });
        leftY = doc.y;
      }

      let rightY = y;
      doc
        .font('Helvetica-Bold')
        .fontSize(13)
        .fillColor('#047857')
        .text('PRESUPUESTO', rightColX, rightY, { width: rightColW, align: 'right' });
      rightY = doc.y + 2;

      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#0F172A')
        .text(budget.budget_number, rightColX, rightY, { width: rightColW, align: 'right' });
      rightY = doc.y + 3;

      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#475569')
        .text(`Fecha: ${issueDate}`, rightColX, rightY, { width: rightColW, align: 'right' });
      rightY = doc.y + 2;

      if (budget.show_validity && expDate) {
        doc
          .font('Helvetica')
          .fontSize(8.5)
          .fillColor('#475569')
          .text(`Válido hasta: ${expDate} (${budget.validity_days} días)`, rightColX, rightY, {
            width: rightColW,
            align: 'right',
          });
        rightY = doc.y;
      }

      y = Math.max(leftY, rightY, showLogo ? y + 48 : y) + 12;
      doc
        .moveTo(pageLeft, y)
        .lineTo(pageRight, y)
        .lineWidth(1.5)
        .strokeColor('#0F172A')
        .stroke();
      y += 14;

      // --- Client Card ---
      const clientMeta =
        [
          budget.client_cuit_dni ? `DNI / CUIT: ${budget.client_cuit_dni}` : '',
          budget.client_phone ? `Tel / WhatsApp: ${budget.client_phone}` : '',
          budget.client_zone ? `Zona: ${budget.client_zone}` : '',
          budget.client_address ? `Dirección: ${budget.client_address}` : '',
        ]
          .filter(Boolean)
          .join('   ·   ') || 'Sin datos de contacto adicionales';

      doc.font('Helvetica-Bold').fontSize(11);
      const clientNameH = doc.heightOfString(budget.client_name || 'Cliente', {
        width: contentWidth - 20,
      });
      doc.font('Helvetica').fontSize(8.8);
      const clientMetaH = doc.heightOfString(clientMeta, { width: contentWidth - 20 });
      const clientCardH = 10 + 12 + clientNameH + 4 + clientMetaH + 10;

      doc
        .roundedRect(pageLeft, y, contentWidth, clientCardH, 4)
        .fillAndStroke('#F8FAFC', '#E2E8F0');
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor('#64748B')
        .text('CLIENTE', pageLeft + 10, y + 9, { width: contentWidth - 20 });
      doc
        .font('Helvetica-Bold')
        .fontSize(11)
        .fillColor('#0F172A')
        .text(budget.client_name || 'Cliente', pageLeft + 10, y + 21, {
          width: contentWidth - 20,
        });
      doc
        .font('Helvetica')
        .fontSize(8.8)
        .fillColor('#334155')
        .text(clientMeta, pageLeft + 10, y + 23 + clientNameH, { width: contentWidth - 20 });

      y += clientCardH + 14;

      // --- Budget Title ---
      doc
        .font('Helvetica-Bold')
        .fontSize(11.5)
        .fillColor('#0F172A')
        .text(budget.title || 'Presupuesto de trabajo', pageLeft, y, { width: contentWidth });
      y = doc.y + 8;

      // --- Shared 5-column table geometry ---
      const colDescW = contentWidth * 0.46;
      const colQtyW = contentWidth * 0.1;
      const colUnitW = contentWidth * 0.12;
      const colPriceW = contentWidth * 0.16;
      const colTotalW = contentWidth * 0.16;

      const colDescX = pageLeft + 8;
      const colQtyX = pageLeft + colDescW;
      const colUnitX = colQtyX + colQtyW + 4;
      const colPriceX = colUnitX + colUnitW;
      const colTotalX = colPriceX + colPriceW;

      const drawTableHeader = (topY: number, descLabel: string): number => {
        const headerH = 22;
        doc.rect(pageLeft, topY, contentWidth, headerH).fill('#0F172A');
        doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#FFFFFF');
        doc.text(descLabel, colDescX, topY + 6, { width: colDescW - 12 });
        doc.text('Cant.', colQtyX, topY + 6, { width: colQtyW - 4, align: 'right' });
        doc.text('Unidad', colUnitX, topY + 6, { width: colUnitW - 4, align: 'left' });
        doc.text('P. Unit.', colPriceX, topY + 6, { width: colPriceW - 6, align: 'right' });
        doc.text('Subtotal', colTotalX, topY + 6, { width: colTotalW - 8, align: 'right' });
        return topY + headerH;
      };

      // --- Items Table ---
      y = drawTableHeader(y, 'Descripción del trabajo');

      for (const item of items) {
        const itemTitle = String(item.title ?? '');
        const itemDesc = String(item.description ?? '');
        const qty = Number(item.quantity) || 0;
        const unit = String(item.unit ?? '');
        const unitPrice = Number(item.unit_price) || 0;
        const lineTotal = qty * unitPrice;

        doc.font('Helvetica-Bold').fontSize(9.5);
        const titleH = doc.heightOfString(itemTitle || ' ', { width: colDescW - 14 });
        doc.font('Helvetica').fontSize(8.3);
        const descH = itemDesc
          ? doc.heightOfString(itemDesc, { width: colDescW - 14 }) + 3
          : 0;
        const rowH = Math.max(24, titleH + descH + 14);

        if (y + rowH > pageBottomLimit) {
          doc.addPage();
          y = 38;
          y = drawTableHeader(y, 'Descripción del trabajo');
        }

        doc
          .rect(pageLeft, y, contentWidth, rowH)
          .lineWidth(0.75)
          .strokeColor('#E2E8F0')
          .stroke();

        doc
          .font('Helvetica-Bold')
          .fontSize(9.5)
          .fillColor('#0F172A')
          .text(itemTitle, colDescX, y + 7, { width: colDescW - 14 });

        if (itemDesc) {
          doc
            .font('Helvetica')
            .fontSize(8.3)
            .fillColor('#475569')
            .text(itemDesc, colDescX, y + 7 + titleH + 2, { width: colDescW - 14 });
        }

        doc.font('Helvetica').fontSize(9).fillColor('#0F172A');
        doc.text(String(qty), colQtyX, y + 7, { width: colQtyW - 4, align: 'right' });
        doc.text(unit, colUnitX, y + 7, { width: colUnitW - 4, align: 'left' });
        doc.text(formatPdfMoney(unitPrice, currency), colPriceX, y + 7, {
          width: colPriceW - 6,
          align: 'right',
        });
        doc.text(formatPdfMoney(lineTotal, currency), colTotalX, y + 7, {
          width: colTotalW - 8,
          align: 'right',
        });

        y += rowH;
      }

      y += 12;

      // --- Totals Box ---
      const totalsLines: Array<{ label: string; value: string }> = [
        {
          label: 'Subtotal Mano de Obra / Trabajos',
          value: formatPdfMoney(totals.labor_subtotal, currency),
        },
      ];
      if (totals.discount > 0) {
        totalsLines.push({
          label: `Descuento s/ Mano de Obra${budget.discount_reason ? ` (${budget.discount_reason})` : ''}`,
          value: `-${formatPdfMoney(totals.discount, currency)}`,
        });
        totalsLines.push({
          label: 'Mano de Obra neta',
          value: formatPdfMoney(totals.labor_net, currency),
        });
      }
      if (isPricedMaterials) {
        totalsLines.push({
          label: 'Subtotal Materiales',
          value: formatPdfMoney(totals.materials_subtotal, currency),
        });
      }
      if (budget.incluir_iva) {
        totalsLines.push({
          label: 'IVA (21%)',
          value: formatPdfMoney(totals.iva_amount, currency),
        });
      }

      const totalsBoxW = contentWidth * 0.54;
      const totalsBoxX = pageRight - totalsBoxW;
      const totalsPadX = 10;
      const totalsGap = 10;
      const totalsInnerW = totalsBoxW - totalsPadX * 2;
      const totalsValueW = Math.max(82, totalsInnerW * 0.34);
      const totalsLabelW = totalsInnerW - totalsValueW - totalsGap;
      const totalsLabelX = totalsBoxX + totalsPadX;
      const totalsValueX = totalsLabelX + totalsLabelW + totalsGap;
      const hasAnticipo = Number(budget.anticipo_monto) > 0;

      doc.font('Helvetica').fontSize(8.8);
      const totalsLinesHeights = totalsLines.map((line) => {
        const labelH = doc.heightOfString(line.label, { width: totalsLabelW, lineGap: 1.5 });
        const valueH = doc.heightOfString(line.value, { width: totalsValueW });
        return Math.max(15, labelH, valueH) + 5;
      });
      const totalsLinesTotalH = totalsLinesHeights.reduce((acc, h) => acc + h, 0);
      const totalsBoxH = 14 + totalsLinesTotalH + 28 + (hasAnticipo ? 18 : 0);

      if (y + totalsBoxH > pageBottomLimit) {
        doc.addPage();
        y = 38;
      }

      doc
        .roundedRect(totalsBoxX, y, totalsBoxW, totalsBoxH, 4)
        .lineWidth(0.75)
        .fillAndStroke('#F8FAFC', '#CBD5E1');

      let ty = y + 10;
      totalsLines.forEach((line, idx) => {
        doc.font('Helvetica').fontSize(8.8).fillColor('#334155');
        doc.text(line.label, totalsLabelX, ty, { width: totalsLabelW, lineGap: 1.5 });
        doc.text(line.value, totalsValueX, ty, {
          width: totalsValueW,
          align: 'right',
        });
        ty += totalsLinesHeights[idx];
      });

      doc
        .moveTo(totalsLabelX, ty + 1)
        .lineTo(totalsBoxX + totalsBoxW - totalsPadX, ty + 1)
        .lineWidth(0.8)
        .strokeColor('#94A3B8')
        .stroke();
      ty += 7;

      doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#0F172A');
      doc.text('TOTAL', totalsLabelX, ty, { width: totalsLabelW });
      doc.text(formatPdfMoney(totals.total, currency), totalsValueX, ty, {
        width: totalsValueW,
        align: 'right',
      });
      ty += 19;

      if (hasAnticipo) {
        doc.font('Helvetica').fontSize(8.8).fillColor('#334155');
        doc.text('Seña / Anticipo sugerido', totalsLabelX, ty, {
          width: totalsLabelW,
        });
        doc.text(formatPdfMoney(Number(budget.anticipo_monto), currency), totalsValueX, ty, {
          width: totalsValueW,
          align: 'right',
        });
      }

      y += totalsBoxH + 14;

      // --- Materials ---
      if (materials.length > 0) {
        if (isPricedMaterials) {
          if (y + 52 > pageBottomLimit) {
            doc.addPage();
            y = 38;
          }
          doc
            .font('Helvetica-Bold')
            .fontSize(8)
            .fillColor('#64748B')
            .text(`DETALLE DE MATERIALES (${materials.length} ÍTEMS)`, pageLeft, y, {
              width: contentWidth,
            });
          y = doc.y + 5;
          y = drawTableHeader(y, 'Material / Insumo');

          for (const mat of materials) {
            const desc = String(mat.descripcion ?? '');
            const qty = Number(mat.cantidad) || 0;
            const unit = String(mat.unidad ?? '');
            const byClient = Boolean(mat.aporta_cliente);
            const unitPrice = Number(mat.unit_price) || 0;
            const matLine = byClient ? 0 : qty * unitPrice;

            doc.font('Helvetica-Bold').fontSize(9.2);
            const titleH = doc.heightOfString(desc || ' ', { width: colDescW - 14 });
            doc.font('Helvetica').fontSize(8.1);
            const noteH = byClient
              ? doc.heightOfString('Aporta el cliente (sin cargo)', { width: colDescW - 14 }) + 2
              : 0;
            const rowH = Math.max(24, titleH + noteH + 14);

            if (y + rowH > pageBottomLimit) {
              doc.addPage();
              y = 38;
              y = drawTableHeader(y, 'Material / Insumo');
            }

            doc
              .rect(pageLeft, y, contentWidth, rowH)
              .lineWidth(0.75)
              .strokeColor('#E2E8F0')
              .stroke();

            doc
              .font('Helvetica-Bold')
              .fontSize(9.2)
              .fillColor('#0F172A')
              .text(desc, colDescX, y + 7, { width: colDescW - 14 });

            if (byClient) {
              doc
                .font('Helvetica')
                .fontSize(8.1)
                .fillColor('#475569')
                .text('Aporta el cliente (sin cargo)', colDescX, y + 7 + titleH + 2, {
                  width: colDescW - 14,
                });
            }

            doc.font('Helvetica').fontSize(9).fillColor('#0F172A');
            doc.text(String(qty), colQtyX, y + 7, { width: colQtyW - 4, align: 'right' });
            doc.text(unit, colUnitX, y + 7, { width: colUnitW - 4, align: 'left' });
            doc.text(byClient ? '—' : formatPdfMoney(unitPrice, currency), colPriceX, y + 7, {
              width: colPriceW - 6,
              align: 'right',
            });
            doc.text(byClient ? '$0' : formatPdfMoney(matLine, currency), colTotalX, y + 7, {
              width: colTotalW - 8,
              align: 'right',
            });

            y += rowH;
          }

          y += 12;
        } else {
          const matLines = materials.map((mat) => {
            const qty = Number(mat.cantidad) || 0;
            const unit = String(mat.unidad ?? '');
            const desc = String(mat.descripcion ?? '');
            const byClient = Boolean(mat.aporta_cliente) ? ' (Aporta el cliente)' : '';
            return `• ${qty} ${unit} — ${desc}${byClient}`;
          });

          doc.font('Helvetica').fontSize(8.6);
          const totalMatTextH = matLines.reduce(
            (acc, line) => acc + doc.heightOfString(line, { width: contentWidth - 20 }) + 3,
            0
          );
          const matBoxH = 26 + totalMatTextH + 8;
          const singlePageAvailableH = pageBottomLimit - 38;

          if (matBoxH <= singlePageAvailableH) {
            if (y + matBoxH > pageBottomLimit) {
              doc.addPage();
              y = 38;
            }

            doc
              .roundedRect(pageLeft, y, contentWidth, matBoxH, 4)
              .lineWidth(0.75)
              .fillAndStroke('#FFFFFF', '#E2E8F0');

            doc
              .font('Helvetica-Bold')
              .fontSize(8)
              .fillColor('#64748B')
              .text(
                `LISTA REFERENCIAL DE MATERIALES (${materials.length} ÍTEMS — SIN PRECIOS)`,
                pageLeft + 10,
                y + 9,
                { width: contentWidth - 20 }
              );

            let my = y + 23;
            doc.font('Helvetica').fontSize(8.6).fillColor('#334155');
            for (const line of matLines) {
              doc.text(line, pageLeft + 10, my, { width: contentWidth - 20 });
              my = doc.y + 3;
            }

            y += matBoxH + 12;
          } else {
            if (y + 36 > pageBottomLimit) {
              doc.addPage();
              y = 38;
            }
            doc
              .font('Helvetica-Bold')
              .fontSize(8)
              .fillColor('#64748B')
              .text(
                `LISTA REFERENCIAL DE MATERIALES (${materials.length} ÍTEMS — SIN PRECIOS)`,
                pageLeft,
                y,
                { width: contentWidth }
              );
            y = doc.y + 6;
            doc.font('Helvetica').fontSize(8.6).fillColor('#334155');
            for (const line of matLines) {
              const lineH = doc.heightOfString(line, { width: contentWidth }) + 3;
              if (y + lineH > pageBottomLimit) {
                doc.addPage();
                y = 38;
              }
              doc.text(line, pageLeft, y, { width: contentWidth });
              y = doc.y + 3;
            }
            y += 10;
          }
        }
      }

      // --- Highlighted Payment Terms & Alias/CBU Card ---
      const paymentTermsText = String(budget.payment_terms || '').trim();
      const aliasCbuText = String(profile.alias_cbu || '').trim();
      const showPaymentCard = Boolean(
        budget.show_payment_terms && (paymentTermsText || aliasCbuText)
      );

      if (showPaymentCard) {
        const cardPadX = 12;
        const cardPadY = 10;
        const innerW = contentWidth - cardPadX * 2;
        const kickerText =
          paymentTermsText && aliasCbuText
            ? 'CONDICIONES DE PAGO Y DATOS DE COBRO'
            : aliasCbuText
              ? 'DATOS DE COBRO / TRANSFERENCIA'
              : 'CONDICIONES DE PAGO';

        doc.font('Helvetica-Bold').fontSize(8.5);
        const kickerH = doc.heightOfString(kickerText, { width: innerW });

        let termsH = 0;
        if (paymentTermsText) {
          doc.font('Helvetica').fontSize(9.8);
          termsH = doc.heightOfString(`Condiciones de pago: ${paymentTermsText}`, {
            width: innerW,
            lineGap: 1.5,
          });
        }

        let aliasH = 0;
        if (aliasCbuText) {
          doc.font('Helvetica-Bold').fontSize(10.5);
          aliasH = doc.heightOfString(`Alias / CBU: ${aliasCbuText}`, {
            width: innerW,
            lineGap: 1.5,
          });
        }

        const dividerGap = paymentTermsText && aliasCbuText ? 12 : 0;
        const paymentCardH =
          cardPadY +
          kickerH +
          6 +
          termsH +
          dividerGap +
          aliasH +
          cardPadY;

        if (y + paymentCardH > pageBottomLimit && paymentCardH <= pageBottomLimit - 38) {
          doc.addPage();
          y = 38;
        }

        doc
          .roundedRect(pageLeft, y, contentWidth, paymentCardH, 5)
          .lineWidth(1.4)
          .fillAndStroke('#ECFDF5', '#047857');

        let py = y + cardPadY;
        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor('#047857')
          .text(kickerText, pageLeft + cardPadX, py, { width: innerW });
        py = doc.y + 6;

        if (paymentTermsText) {
          doc
            .font('Helvetica-Bold')
            .fontSize(9.8)
            .fillColor('#0F172A')
            .text('Condiciones de pago: ', pageLeft + cardPadX, py, {
              width: innerW,
              lineGap: 1.5,
              continued: true,
            })
            .font('Helvetica')
            .fillColor('#1E293B')
            .text(paymentTermsText, { width: innerW, lineGap: 1.5 });
          py = doc.y;
        }

        if (paymentTermsText && aliasCbuText) {
          py += 5;
          doc
            .moveTo(pageLeft + cardPadX, py)
            .lineTo(pageRight - cardPadX, py)
            .lineWidth(0.75)
            .strokeColor('#A7F3D0')
            .stroke();
          py += 6;
        }

        if (aliasCbuText) {
          doc
            .font('Helvetica-Bold')
            .fontSize(10.5)
            .fillColor('#065F46')
            .text('Alias / CBU: ', pageLeft + cardPadX, py, {
              width: innerW,
              lineGap: 1.5,
              continued: true,
            })
            .font('Helvetica-Bold')
            .fillColor('#0F172A')
            .text(aliasCbuText, { width: innerW, lineGap: 1.5 });
        }

        y += paymentCardH + 12;
      }

      // --- Secondary Notes ---
      const noteEntries: Array<{ prefix: string; body: string }> = [];
      if (budget.exclude_materials_note) {
        noteEntries.push({
          prefix: 'Materiales: ',
          body: 'El presente presupuesto corresponde a mano de obra y no incluye materiales, salvo aclaración expresa.',
        });
      }
      if (String(budget.notes || '').trim()) {
        noteEntries.push({ prefix: 'Observaciones: ', body: String(budget.notes).trim() });
      }

      if (noteEntries.length > 0) {
        if (y + 34 > pageBottomLimit) {
          doc.addPage();
          y = 38;
        }
        doc
          .moveTo(pageLeft, y)
          .lineTo(pageRight, y)
          .lineWidth(0.75)
          .strokeColor('#E2E8F0')
          .stroke();
        y += 9;

        for (const entry of noteEntries) {
          doc.font('Helvetica').fontSize(8.6);
          const entryH = doc.heightOfString(`${entry.prefix}${entry.body}`, {
            width: contentWidth,
          });
          if (y + entryH + 6 > pageBottomLimit) {
            doc.addPage();
            y = 38;
          }
          doc
            .font('Helvetica-Bold')
            .fontSize(8.6)
            .fillColor('#0F172A')
            .text(entry.prefix, pageLeft, y, { width: contentWidth, continued: true })
            .font('Helvetica')
            .fillColor('#334155')
            .text(entry.body, { width: contentWidth });
          y = doc.y + 5;
        }
      }

      // --- Watermark & Footer on all pages ---
      const range = doc.bufferedPageRange();
      for (let i = range.start; i < range.start + range.count; i++) {
        doc.switchToPage(i);
        const prevBottomMargin = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;

        const pageNum = i - range.start + 1;
        const totalPages = range.count;

        if (showWatermark) {
          doc.save();
          doc.opacity(0.36);
          doc.translate(doc.page.width / 2, doc.page.height / 2);
          doc.rotate(-30);
          doc
            .roundedRect(-215, -34, 430, 68, 6)
            .lineWidth(2)
            .strokeColor('#CBD5E1')
            .stroke();
          doc
            .font('Helvetica-Bold')
            .fontSize(24)
            .fillColor('#CBD5E1')
            .text('OFICIOPRO · PLAN GRATUITO', -210, -21, {
              width: 420,
              align: 'center',
              lineBreak: false,
            });
          doc
            .font('Helvetica-Bold')
            .fontSize(9.5)
            .fillColor('#CBD5E1')
            .text('VERSIÓN CON MARCA DE AGUA', -210, 11, {
              width: 420,
              align: 'center',
              lineBreak: false,
            });
          doc.restore();
        }

        const footerY = doc.page.height - 34;
        doc
          .moveTo(pageLeft, footerY - 6)
          .lineTo(pageRight, footerY - 6)
          .lineWidth(0.75)
          .strokeColor('#E2E8F0')
          .stroke();

        const footerLeft = showWatermark
          ? 'Documento generado con OficioPro · Plan Gratuito'
          : profile.business_name || profile.full_name || 'Presupuesto comercial';

        doc
          .font('Helvetica')
          .fontSize(7.5)
          .fillColor('#94A3B8')
          .text(footerLeft, pageLeft, footerY, {
            width: contentWidth * 0.55,
            lineBreak: false,
          });
        doc
          .font('Helvetica')
          .fontSize(7.5)
          .fillColor('#94A3B8')
          .text(
            `Presupuesto ${budget.budget_number} · Página ${pageNum} / ${totalPages}`,
            pageLeft + contentWidth * 0.55,
            footerY,
            {
              width: contentWidth * 0.45,
              align: 'right',
              lineBreak: false,
            }
          );

        doc.page.margins.bottom = prevBottomMargin;
      }

      doc.end();
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

export async function getBudgetPdfForUser(
  supabase: SupabaseClient,
  user: User,
  rawId: string
): Promise<{ buffer: Buffer; filename: string; budgetNumber: string }> {
  const id = String(rawId || '').trim();
  if (!UUID_PATTERN.test(id)) {
    throw createHttpError('Presupuesto no encontrado.', 404);
  }

  const { data: ownBudget, error: ownErr } = await supabase
    .from('budgets')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (ownErr) {
    throw createHttpError(ownErr.message || 'No se pudo consultar el presupuesto.', 500);
  }

  if (!ownBudget) {
    const adminClient = createSupabaseAdminClient();
    if (adminClient) {
      const { data: anyBudget, error: adminErr } = await adminClient
        .from('budgets')
        .select('id, user_id')
        .eq('id', id)
        .maybeSingle();

      if (!adminErr && anyBudget && String(anyBudget.user_id) !== user.id) {
        throw createHttpError('No tenés permiso para descargar este presupuesto.', 403);
      }
    }

    throw createHttpError('Presupuesto no encontrado.', 404);
  }

  if (String(ownBudget.user_id) !== user.id) {
    throw createHttpError('No tenés permiso para descargar este presupuesto.', 403);
  }

  const profileRow = await ensureProfileForUser(supabase, user);
  const budget = mapBudgetRow(ownBudget as Record<string, unknown>);
  const profile = mapProfileRow(profileRow);

  const buffer = await generateBudgetPdfBuffer(budget, profile);
  const safeBudgetNumber = sanitizePdfFilenamePart(budget.budget_number || id);

  return {
    buffer,
    filename: `Presupuesto-${safeBudgetNumber}.pdf`,
    budgetNumber: budget.budget_number,
  };
}
