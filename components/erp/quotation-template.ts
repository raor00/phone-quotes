import { getLocalDateString } from '@/lib/utils'
import type { QuotationFaults } from '@/lib/quotation-utils'

interface QuotationPrintData {
  clienteNombre: string
  clienteCedula: string
  vendedorNombre: string
  imei: string
  modelo: string
  gb: number
  bateria: number
  fecha: string
  precioVentaReferencia: number
  precioBaseRecepcion: number
  totalDescuento: number
  precioFinalRecepcion: number
  puntaje: number
  fallas: QuotationFaults
  observaciones?: string
  answers?: Record<string, string | number | boolean | null | undefined>
  ruleBreakdown?: Array<{
    notes?: string | null
    question_key: string
    deduction_amount: number
  }>
}

const faultLabels: Record<keyof QuotationFaults, string> = {
  pantalla: 'Pantalla con falla',
  bateria: 'Bateria con falla',
  faceId: 'Face ID con falla',
  camara: 'Camara con falla',
  tapaTrasera: 'Tapa trasera con dano',
  botones: 'Botones con falla',
  parlantesMic: 'Parlantes / Microfono con falla',
  puertoCarga: 'Puerto de carga con falla',
  senal: 'Problema de senal/red',
  danoAgua: 'Dano por agua',
  noEnciende: 'Equipo no enciende',
}

