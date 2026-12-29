import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { runnerImport } from 'vite'

let ReceiptPrintView

before(async () => {
  const { module } = await runnerImport('./src/components/shared/ReceiptPrintView.tsx')
  ReceiptPrintView = module.default
})

function renderReceipt(receipt) {
  return renderToStaticMarkup(createElement(ReceiptPrintView, { receipt }))
}

test('imprime los datos del comprobante y respeta las columnas del PDF', () => {
  const html = renderReceipt({
    title: 'Comprobante de Venta #12',
    infoLeft: [{ label: 'Fecha:', value: '29/12/2026' }],
    infoRight: [{ label: 'Cliente:', value: 'López & Asociados' }],
    columns: [
      { header: 'Producto', dataKey: 'producto' },
      { header: 'Cant.', dataKey: 'cantidad' },
    ],
    rows: [
      { cantidad: 3, producto: 'Cuaderno', costo: 'dato interno' },
      { cantidad: 1, producto: 'Lápiz' },
    ],
    totalLabel: 'TOTAL',
    totalValue: '$ 2.500,00',
  })
  assert.match(html, /Comprobante de Venta #12/)
  assert.ok(html.includes('29/12/2026'))
  assert.ok(html.includes('López &amp; Asociados'))
  assert.match(html, /Cuaderno<\/td><td>3<\/td>.*Lápiz<\/td><td>1<\/td>/)
  assert.doesNotMatch(html, /dato interno/)
  assert.equal(html.split('TOTAL: $ 2.500,00').length, 2)
})

test('un cierre de caja conserva los montos en cero sin exigir datos de productos', () => {
  const html = renderReceipt({
    title: 'Cierre de Caja - Sesión #8',
    infoLeft: [],
    infoRight: [],
    columns: [
      { header: 'Concepto', dataKey: 'concepto' },
      { header: 'Monto', dataKey: 'monto' },
    ],
    rows: [{ concepto: 'Diferencia', monto: 0 }],
    totalLabel: 'MONTO FINAL',
    totalValue: '$ 0,00',
  })
  assert.match(html, /Diferencia<\/td><td>0<\/td>/)
  assert.ok(html.includes('MONTO FINAL: $ 0,00'))
})
