import { Document, Image, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import type { Budget, Profile } from '../types/budget';
import { calculateBudgetTotals, formatMoney } from '../types/budget';

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 56,
    paddingHorizontal: 38,
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingBottom: 14,
    borderBottomWidth: 1.5,
    borderBottomColor: '#0F172A',
    marginBottom: 16,
  },
  brandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '60%',
  },
  logo: {
    width: 48,
    height: 48,
    objectFit: 'contain',
    borderRadius: 4,
  },
  businessName: {
    fontSize: 15,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    marginBottom: 2,
  },
  specialty: {
    fontSize: 9.5,
    color: '#475569',
    marginBottom: 4,
  },
  emitterMeta: {
    fontSize: 8.5,
    color: '#475569',
    lineHeight: 1.35,
  },
  docBadgeBox: {
    alignItems: 'flex-end',
    maxWidth: '36%',
  },
  docLabel: {
    fontSize: 13,
    fontFamily: 'Helvetica-Bold',
    color: '#047857',
    letterSpacing: 0.6,
  },
  docNumber: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    marginTop: 2,
  },
  docDates: {
    fontSize: 8.5,
    color: '#475569',
    marginTop: 3,
    textAlign: 'right',
  },
  clientCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 4,
    padding: 10,
    marginBottom: 14,
  },
  sectionKicker: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  clientName: {
    fontSize: 11,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    marginBottom: 2,
  },
  clientMeta: {
    fontSize: 8.8,
    color: '#334155',
    lineHeight: 1.35,
  },
  budgetTitle: {
    fontSize: 11.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    marginBottom: 8,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    color: '#FFFFFF',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  colDesc: { width: '48%', paddingRight: 6 },
  colQty: { width: '12%', textAlign: 'right', paddingRight: 6 },
  colUnit: { width: '12%', textAlign: 'left', paddingRight: 6 },
  colPrice: { width: '14%', textAlign: 'right', paddingRight: 6 },
  colTotal: { width: '14%', textAlign: 'right' },
  itemTitle: {
    fontSize: 9.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
  },
  itemDesc: {
    fontSize: 8.3,
    color: '#475569',
    marginTop: 2,
    lineHeight: 1.3,
  },
  totalsWrap: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  totalsBox: {
    width: '54%',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 4,
    padding: 10,
    backgroundColor: '#F8FAFC',
  },
  totalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 5,
    fontSize: 9,
    color: '#334155',
  },
  totalLabel: {
    flex: 1,
    paddingRight: 10,
    lineHeight: 1.3,
  },
  totalValue: {
    width: 88,
    flexShrink: 0,
    textAlign: 'right',
  },
  grandTotalLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: 5,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#94A3B8',
    fontSize: 11.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
  },
  paymentCard: {
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: '#047857',
    borderRadius: 5,
    backgroundColor: '#ECFDF5',
  },
  paymentKicker: {
    fontSize: 8.5,
    fontFamily: 'Helvetica-Bold',
    color: '#047857',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  paymentTermsText: {
    fontSize: 9.8,
    color: '#1E293B',
    lineHeight: 1.4,
  },
  paymentLabel: {
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
  },
  paymentDivider: {
    marginVertical: 6,
    borderBottomWidth: 0.75,
    borderBottomColor: '#A7F3D0',
  },
  paymentAliasLine: {
    fontSize: 10.5,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
    lineHeight: 1.35,
  },
  paymentAliasLabel: {
    fontFamily: 'Helvetica-Bold',
    color: '#065F46',
  },
  notesBox: {
    marginTop: 12,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    gap: 5,
  },
  noteText: {
    fontSize: 8.6,
    color: '#334155',
    lineHeight: 1.4,
  },
  bold: {
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
  },
  materialsNoteBox: {
    marginTop: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  watermarkFooter: {
    position: 'absolute',
    bottom: 20,
    left: 38,
    right: 38,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 6,
    fontSize: 7.5,
    color: '#94A3B8',
  },
  watermarkOverlay: {
    position: 'absolute',
    top: '39%',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.42,
  },
  watermarkStamp: {
    transform: 'rotate(-30deg)',
    borderWidth: 2,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    paddingVertical: 12,
    paddingHorizontal: 28,
    alignItems: 'center',
  },
  watermarkStampText: {
    fontSize: 30,
    fontFamily: 'Helvetica-Bold',
    color: '#CBD5E1',
    letterSpacing: 2.2,
  },
  watermarkStampSub: {
    fontSize: 10,
    fontFamily: 'Helvetica-Bold',
    color: '#CBD5E1',
    letterSpacing: 1.4,
    marginTop: 3,
  },
});

