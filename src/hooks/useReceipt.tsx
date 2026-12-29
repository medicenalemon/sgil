import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { toast } from 'sonner'
import ReceiptPrintView from '@/components/shared/ReceiptPrintView'
import { downloadPdf, type PdfConfig } from '@/lib/pdf/pdfGenerator'

export type ReceiptAction = 'print' | 'download'

export function useReceipt() {
  const [receipt, setReceipt] = useState<PdfConfig | null>(null)

  function outputReceipt(action: ReceiptAction, config: PdfConfig) {
    if (action === 'print') {
      setReceipt(config)
    } else {
      downloadPdf(config)
    }
  }

  // Wait for React to render the receipt and close the form before printing.
  useEffect(() => {
    if (!receipt) return

    const clear = () => setReceipt(null)
    window.addEventListener('afterprint', clear)
    // Some browsers suppress the dialog without firing afterprint.
    const timeout = window.setTimeout(clear, 60_000)
    try {
      window.print()
    } catch {
      clear()
      toast.error('No se pudo abrir la impresión del comprobante.', {
        action: { label: 'Descargar PDF', onClick: () => downloadPdf(receipt) },
      })
    }

    return () => {
      window.removeEventListener('afterprint', clear)
      window.clearTimeout(timeout)
    }
  }, [receipt])

  return {
    outputReceipt,
    printView: receipt && createPortal(<ReceiptPrintView receipt={receipt} />, document.body),
  }
}
