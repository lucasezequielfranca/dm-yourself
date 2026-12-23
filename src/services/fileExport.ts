/**
 * Exportação de arquivos ZIP:
 * - No Android nativo (Capacitor): salva no cache via Filesystem e abre o menu nativo
 *   "Compartilhar / Salvar em Arquivos / Drive" via Share.
 * - Na PWA / navegador: dispara download padrão via <a download>.
 */
import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export async function exportarArquivoZip(
  blob: Blob,
  nomeArquivo: string
): Promise<'shared' | 'downloaded'> {
  if (Capacitor.isNativePlatform()) {
    const base64 = await blobToBase64(blob)
    const path = nomeArquivo
    await Filesystem.writeFile({
      path,
      data: base64,
      directory: Directory.Cache,
    })
    const { uri } = await Filesystem.getUri({
      path,
      directory: Directory.Cache,
    })
    await Share.share({
      title: nomeArquivo,
      text: 'Backup completo do aplicativo DM Yourself',
      url: uri,
      dialogTitle: 'Salvar ou compartilhar Backup',
    })
    return 'shared'
  }

  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