interface BudgetPdfProps {
  budget: Budget;
  profile: Profile;
}

export function BudgetPdfDocument({ budget, profile }: BudgetPdfProps) {
  const currency = profile.currency || 'ARS';
  const showLogo = profile.plan_tier !== 'free' && Boolean(profile.logo_data_url);
  const showWatermark = profile.plan_tier === 'free';
  const isPricedMaterials = budget.materials_mode === 'with_prices';
  const paymentTermsText = (budget.payment_terms || '').trim();
  const aliasCbuText = (profile.alias_cbu || '').trim();
  const showPaymentCard = Boolean(budget.show_payment_terms && (paymentTermsText || aliasCbuText));
  const notesText = (budget.notes || '').trim();
  const hasSecondaryNotes = Boolean(budget.exclude_materials_note || notesText);
  const totals = calculateBudgetTotals({
    items: budget.items,
    materials: budget.materials,
    materials_mode: budget.materials_mode,
    discount_amount: budget.discount_amount,
    incluir_iva: budget.incluir_iva,
  });

  const issueDate = new Date(budget.created_at).toLocaleDateString('es-AR');
  const expDate = budget.fecha_vencimiento
    ? new Date(`${budget.fecha_vencimiento}T12:00:00`).toLocaleDateString('es-AR')
    : '';

  return (
    <Document title={`Presupuesto ${budget.budget_number}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.brandBlock}>
            {showLogo && <Image src={profile.logo_data_url} style={styles.logo} />}
            <View>
              <Text style={styles.businessName}>
                {profile.business_name || profile.full_name || 'Prestador de Servicios'}
              </Text>
              {profile.trade_specialty ? (
                <Text style={styles.specialty}>{profile.trade_specialty}</Text>
              ) : null}
              <Text style={styles.emitterMeta}>
                {[
                  profile.cuit_dni ? `CUIT/DNI: ${profile.cuit_dni}` : '',
                  profile.phone ? `Tel: ${profile.phone}` : '',
                  profile.email ? profile.email : '',
                  profile.address ? `${profile.address}${profile.zone ? ` (${profile.zone})` : ''}` : profile.zone,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          </View>

          <View style={styles.docBadgeBox}>
            <Text style={styles.docLabel}>PRESUPUESTO</Text>
            <Text style={styles.docNumber}>{budget.budget_number}</Text>
            <Text style={styles.docDates}>Fecha: {issueDate}</Text>
            {budget.show_validity && expDate ? (
              <Text style={styles.docDates}>Válido hasta: {expDate} ({budget.validity_days} días)</Text>
            ) : null}
          </View>
        </View>

        <View style={styles.clientCard}>
          <Text style={styles.sectionKicker}>Cliente</Text>
          <Text style={styles.clientName}>{budget.client_name}</Text>
          <Text style={styles.clientMeta}>
            {[
              budget.client_cuit_dni ? `DNI / CUIT: ${budget.client_cuit_dni}` : '',
              budget.client_phone ? `Tel / WhatsApp: ${budget.client_phone}` : '',
              budget.client_zone ? `Zona: ${budget.client_zone}` : '',
              budget.client_address ? `Dirección: ${budget.client_address}` : '',
            ]
              .filter(Boolean)
              .join('   ·   ') || 'Sin datos de contacto adicionales'}
          </Text>
        </View>

        <Text style={styles.budgetTitle}>{budget.title}</Text>

        <View style={styles.tableHeader}>
          <Text style={styles.colDesc}>Descripción del trabajo</Text>
          <Text style={styles.colQty}>Cant.</Text>
          <Text style={styles.colUnit}>Unidad</Text>
          <Text style={styles.colPrice}>P. Unit.</Text>
          <Text style={styles.colTotal}>Subtotal</Text>
        </View>

        {budget.items.map((item) => {
          const lineTotal = (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);
          return (
            <View key={item.id} style={styles.tableRow} wrap={false}>
              <View style={styles.colDesc}>
                <Text style={styles.itemTitle}>{item.title}</Text>
                {item.description ? <Text style={styles.itemDesc}>{item.description}</Text> : null}
              </View>
              <Text style={styles.colQty}>{item.quantity}</Text>
              <Text style={styles.colUnit}>{item.unit}</Text>
              <Text style={styles.colPrice}>{formatMoney(item.unit_price, currency)}</Text>
              <Text style={styles.colTotal}>{formatMoney(lineTotal, currency)}</Text>
            </View>
          );
        })}

        <View style={styles.totalsWrap} wrap={false}>
          <View style={styles.totalsBox}>
            <View style={styles.totalLine}>
              <Text style={styles.totalLabel}>Subtotal Mano de Obra / Trabajos</Text>
              <Text style={styles.totalValue}>{formatMoney(totals.labor_subtotal, currency)}</Text>
            </View>
            {totals.discount > 0 && (
              <>
                <View style={styles.totalLine}>
                  <Text style={styles.totalLabel}>
                    Descuento s/ Mano de Obra
                    {budget.discount_reason ? ` (${budget.discount_reason})` : ''}
                  </Text>
                  <Text style={styles.totalValue}>-{formatMoney(totals.discount, currency)}</Text>
                </View>
                <View style={styles.totalLine}>
                  <Text style={styles.totalLabel}>Mano de Obra neta</Text>
                  <Text style={styles.totalValue}>{formatMoney(totals.labor_net, currency)}</Text>
                </View>
              </>
            )}
            {isPricedMaterials && (
              <View style={styles.totalLine}>
                <Text style={styles.totalLabel}>Subtotal Materiales</Text>
                <Text style={styles.totalValue}>
                  {formatMoney(totals.materials_subtotal, currency)}
                </Text>
              </View>
            )}
            {budget.incluir_iva && (
              <View style={styles.totalLine}>
                <Text style={styles.totalLabel}>IVA (21%)</Text>
                <Text style={styles.totalValue}>{formatMoney(totals.iva_amount, currency)}</Text>
              </View>
            )}
            <View style={styles.grandTotalLine}>
              <Text style={styles.totalLabel}>TOTAL</Text>
              <Text style={styles.totalValue}>{formatMoney(totals.total, currency)}</Text>
            </View>
            {budget.anticipo_monto > 0 && (
              <View style={[styles.totalLine, { marginTop: 6, marginBottom: 0 }]}>
                <Text style={styles.totalLabel}>Seña / Anticipo sugerido</Text>
                <Text style={styles.totalValue}>
                  {formatMoney(budget.anticipo_monto, currency)}
                </Text>
              </View>
            )}
          </View>
        </View>

        {budget.materials.length > 0 && (
          isPricedMaterials ? (
            <View style={{ marginTop: 14 }}>
              <Text style={styles.sectionKicker}>
                Detalle de materiales ({budget.materials.length} ítems)
              </Text>
              <View style={styles.tableHeader}>
                <Text style={styles.colDesc}>Material / Insumo</Text>
                <Text style={styles.colQty}>Cant.</Text>
                <Text style={styles.colUnit}>Unidad</Text>
                <Text style={styles.colPrice}>P. Unit.</Text>
                <Text style={styles.colTotal}>Subtotal</Text>
              </View>
              {budget.materials.map((mat) => {
                const unitPrice = Number(mat.unit_price) || 0;
                const matLine = mat.aporta_cliente ? 0 : (Number(mat.cantidad) || 0) * unitPrice;
                return (
                  <View key={mat.id} style={styles.tableRow} wrap={false}>
                    <View style={styles.colDesc}>
                      <Text style={styles.itemTitle}>{mat.descripcion}</Text>
                      {mat.aporta_cliente ? (
                        <Text style={styles.itemDesc}>Aporta el cliente (sin cargo)</Text>
                      ) : null}
                    </View>
                    <Text style={styles.colQty}>{mat.cantidad}</Text>
                    <Text style={styles.colUnit}>{mat.unidad}</Text>
                    <Text style={styles.colPrice}>
                      {mat.aporta_cliente ? '—' : formatMoney(unitPrice, currency)}
                    </Text>
                    <Text style={styles.colTotal}>
                      {mat.aporta_cliente ? '$0' : formatMoney(matLine, currency)}
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.materialsNoteBox}>
              <Text style={styles.sectionKicker}>
                Lista referencial de materiales ({budget.materials.length} ítems — sin precios)
              </Text>
              {budget.materials.map((mat) => (
                <Text key={mat.id} style={styles.noteText} wrap={false}>
                  • {mat.cantidad} {mat.unidad} — {mat.descripcion}
                  {mat.aporta_cliente ? ' (Aporta el cliente)' : ''}
                </Text>
              ))}
            </View>
          )
        )}

        {showPaymentCard && (
          <View style={styles.paymentCard} wrap={false}>
            <Text style={styles.paymentKicker}>
              {paymentTermsText && aliasCbuText
                ? 'Condiciones de pago y datos de cobro'
                : aliasCbuText
                  ? 'Datos de cobro / transferencia'
                  : 'Condiciones de pago'}
            </Text>
            {paymentTermsText ? (
              <Text style={styles.paymentTermsText}>
                <Text style={styles.paymentLabel}>Condiciones de pago: </Text>
                {paymentTermsText}
              </Text>
            ) : null}
            {paymentTermsText && aliasCbuText ? <View style={styles.paymentDivider} /> : null}
            {aliasCbuText ? (
              <Text style={styles.paymentAliasLine}>
                <Text style={styles.paymentAliasLabel}>Alias / CBU: </Text>
                {aliasCbuText}
              </Text>
            ) : null}
          </View>
        )}

        {hasSecondaryNotes && (
          <View style={styles.notesBox}>
            {budget.exclude_materials_note && (
              <Text style={styles.noteText} wrap={false}>
                <Text style={styles.bold}>Materiales: </Text>
                El presente presupuesto corresponde a mano de obra y no incluye materiales, salvo aclaración expresa.
              </Text>
            )}
            {notesText ? (
              <Text style={styles.noteText} wrap={false}>
                <Text style={styles.bold}>Observaciones: </Text>
                {notesText}
              </Text>
            ) : null}
          </View>
        )}

        {showWatermark && (
          <View style={styles.watermarkOverlay} fixed>
            <View style={styles.watermarkStamp}>
              <Text style={styles.watermarkStampText}>OFICIOPRO · PLAN GRATUITO</Text>
              <Text style={styles.watermarkStampSub}>VERSIÓN CON MARCA DE AGUA</Text>
            </View>
          </View>
        )}

        <View style={styles.watermarkFooter} fixed>
          <Text>
            {showWatermark
              ? 'Documento generado con OficioPro · Plan Gratuito'
              : profile.business_name || profile.full_name || 'Presupuesto comercial'}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) =>
              `Presupuesto ${budget.budget_number} · Página ${pageNumber} / ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}

export async function downloadBudgetPdf(budget: Budget, profile: Profile) {
  const blob = await pdf(<BudgetPdfDocument budget={budget} profile={profile} />).toBlob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Presupuesto_${budget.budget_number}_${budget.client_name.replace(/\s+/g, '_')}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
