/**
 * Gerador de Início de Encontro (Doc §3.4.G / livro p. 37):
 * - Interiores: centro da sala
 * - Exteriores: 2d10 × 3 m
 * - Cobertura (1d12): 1-9 nenhuma, 10-11 meia, 12 três quartos
 * - Alerta (1d12): 1 inimigos surpresos, 2 inimigos Desvantagem Ini., 3-10 normal, 11 grupo Desv. Ini., 12 grupo surpreso
 */
import { useState } from 'react'
import { Compass } from 'lucide-react'
import { gerarInicioEncontro, type ResultadoInicioEncontro } from '../../domain/combat/combate'
import { Modal } from '../../ui/Overlay'

interface EncounterStartModalProps {
  open: boolean
  onClose: () => void
}

export function EncounterStartModal({ open, onClose }: EncounterStartModalProps) {
  const [ambiente, setAmbiente] = useState<'interior' | 'exterior'>('interior')
  const [fisico, setFisico] = useState(false)
  const [d10A, setD10A] = useState('')
  const [d10B, setD10B] = useState('')
  const [d12Cob, setD12Cob] = useState('')
  const [d12Ale, setD12Ale] = useState('')
  const [res, setRes] = useState<ResultadoInicioEncontro | null>(null)

  const gerar = () => {
    const num = (s: string) => {
      const n = parseInt(s, 10)
      return Number.isNaN(n) ? undefined : n
    }
    setRes(
      gerarInicioEncontro({
        ambiente,
        d10A: fisico ? num(d10A) : undefined,
        d10B: fisico ? num(d10B) : undefined,
        d12Cobertura: fisico ? num(d12Cob) : undefined,
        d12Alerta: fisico ? num(d12Ale) : undefined,
      })
    )
  }

  return (
    <Modal open={open} onClose={onClose} title="Gerador de Início de Encontro" subtitle="Distância, cobertura e alerta/surpresa (DM Yourself p. 37)">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setAmbiente('interior')}
            className={`touch-btn-sm rounded-xl border text-xs font-semibold ${
              ambiente === 'interior'
                ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            Interior / Masmorra
          </button>
          <button
            type="button"
            onClick={() => setAmbiente('exterior')}
            className={`touch-btn-sm rounded-xl border text-xs font-semibold ${
              ambiente === 'exterior'
                ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            Exterior (2d10 × 3 m)
          </button>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
          <input
            type="checkbox"
            checked={fisico}
            onChange={(e) => setFisico(e.target.checked)}
            className="accent-[var(--accent-amber)]"
          />
          Digitar resultados dos dados físicos (deixe vazio para rolar no app)
        </label>

        {fisico && (
          <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
            {ambiente === 'exterior' && (
              <>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={d10A}
                  onChange={(e) => setD10A(e.target.value)}
                  placeholder="d10 #1"
                  className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center"
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={d10B}
                  onChange={(e) => setD10B(e.target.value)}
                  placeholder="d10 #2"
                  className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center"
                />
              </>
            )}
            <input
              type="number"
              min={1}
              max={12}
              value={d12Cob}
              onChange={(e) => setD12Cob(e.target.value)}
              placeholder="d12 Cobert."
              className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center"
            />
            <input
              type="number"
              min={1}
              max={12}
              value={d12Ale}
              onChange={(e) => setD12Ale(e.target.value)}
              placeholder="d12 Alerta"
              className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center"
            />
          </div>
        )}

        <button
          type="button"
          onClick={gerar}
          className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-amber)] text-sm font-semibold text-[#111318]"
        >
          <Compass className="h-4 w-4" />
          Gerar Início de Encontro
        </button>

        {res && (
          <div className="space-y-2 rounded-xl border border-[var(--accent-amber)]/45 bg-[var(--accent-amber-soft)] p-4 text-sm">
            <div>
              <span className="text-xs text-[var(--text-secondary)]">Posição / Distância:</span>{' '}
              <strong className="text-[var(--text-primary)]">{res.distanciaTexto}</strong>
            </div>
            <div>
              <span className="text-xs text-[var(--text-secondary)]">Cobertura (d12 = {res.d12Cobertura}):</span>{' '}
              <strong className="text-[var(--text-primary)]">{res.cobertura}</strong>
            </div>
            <div>
              <span className="text-xs text-[var(--text-secondary)]">Alerta (d12 = {res.d12Alerta}):</span>{' '}
              <strong className="text-[var(--text-primary)]">{res.alerta}</strong>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
