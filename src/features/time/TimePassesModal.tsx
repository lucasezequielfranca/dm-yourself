/**
 * Modal disparado automaticamente sempre que o contador cruza um múltiplo de 12 ticks (1 hora).
 */
import { useState } from 'react'
import { AlertTriangle, Clock } from 'lucide-react'
import {
  avaliarPassagemDeTempo,
  deduzirDadoTabela,
  sortearTabelaEncontros,
  type ResultadoPassagemTempo,
  type ResultadoTabelaEncontro,
} from '../../domain/rules/tempo'
import { useAppStore } from '../../stores/useAppStore'
import { DiceInput } from '../../ui/DiceInput'
import { Modal } from '../../ui/Overlay'

interface TimePassesModalProps {
  onAbrirCombate?: () => void
}

export function TimePassesModal({ onAbrirCombate }: TimePassesModalProps) {
  const {
    capituloAtivo,
    checagensPendentes,
    consumirChecagemTempo,
    ativarAlertaIniciativa,
    adicionarDiario,
  } = useAppStore()

  const [res, setRes] = useState<ResultadoPassagemTempo | null>(null)
  const [encontro, setEncontro] = useState<ResultadoTabelaEncontro | null>(null)

  const open = checagensPendentes > 0
  if (!open || !capituloAtivo) return null

  const tabela = capituloAtivo.pacote.tabela_encontros
  const dadoInfo = deduzirDadoTabela(tabela, capituloAtivo.pacote.tabela_encontros_dado)

  const handleRoll = async (valor: number) => {
    const r = avaliarPassagemDeTempo(valor)
    setRes(r)
    setEncontro(null)
    if (r.tipo === 'desvantagem_surpresa_iniciativa') {
      await ativarAlertaIniciativa(true)
    }
    await adicionarDiario('auto', `Passagem de Tempo (d20=${r.d20}): ${r.titulo}`, r.descricao)
  }

  const handleEncontro = async (valor: number) => {
    const e = sortearTabelaEncontros(tabela, capituloAtivo.pacote.tabela_encontros_dado, valor)
    setEncontro(e)
    await adicionarDiario('auto', `Monstro Errante (${e.dadoUsado}=${e.rolagem})`, e.descricao)
  }

  const concluir = () => {
    setRes(null)
    setEncontro(null)
    consumirChecagemTempo()
  }

  return (
    <Modal
      open={open}
      onClose={concluir}
      dismissible={false}
      title="Passagem de Tempo (1 hora)"
      subtitle={`Checagem pendente${checagensPendentes > 1 ? ` (${checagensPendentes} restantes)` : ''} · 12 ticks completados`}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2 rounded-xl bg-[var(--bg-inset)] p-3 text-xs text-[var(--text-secondary)]">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-amber)]" />
          <p>
            <strong>1–15:</strong> nada acontece · <strong>16–18:</strong> Desvantagem no próximo teste de Surpresa ou Iniciativa · <strong>19–20:</strong> Monstro Errante.
          </p>
        </div>

        {!res && (
          <DiceInput
            label="Rolar Passagem de Tempo (1d20)"
            min={1}
            max={20}
            onResult={(v) => void handleRoll(v)}
          />
        )}

        {res && (
          <div
            className={`rounded-xl border p-4 ${
              res.tipo === 'monstro_errante'
                ? 'border-[var(--accent-red)]/50 bg-[var(--accent-red)]/10'
                : res.tipo === 'desvantagem_surpresa_iniciativa'
                  ? 'border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)]'
                  : 'border-[var(--accent-green)]/40 bg-[var(--accent-green)]/10'
            }`}
          >
            <div className="flex items-center gap-2 text-lg font-bold text-[var(--text-primary)]">
              {res.tipo !== 'nada' && <AlertTriangle className="h-5 w-5 text-[var(--accent-amber)]" />}
              d20 = {res.d20} — {res.titulo}
            </div>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">{res.descricao}</p>

            {res.tipo === 'monstro_errante' && (
              <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <DiceInput
                  compact
                  label={`Sortear encontro (${tabela.length ? dadoInfo.notacao : '1d3'})`}
                  min={1}
                  max={tabela.length ? dadoInfo.lados : 3}
                  onResult={(v) => void handleEncontro(v)}
                />
                {encontro && (
                  <div className="rounded-lg bg-[var(--bg-surface)] p-3 text-xs">
                    <div className="font-semibold text-[var(--accent-amber)]">
                      {encontro.dadoUsado} = {encontro.rolagem}
                    </div>
                    <p className="mt-1 text-[var(--text-primary)]">{encontro.descricao}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {res && (
          <div className="flex flex-wrap justify-end gap-2">
            {res.tipo === 'monstro_errante' && onAbrirCombate && (
              <button
                type="button"
                onClick={() => {
                  concluir()
                  onAbrirCombate()
                }}
                className="touch-btn rounded-xl border border-[var(--accent-red)]/60 bg-[var(--accent-red)]/20 px-4 text-sm font-semibold text-[var(--accent-red)]"
              >
                Abrir Combate
              </button>
            )}
            <button
              type="button"
              onClick={concluir}
              className="touch-btn rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#111318]"
            >
              Continuar
            </button>
          </div>
        )}
      </div>
    </Modal>
  )
}
