import type { PdfConfig } from '@/lib/pdf/pdfGenerator'

export default function ReceiptPrintView({ receipt }: { receipt: PdfConfig }) {
  return (
    <article className="receipt-print">
      <header>
        <p>SGIL — Sistema de Gestión Integral de Librerías</p>
        <h1>{receipt.title}</h1>
        {receipt.subtitle && <p>{receipt.subtitle}</p>}
      </header>
      <div className="receipt-info">
        {[receipt.infoLeft, receipt.infoRight].map((group, index) => (
          <dl key={index}>
            {group.map(({ label, value }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        ))}
      </div>
      <table>
        <thead>
          <tr>
            {receipt.columns.map(column => <th key={column.dataKey}>{column.header}</th>)}
          </tr>
        </thead>
        <tbody>
          {receipt.rows.map((row, index) => (
            <tr key={index}>
              {receipt.columns.map(({ dataKey }) => <td key={dataKey}>{row[dataKey]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="receipt-summary">
        <p><strong>{receipt.totalLabel}: {receipt.totalValue}</strong></p>
        {receipt.warningText && <p>{receipt.warningText}</p>}
      </div>
      <footer>
        <span>Generado por SGIL v2.0 — {new Date().toLocaleString('es-AR')}</span>
        <span>Este documento es un comprobante válido del sistema.</span>
      </footer>
    </article>
  )
}
