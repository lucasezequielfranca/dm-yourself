/**
 * Configuração centralizada do PDF.js 100% offline.
 * O worker ./pdf.worker.min.mjs é copiado para public/ e pré-cacheado pelo PWA/Capacitor.
 */
import * as pdfjsLib from 'pdfjs-dist'

let configured = false

export function getPdfJs() {
  if (!configured && typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = './pdf.worker.min.mjs'
    configured = true
  }
  return pdfjsLib
}

export async function lerMetadadosECapaPdf(
  pdfBytes: Uint8Array
): Promise<{ totalPaginas: number; capaBlob?: Blob }> {
  if (typeof document === 'undefined') {
    return { totalPaginas: 0 }
  }
  const lib = getPdfJs()
  const copy = new Uint8Array(pdfBytes.byteLength)
  copy.set(pdfBytes)
  const loadingTask = lib.getDocument({ data: copy })
  const doc = await loadingTask.promise
  try {
    const totalPaginas = doc.numPages
    let capaBlob: Blob | undefined
    try {
      const page1 = await doc.getPage(1)
      const baseVp = page1.getViewport({ scale: 1 })
      const scale = Math.min(1, 360 / Math.max(1, baseVp.width))
      const vp = page1.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(vp.width))
      canvas.height = Math.max(1, Math.round(vp.height))
      const ctx = canvas.getContext('2d')
      if (ctx) {
        await page1.render({ canvas, canvasContext: ctx, viewport: vp }).promise
        capaBlob = await new Promise<Blob | undefined>((resolve) => {
          canvas.toBlob((b) => resolve(b ?? undefined), 'image/jpeg', 0.8)
        })
      }
      page1.cleanup()
    } catch {
      // ignora erro de miniatura; o livro ainda é importado normalmente
    }
    return { totalPaginas, capaBlob }
  } finally {
    await loadingTask.destroy()
  }
}
