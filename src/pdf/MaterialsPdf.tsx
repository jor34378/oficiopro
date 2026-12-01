import { Document, Page, StyleSheet, Text, View, pdf } from '@react-pdf/renderer';
import type { MaterialItem, Profile } from '../types/budget';
import { formatMoney } from '../types/budget';

const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 48,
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
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: '#0F172A',
    marginBottom: 14,
  },
  headerLeft: {
    maxWidth: '60%',
  },
  title: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 9,
    color: '#475569',
    marginTop: 3,
  },
  metaRight: {
    maxWidth: '36%',
    textAlign: 'right',
    fontSize: 8.5,
    color: '#475569',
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    borderLeftWidth: 1,
    borderLeftColor: '#E2E8F0',
    borderRightWidth: 1,
    borderRightColor: '#E2E8F0',
  },
  colCheck: { width: '7%' },
  colDesc: { width: '48%', paddingRight: 6 },
  colQty: { width: '13%', textAlign: 'right', paddingRight: 6 },
  colUnit: { width: '14%', paddingRight: 6 },
  colExtra: { width: '18%', textAlign: 'right' },
  checkboxSquare: {
    width: 10,
    height: 10,
    borderWidth: 1,
    borderColor: '#64748B',
    borderRadius: 2,
  },
  summaryBox: {
    marginTop: 14,
    padding: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 38,
    right: 38,
    fontSize: 7.5,
    color: '#94A3B8',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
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

interface MaterialsPdfProps {
  title: string;
  clientName?: string;
  budgetNumber?: string;
  materials: MaterialItem[];
  profile: Profile;
  includeCosts: boolean;
}

export function MaterialsPdfDocument({
  title,
  clientName,
  budgetNumber,
  materials,
  profile,
  includeCosts,
}: MaterialsPdfProps) {
  const currency = profile.currency || 'ARS';
  const totalEstimated = materials.reduce((sum, m) => {
    if (m.aporta_cliente) return sum;
    const lineCost =
      typeof m.unit_price === 'number'
        ? (Number(m.cantidad) || 0) * (Number(m.unit_price) || 0)
        : Number(m.costo_estimado) || 0;
    return sum + lineCost;
  }, 0);
  const dateStr = new Date().toLocaleDateString('es-AR');

  return (
    <Document title={`Lista de Materiales - ${title}`}>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.title}>LISTA DE MATERIALES</Text>
            <Text style={styles.subtitle}>
              {title}
              {clientName ? ` · Cliente: ${clientName}` : ''}
            </Text>
          </View>
          <View style={styles.metaRight}>
            <Text>{profile.business_name || profile.full_name}</Text>
            {budgetNumber ? <Text>Ref: {budgetNumber}</Text> : null}
            <Text>Fecha: {dateStr}</Text>
          </View>
        </View>

        <View style={styles.tableHeader}>
          <Text style={styles.colCheck}>OK</Text>
          <Text style={styles.colDesc}>Material / Especificación</Text>
          <Text style={styles.colQty}>Cant.</Text>
          <Text style={styles.colUnit}>Unidad</Text>
          <Text style={styles.colExtra}>{includeCosts ? 'Subtotal' : 'Provisión'}</Text>
        </View>

        {materials.map((m) => {
          const lineCost =
            typeof m.unit_price === 'number'
              ? (Number(m.cantidad) || 0) * (Number(m.unit_price) || 0)
              : Number(m.costo_estimado) || 0;
          return (
            <View key={m.id} style={styles.row} wrap={false}>
              <View style={styles.colCheck}>
                <View style={styles.checkboxSquare} />
              </View>
              <Text style={styles.colDesc}>{m.descripcion}</Text>
              <Text style={styles.colQty}>{m.cantidad}</Text>
              <Text style={styles.colUnit}>{m.unidad}</Text>
              <Text style={styles.colExtra}>
                {includeCosts
                  ? m.aporta_cliente
                    ? 'Aporta cliente'
                    : lineCost > 0
                      ? formatMoney(lineCost, currency)
                      : '—'
                  : m.aporta_cliente
                    ? 'Aporta cliente'
                    : 'Compra obra'}
              </Text>
            </View>
          );
        })}

        <View style={styles.summaryBox} wrap={false}>
          <Text>Total de ítems: {materials.length}</Text>
          {includeCosts ? (
            <Text style={{ fontFamily: 'Helvetica-Bold' }}>
              Subtotal materiales: {formatMoney(totalEstimated, currency)}
            </Text>
          ) : (
            <Text>Listado listo para corralón / ferretería</Text>
          )}
        </View>

        {profile.plan_tier === 'free' && (
          <View style={styles.watermarkOverlay} fixed>
            <View style={styles.watermarkStamp}>
              <Text style={styles.watermarkStampText}>OFICIOPRO · PLAN GRATUITO</Text>
              <Text style={styles.watermarkStampSub}>VERSIÓN CON MARCA DE AGUA</Text>
            </View>
          </View>
        )}

        <View style={styles.footer} fixed>
          <Text>
            {profile.plan_tier === 'free'
              ? 'Generado con OficioPro · Plan Gratuito'
              : 'Lista de compra y obra'}
          </Text>
          <Text
            render={({ pageNumber, totalPages }) => `Página ${pageNumber} / ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}

export async function downloadMaterialsPdf(params: MaterialsPdfProps) {
  const blob = await pdf(<MaterialsPdfDocument {...params} />).toBlob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  const slug = (params.budgetNumber || params.title || 'lista')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .slice(0, 40);
  anchor.download = `Materiales_${slug}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
