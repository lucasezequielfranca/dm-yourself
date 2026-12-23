/**
 * Hook leve para manter a tela acesa durante a sessão na mesa (Screen Wake Lock API).
 * Falha silenciosamente se o ambiente não suportar.
 */
import { useEffect } from 'react'

export function useWakeLock(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return

    let sentinel: WakeLockSentinel | null = null
    let cancelled = false

    const adquirir = async () => {
      if (cancelled || document.visibilityState !== 'visible') return
      try {
        sentinel = await navigator.wakeLock.request('screen')
      } catch {
        // silenciado propositalmente (ex.: economia de bateria)
      }
    }

    void adquirir()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void adquirir()
      }
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
      if (sentinel) {
        void sentinel.release().catch(() => {})
      }
    }
  }, [enabled])
}
