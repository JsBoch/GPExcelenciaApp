import React from 'react';
import { Document, Page, Text, View, StyleSheet, PDFViewer, PDFDownloadLink } from '@react-pdf/renderer';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

const styles = StyleSheet.create({
  page: { padding: 24, fontSize: 9 },
  h1: { fontSize: 12, textAlign: 'center', marginBottom: 8, fontWeight: 'bold' },
  meta: { marginBottom: 8 },
  table: { display: 'flex', flexDirection: 'column' },
  theadRow: { flexDirection: 'row', backgroundColor: '#eee', borderBottomWidth: 1, borderColor: '#bdbdbd' },
  th: { padding: 3, fontWeight: 'bold', textAlign: 'center' },
  tbodyRow: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#e0e0e0' },
  td: { padding: 3 },
  right: { textAlign: 'right' },
  estadoTh: { fontSize: 8 },
  estadoTd: { fontSize: 8 },
  summaryBox: { marginTop: 12, padding: 8, backgroundColor: '#f2f6ff', borderWidth: 1, borderColor: '#b9c6ff' },
  summaryLine: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 3 },
  summaryLabel: { fontWeight: 'bold', fontSize: 10, width: 190, textAlign: 'right', marginRight: 10 },
  summaryValue: { fontWeight: 'bold', fontSize: 10, width: 110, textAlign: 'right' },
  positive: { color: '#137547' },
  negative: { color: '#bd2525' },
  title2: { fontSize: 10, fontWeight: 'bold', marginTop: 14, marginBottom: 5 },
  warning: { marginTop: 8, fontSize: 8, color: '#9b6200' },
});
const fmtQ = new Intl.NumberFormat('es-GT', { style: 'currency', currency: 'GTQ', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = v => { const n = Number(v ?? 0); return Number.isFinite(n) ? n : 0; };
const toDMY = value => {
  if (!value) return '';
  const s = String(value).trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
};
const toDMYRange = range => {
  const m = String(range || '').trim().match(/^(\d{4}-\d{2}-\d{2})\s+a\s+(\d{4}-\d{2}-\d{2})$/);
  return m ? `${toDMY(m[1])} a ${toDMY(m[2])}` : (range || '');
};
const Col = ({ w, children, style }) => <View style={[{ width: `${w}%` }, style]}>{children}</View>;
const sum = (totales = {}) => ({
  ventas: numero(totales.total_general),
  positivos: numero(totales.ajustes_positivos),
  negativos: numero(totales.ajustes_negativos), // El backend los devuelve con signo negativo.
  neto: numero(totales.ajustes_netos),
  ajustado: numero(totales.total_ajustado_provisional),
  conteo: Number(totales.conteo || 0),
});
const SummaryRow = ({ label, value, style }) => (
  <View style={styles.summaryLine}>
    <Text style={styles.summaryLabel}>{label}</Text>
    <Text style={[styles.summaryValue, style]}>{fmtQ.format(value)}</Text>
  </View>
);

export const ReportePrefacturacionDoc = ({ data }) => {
  const { encabezado, rows = [], ajustes = [], totales = {}, advertencia_comisiones, nota_periodo } = data || {};
  const s = sum(totales);
  return (
    <Document>
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.h1}>{encabezado?.titulo || 'REPORTE'}</Text>
        <View style={styles.meta}>
          <Text>Rango: {toDMYRange(encabezado?.rango)}</Text>
          <Text>Vendedor: {encabezado?.vendedor || 'Todos'}</Text>
          <Text>Generado: {encabezado?.generado || ''}</Text>
          <Text>Ajustes agrupados por mes comercial seleccionado</Text>
          {nota_periodo ? <Text>{nota_periodo}</Text> : null}
        </View>
        <View style={styles.table}>
          <View style={styles.theadRow} fixed>
            <Col w={12}><Text style={styles.th}>Número</Text></Col>
            <Col w={15}><Text style={styles.th}>Fecha Prefact.</Text></Col>
            <Col w={31}><Text style={styles.th}>Cliente</Text></Col>
            <Col w={16}><Text style={styles.th}>Vendedor</Text></Col>
            <Col w={15}><Text style={styles.th}>Total</Text></Col>
            <Col w={11}><Text style={[styles.th, styles.estadoTh]}>Estado</Text></Col>
          </View>
          {rows.map((r, i) => (
            <View key={`${r.idcotizacion ?? i}-${i}`} style={styles.tbodyRow} wrap={false}>
              <Col w={12}><Text style={styles.td}>{r.nocotizacion}</Text></Col>
              <Col w={15}><Text style={styles.td}>{toDMY(r.fecha_prefacturacion)}</Text></Col>
              <Col w={31}><Text style={styles.td}>{r.cliente}</Text></Col>
              <Col w={16}><Text style={styles.td}>{r.vendedor || ''}</Text></Col>
              <Col w={15}><Text style={[styles.td, styles.right]}>{fmtQ.format(numero(r.total))}</Text></Col>
              <Col w={11}><Text style={[styles.td, styles.estadoTd]}>{r.estado}</Text></Col>
            </View>
          ))}
        </View>
        <View style={styles.summaryBox} wrap={false}>
          <SummaryRow label="Ventas del período:" value={s.ventas}/>
          <View style={styles.summaryLine}><Text style={styles.summaryLabel}>Registros:</Text><Text style={styles.summaryValue}>{s.conteo}</Text></View>
          <SummaryRow label="(+) Ajustes aprobados:" value={s.positivos} style={styles.positive}/>
          <SummaryRow label="(-) Ajustes aprobados:" value={s.negativos} style={styles.negative}/>
          <SummaryRow label="(=) Total comercial provisional:" value={s.ajustado}/>
        </View>
        {advertencia_comisiones ? <Text style={styles.warning}>{advertencia_comisiones}</Text> : null}
        {ajustes.length > 0 && (
          <View>
            <Text style={styles.title2}>Ajustes aprobados asignados al mes comercial del reporte</Text>
            <View style={styles.theadRow} fixed>
              <Col w={10}><Text style={styles.th}>Ajuste</Text></Col>
              <Col w={13}><Text style={styles.th}>Cotización</Text></Col>
              <Col w={14}><Text style={styles.th}>Mes aplicación</Text></Col>
              <Col w={19}><Text style={styles.th}>Vendedor</Text></Col>
              <Col w={28}><Text style={styles.th}>Motivo</Text></Col>
              <Col w={16}><Text style={styles.th}>Diferencia</Text></Col>
            </View>
            {ajustes.map((a, i) => (
              <View key={`${a.idajuste}-${i}`} style={styles.tbodyRow} wrap={false}>
                <Col w={10}><Text style={styles.td}>#{a.idajuste}</Text></Col>
                <Col w={13}><Text style={styles.td}>{a.nocotizacion}</Text></Col>
                <Col w={14}><Text style={styles.td}>{a.periodo_aplicacion || ''}</Text></Col>
                <Col w={19}><Text style={styles.td}>{a.vendedor || ''}</Text></Col>
                <Col w={28}><Text style={styles.td}>{a.motivo || ''}</Text></Col>
                <Col w={16}><Text style={[styles.td, styles.right, numero(a.diferencia) < 0 ? styles.negative : styles.positive]}>{fmtQ.format(numero(a.diferencia))}</Text></Col>
              </View>
            ))}
          </View>
        )}
      </Page>
    </Document>
  );
};

// Vista alterna para el resumen mensual por vendedor (base provisional).
export const ReportePorVendedorDoc = ({ data }) => {
  const { encabezado, por_vendedor = [], ajustes = [], advertencia_comisiones } = data || {};
  const total = (clave) => por_vendedor.reduce((s, v) => s + numero(v[clave]), 0);
  return <Document><Page size="LETTER" style={styles.page}>
    <Text style={styles.h1}>RESUMEN COMERCIAL POR VENDEDOR</Text>
    <View style={styles.meta}>
      <Text>Período: {toDMYRange(encabezado?.rango)}</Text>
      <Text>Filtro: {encabezado?.vendedor || 'Todos'}</Text>
      <Text>Generado: {encabezado?.generado || ''}</Text>
    </View>
    <View style={styles.theadRow} fixed>
      <Col w={31}><Text style={styles.th}>Vendedor</Text></Col>
      <Col w={17}><Text style={styles.th}>Ventas</Text></Col>
      <Col w={16}><Text style={styles.th}>(+) Ajustes</Text></Col>
      <Col w={16}><Text style={styles.th}>(-) Ajustes</Text></Col>
      <Col w={20}><Text style={styles.th}>Total provisional</Text></Col>
    </View>
    {por_vendedor.map((v, i) => <View key={v.vendedor_id ?? `s-${i}`} style={styles.tbodyRow} wrap={false}>
      <Col w={31}><Text style={styles.td}>{v.vendedor}</Text></Col>
      <Col w={17}><Text style={[styles.td,styles.right]}>{fmtQ.format(numero(v.ventas))}</Text></Col>
      <Col w={16}><Text style={[styles.td,styles.right]}>{fmtQ.format(numero(v.positivos))}</Text></Col>
      <Col w={16}><Text style={[styles.td,styles.right]}>{fmtQ.format(numero(v.negativos))}</Text></Col>
      <Col w={20}><Text style={[styles.td,styles.right]}>{fmtQ.format(numero(v.total_provisional))}</Text></Col>
    </View>)}
    <View style={styles.summaryBox} wrap={false}>
      <SummaryRow label="Total ventas:" value={total('ventas')}/>
      <SummaryRow label="(+) Ajustes:" value={total('positivos')} style={styles.positive}/>
      <SummaryRow label="(-) Ajustes:" value={total('negativos')} style={styles.negative}/>
      <SummaryRow label="Total comercial provisional:" value={total('total_provisional')}/>
    </View>
    <Text style={styles.warning}>{advertencia_comisiones || 'Cifras provisionales sujetas a conciliación.'}</Text>
    <Text style={styles.title2}>Detalle de ajustes comerciales aprobados</Text>
    <View style={styles.theadRow} fixed>
      <Col w={12}><Text style={styles.th}>Ajuste</Text></Col>
      <Col w={16}><Text style={styles.th}>Cotización</Text></Col>
      <Col w={18}><Text style={styles.th}>Período</Text></Col>
      <Col w={33}><Text style={styles.th}>Vendedor</Text></Col>
      <Col w={21}><Text style={styles.th}>Diferencia</Text></Col>
    </View>
    {ajustes.map(a=><View key={a.idajuste} style={styles.tbodyRow} wrap={false}>
      <Col w={12}><Text style={styles.td}>#{a.idajuste}</Text></Col>
      <Col w={16}><Text style={styles.td}>{a.nocotizacion}</Text></Col>
      <Col w={18}><Text style={styles.td}>{a.periodo_aplicacion}</Text></Col>
      <Col w={33}><Text style={styles.td}>{a.vendedor || 'Sin asignar'}</Text></Col>
      <Col w={21}><Text style={[styles.td,styles.right]}>{fmtQ.format(numero(a.diferencia))}</Text></Col>
    </View>)}
  </Page></Document>;
};

function exportToExcel(data, agrupado = false) {
  if (!data) return;
  const { encabezado = {}, rows = [], ajustes = [], por_vendedor = [], totales = {}, advertencia_comisiones } = data;
  const wb = XLSX.utils.book_new();
  const formatMoney = '"Q"#,##0.00;[Red]("Q"#,##0.00)';
  const addSheet = (name, matrix, headersRow, moneyColumns = [], widths = []) => {
    const ws = XLSX.utils.aoa_to_sheet(matrix);
    ws['!cols'] = widths.map(wch => ({ wch }));
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: {r:headersRow,c:0}, e: {r:Math.max(headersRow, matrix.length-1),c:matrix[headersRow].length-1} }) };
    // Las celdas monetarias permanecen numéricas y pueden sumarse en Excel.
    for (let r = headersRow + 1; r < matrix.length; r++) {
      moneyColumns.forEach(c => {
        const key = XLSX.utils.encode_cell({ r, c });
        if (ws[key] && typeof ws[key].v === 'number') ws[key].z = formatMoney;
      });
    }
    XLSX.utils.book_append_sheet(wb, ws, name);
  };
  const resumen = [
    ['GP EXCELENCIA | RESUMEN COMERCIAL POR VENDEDOR'],
    [`Período: ${encabezado.rango || ''}`],
    [`Filtro: ${encabezado.vendedor || 'Todos'}`],
    ['Importes provisionales: validar conciliación antes de pagar comisiones'],
    [],
    ['Vendedor', 'Cotizaciones', 'Ventas (Q)', '(+) Ajustes (Q)', '(-) Ajustes (Q)', 'Ajuste neto (Q)', 'Total provisional (Q)'],
    ...por_vendedor.map(v => [v.vendedor, Number(v.cantidad_ventas || 0), numero(v.ventas), numero(v.positivos), numero(v.negativos), numero(v.neto), numero(v.total_provisional)]),
    ['TOTAL', rows.length, numero(totales.total_general), numero(totales.ajustes_positivos), numero(totales.ajustes_negativos), numero(totales.ajustes_netos), numero(totales.total_ajustado_provisional)],
  ];
  const wResumen = XLSX.utils.aoa_to_sheet(resumen);
  wResumen['!cols'] = [28,16,19,19,19,18,23].map(wch=>({wch}));
  wResumen['!merges'] = [{s:{r:0,c:0},e:{r:0,c:6}},{s:{r:3,c:0},e:{r:3,c:6}}];
  wResumen['!autofilter'] = { ref: `A6:G${6+por_vendedor.length}` };
  for(let row=6; row<resumen.length; row++) for(let col=2;col<=6;col++){
    const key=XLSX.utils.encode_cell({r:row,c:col});if(wResumen[key]) wResumen[key].z=formatMoney;
  }
  XLSX.utils.book_append_sheet(wb,wResumen,'Resumen vendedores');
  addSheet('Ventas', [
    ['Cotización','Fecha prefacturación','Cliente','Vendedor','Tipo de pago','Total Q','Estado'],
    ...rows.map(r=>[r.nocotizacion,toDMY(r.fecha_prefacturacion),r.cliente,r.vendedor||'',r.tipo_pago,numero(r.total),r.estado])
  ], 0, [5], [17,20,42,28,20,21,21]);
  addSheet('Ajustes aprobados', [
    ['Ajuste','Cotización','Mes aplicación','Vendedor','Cliente','Tipo','Motivo','Diferencia Q'],
    ...ajustes.map(a=>[a.idajuste,a.nocotizacion,a.periodo_aplicacion,a.vendedor||'',a.cliente||'',a.tipo_ajuste,a.motivo||'',numero(a.diferencia)])
  ], 0, [7], [12,17,20,28,42,17,46,20]);
  const info = XLSX.utils.aoa_to_sheet([
    ['GP Excelencia — Reporte comercial'],
    [`Período: ${encabezado.rango || ''}`],
    [`Generado: ${encabezado.generado || ''}`],
    ['Criterio: únicamente ajustes APROBADOS del mes de aplicación seleccionado'],
    [advertencia_comisiones || 'La base comercial requiere conciliación antes de liquidar comisiones.'],
    ['Importante: FEL y CxC no se modifican mediante este reporte.'],
  ]);
  info['!cols'] = [{wch:110}];
  XLSX.utils.book_append_sheet(wb,info,'Criterios');
  const buffer = XLSX.write(wb,{bookType:'xlsx',type:'array'});
  saveAs(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),
    `prefacturacion_${agrupado?'por_vendedor_':'detalle_'}${Date.now()}.xlsx`);
}

export default function ReportePrefacturacionPDF({ data, onClose, agrupado = false }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 1050 }}>
      <div style={{ width: '90%', height: '85%', background: '#fff', padding: 8, borderRadius: 8, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <PDFDownloadLink document={agrupado ? <ReportePorVendedorDoc data={data} /> : <ReportePrefacturacionDoc data={data} />} fileName={`cotizaciones_prefacturacion_${Date.now()}.pdf`} className="btn btn-primary">
            {({ loading }) => loading ? 'Preparando…' : 'Descargar PDF'}
          </PDFDownloadLink>
          <button className="btn btn-success" onClick={() => exportToExcel(data, agrupado)}>Descargar Excel</button>
          <button className="btn btn-secondary" onClick={onClose}>Cerrar</button>
        </div>
        <div style={{ flex: 1, minHeight: 0 }}>
          <PDFViewer width="100%" height="100%">{agrupado ? <ReportePorVendedorDoc data={data}/> : <ReportePrefacturacionDoc data={data}/>}</PDFViewer>
        </div>
      </div>
    </div>
  );
}
