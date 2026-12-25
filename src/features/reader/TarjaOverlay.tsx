/**
 * Camada de tarjas pretas clicáveis sobre uma página do PDF.
 * - Coberta: retângulo preto sólido fosco + borda sutil + label legível e neutro.
 * - Limpa: invisível por padrão (página original 100% livre).
 *   Quando `mostrarLimpas` está ativo, exibe contorno tracejado com botão "Cobrir".
 */
import { useRef, useState } from 'react'
import { EyeOff, Lock, Trash2 } from 'lucide-react'
import type { Tarja } from '../../domain/tarjasSchema'

interface TarjaOverlayProps {
  tarjas: Tarja[]
  limpasSet: Set<string>
  mostrarLimpas: boolean
  toqueDuplo: boolean
  larguraPaginaPx: number
  alturaPaginaPx: number
  onLimpar: (tarja: Tarja) => void
  onCobrir: (tarjaId: string) => void
  onRemover: (tarjaId: string) => void
}

const DOUBLE_TAP_MS = 450

function TarjaCoberta({
  tarja,
  toqueDuplo,
  larguraPx,
  alturaPx,
  onLimpar,
}: {
  tarja: Tarja
  toqueDuplo: boolean
  larguraPx: number
  alturaPx: number
  onLimpar: () => void
}) {
  const lastTapRef = useRef(0)
  const [dica, setDica] = useState(false)
  const dicaTimerRef = useRef<number | null>(null)

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!toqueDuplo) {
      onLimpar()
      return
    }
    const now = performance.now()
    if (now - lastTapRef.current <= DOUBLE_TAP_MS) {
      lastTapRef.current = 0
      setDica(false)
      onLimpar()
    } else {
      lastTapRef.current = now
      setDica(true)
      if (dicaTimerRef.current !== null) window.clearTimeout(dicaTimerRef.current)
      dicaTimerRef.current = window.setTimeout(() => setDica(false), 1400)
    }
  }

  // Adapta tamanho da fonte à altura real em pixels da tarja na tela
  const compacto = alturaPx < 24
  const medio = alturaPx >= 24 && alturaPx < 54
  const fontSize = compacto
    ? Math.max(8, Math.min(10.5, alturaPx * 0.62))
    : medio
      ? Math.max(10, Math.min(12, alturaPx * 0.34))
      : Math.max(11, Math.min(13.5, larguraPx * 0.048))

  return (
    <button
      type="button"
      data-testid={`tarja-${tarja.id}`}
      data-tarja-state="coberta"
      onClick={handleClick}
      aria-label={`${tarja.label}. ${toqueDuplo ? 'Toque duas vezes' : 'Toque'} para limpar tarja.`}
      style={{
        left: `${tarja.x * 100}%`,
        top: `${tarja.y * 100}%`,
        width: `${tarja.w * 100}%`,
        height: `${tarja.h * 100}%`,
      }}
      className="tarja-box no-select pointer-events-auto absolute flex cursor-pointer items-center justify-center overflow-hidden rounded-[3px] border border-white/18 px-1.5 text-center text-[#f4efe6] focus:outline-none focus:ring-2 focus:ring-[var(--accent-amber)]"
    >
      <span
        style={{ fontSize: `${fontSize.toFixed(1)}px`, lineHeight: 1.2 }}
        className={`flex max-h-full max-w-full items-center justify-center gap-1 font-medium tracking-[0.01em] ${
          compacto ? 'truncate whitespace-nowrap' : 'flex-col'
        }`}
      >
        {!compacto && alturaPx >= 42 && (
          <Lock className="shrink-0 opacity-55" style={{ width: 12, height: 12 }} />
        )}
        <span className={compacto ? 'truncate' : 'line-clamp-3 break-words'}>
          {dica ? 'Toque 2× para limpar' : tarja.label}
        </span>
      </span>
    </button>
  )
}

export function TarjaOverlay({
  tarjas,
  limpasSet,
  mostrarLimpas,
  toqueDuplo,
  larguraPaginaPx,
  alturaPaginaPx,
  onLimpar,
  onCobrir,
  onRemover,
}: TarjaOverlayProps) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {tarjas.map((t) => {
        const limpa = limpasSet.has(t.id)
        const hPx = t.h * alturaPaginaPx
        const wPx = t.w * larguraPaginaPx

        if (!limpa) {
          return (
            <TarjaCoberta
              key={t.id}
              tarja={t}
              toqueDuplo={toqueDuplo}
              larguraPx={wPx}
              alturaPx={hPx}
              onLimpar={() => onLimpar(t)}
            />
          )
        }

        if (!mostrarLimpas) return null

        return (
          <div
            key={t.id}
            data-testid={`tarja-${t.id}`}
            data-tarja-state="limpa"
            style={{
              left: `${t.x * 100}%`,
              top: `${t.y * 100}%`,
              width: `${t.w * 100}%`,
              height: `${t.h * 100}%`,
            }}
            className="pointer-events-none absolute rounded-[3px] border border-dashed border-[var(--accent-amber)]/65 bg-[var(--accent-amber)]/6"
          >
            <div className="pointer-events-auto absolute top-0.5 right-0.5 flex items-center gap-1">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onCobrir(t.id)
                }}
                className="inline-flex items-center gap-1 rounded bg-[#161412]/92 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-amber)] shadow hover:bg-[#161412]"
                title={`Cobrir novamente: ${t.label}`}
              >
                <EyeOff className="h-3 w-3" />
                Cobrir
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onRemover(t.id)
                }}
                className="inline-flex items-center rounded bg-[#161412]/92 p-0.5 text-[var(--text-muted)] shadow hover:text-[var(--accent-red)]"
                title={`Remover tarja: ${t.label}`}
                aria-label={`Remover tarja ${t.label}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