export function printQuotation(data: QuotationPrintData) {
  const selectedFaults = (Object.keys(data.fallas) as Array<keyof QuotationFaults>)
    .filter((k) => data.fallas[k])
    .map((k) => faultLabels[k])

  const quoteDate = data.fecha || getLocalDateString()

  const answerLabels: Record<string, string> = {
    faceIdFunciona: 'Face ID funciona',
    historialPiezaCambiada: 'Historial de pieza cambiada',
    pantallaCambiada: 'Pantalla cambiada',
    cajaOriginal: 'Posee caja original',
    detallesFisicos: 'Detalles fisicos',
  }
  const answerEntries = Object.entries(data.answers || {})
    .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '')

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Cotizacion - ${data.modelo}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body { font-family: Arial, sans-serif; color: #111; font-size: 12px; }
    .box { border: 1px solid #1f2937; border-radius: 8px; padding: 12px; margin-bottom: 10px; }
    .title { font-size: 18px; font-weight: 700; margin-bottom: 6px; }
    .subtitle { font-size: 12px; color: #374151; margin-bottom: 8px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 18px; }
    .row { margin-bottom: 6px; }
    .label { font-weight: 700; color: #111827; }
    .value { color: #111827; }
    .money { font-size: 16px; font-weight: 800; }
    .ok { color: #065f46; }
    .warn { color: #92400e; }
    .muted { color: #6b7280; font-size: 11px; }
    ul { margin: 6px 0 0 18px; padding: 0; }
    li { margin-bottom: 4px; }
    .agreement { font-size: 11px; line-height: 1.45; color: #111827; white-space: pre-line; }
    .footer { margin-top: 18px; display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
    .sign-wrap { display: flex; flex-direction: column; gap: 8px; }
    .sign { border-top: 1px solid #111827; padding-top: 4px; text-align: center; font-size: 11px; min-height: 24px; }
    .fingerprint { border: 1px dashed #6b7280; border-radius: 8px; height: 64px; display:flex; align-items:center; justify-content:center; font-size: 10px; color: #6b7280; }
  </style>
</head>
<body>
  <div class="box">
    <div class="title">Cotizacion de Recepcion de Equipo</div>
    <div class="subtitle">Fecha: ${quoteDate}</div>
    <div class="grid">
      <div class="row"><span class="label">Cliente:</span> <span class="value">${data.clienteNombre}</span></div>
      <div class="row"><span class="label">Cedula:</span> <span class="value">${data.clienteCedula}</span></div>
      <div class="row"><span class="label">Vendedor:</span> <span class="value">${data.vendedorNombre}</span></div>
      <div class="row"><span class="label">IMEI:</span> <span class="value">${data.imei}</span></div>
      <div class="row"><span class="label">Modelo:</span> <span class="value">${data.modelo}</span></div>
      <div class="row"><span class="label">Capacidad:</span> <span class="value">${data.gb} GB</span></div>
      <div class="row"><span class="label">Bateria:</span> <span class="value">${data.bateria}%</span></div>
      <div class="row"><span class="label">Puntaje:</span> <span class="value">${data.puntaje}/10</span></div>
    </div>
  </div>

  <div class="box">
    <div class="row"><span class="label">Precio venta referencia:</span> <span class="money">$${data.precioVentaReferencia.toFixed(2)}</span></div>
    <div class="row"><span class="label">Valor base recepcion (10/10):</span> <span class="money ok">$${data.precioBaseRecepcion.toFixed(2)}</span></div>
    <div class="row"><span class="label">Descuentos por fallas:</span> <span class="money warn">-$${data.totalDescuento.toFixed(2)}</span></div>
    <div class="row"><span class="label">Precio final de recepcion:</span> <span class="money">$${data.precioFinalRecepcion.toFixed(2)}</span></div>
    <div class="muted">Nota: El precio de recepcion nunca supera el precio de venta referencia.</div>
  </div>

  <div class="box">
    <div class="label">Fallas detectadas</div>
    ${selectedFaults.length > 0 ? `<ul>${selectedFaults.map((f) => `<li>${f}</li>`).join('')}</ul>` : '<p>Sin fallas reportadas. Equipo en condicion 10/10.</p>'}
    ${data.observaciones ? `<div class="row" style="margin-top:8px;"><span class="label">Observaciones:</span> ${data.observaciones}</div>` : ''}
    ${answerEntries.length > 0 ? `
      <div class="row" style="margin-top:8px;"><span class="label">Respuestas del formulario:</span></div>
      <ul>${answerEntries.map(([key, value]) => `<li>${answerLabels[key] || key}: ${value}</li>`).join('')}</ul>
    ` : ''}
    ${data.ruleBreakdown && data.ruleBreakdown.length > 0 ? `
      <div class="row" style="margin-top:8px;"><span class="label">Desglose de deducciones:</span></div>
      <ul>${data.ruleBreakdown.map((item) => `<li>${item.notes || item.question_key}: -$${Number(item.deduction_amount).toFixed(2)}</li>`).join('')}</ul>
    ` : ''}
  </div>

  <div class="box">
    <div class="label" style="margin-bottom:8px;">Conformidad de recepcion como parte de pago</div>
    <div class="agreement">
      Yo, <strong>${data.clienteNombre}</strong>, titular de la cedula <strong>${data.clienteCedula}</strong>,
      declaro que entrego voluntariamente el equipo IMEI <strong>${data.imei}</strong> (${data.modelo} ${data.gb}GB, bateria ${data.bateria}%)
      para ser recibido como parte de pago por un monto acordado de <strong>$${data.precioFinalRecepcion.toFixed(2)}</strong>.
      Confirmo que fui informado(a) sobre las fallas detectadas, el precio base y los descuentos aplicados.
      Acepto las condiciones de evaluacion y autorizo el registro de esta cotizacion en fecha <strong>${quoteDate}</strong>.
    </div>
  </div>

  <div class="footer">
    <div class="sign-wrap">
      <div class="sign">Firma Cliente</div>
      <div class="fingerprint">Huella Cliente</div>
    </div>
    <div class="sign-wrap">
      <div class="sign">Firma Vendedor</div>
      <div class="fingerprint">Sello / Validacion Tienda</div>
    </div>
  </div>

  <script>window.onload = function(){ window.print() }</script>
</body>
</html>`

  const printWindow = window.open('', '_blank', 'width=900,height=1200')
  if (printWindow) {
    printWindow.document.write(html)
    printWindow.document.close()
  }
}
