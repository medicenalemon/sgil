import { Download, Printer } from 'lucide-react'
import type { ReceiptAction } from '@/hooks/useReceipt'

interface ReceiptActionsProps {
  label: string
  onAction: (action: ReceiptAction) => void
}

export default function ReceiptActions({ label, onAction }: ReceiptActionsProps) {
  return (
    <>
      <button
        className="btn btn-icon btn-outline btn-sm"
        onClick={(e) => { e.stopPropagation(); onAction('print') }}
        title={`Imprimir ${label}`}
      >
        <Printer size={15} />
      </button>
      <button
        className="btn btn-icon btn-outline btn-sm"
        onClick={(e) => { e.stopPropagation(); onAction('download') }}
        title={`Descargar ${label}`}
      >
        <Download size={15} />
      </button>
    </>
  )
}
