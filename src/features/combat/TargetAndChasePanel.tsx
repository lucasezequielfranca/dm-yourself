/**
 * Sorteio de Alvo (empate tático) e Perseguição Tática (máx. 3 rodadas) / Abstrata (3 sucessos × 3 falhas).
 */
import { useState } from 'react'
import { Check, Crosshair, Footprints, RotateCcw, X } from 'lucide-react'
import {
  avancarPerseguicaoAbstrata,
  criarPerseguicao,
  OPOSICOES_PERSEGUICAO,
  sortearAlvo,
} from '../../domain/combat/combate'
import { useAppStore } from '../../stores/useAppStore'

export function TargetAndChasePanel() {
  const { progresso, atualizarPerseguicao } = useAppStore()
  const [candidatos, setCandidatos] = useState((progresso?.acompanhantes ? ['PJ', ...progresso.acompanhantes] : ['PJ', 'Acompanhante']).join('\n'))
  const [alvoSorteado, setAlvoSorteado] = useState<string | null>(null)
  const [aba, setAba] = useState<'abstrata' | 'tatica'>('abstrata')
  const [rodadaTatica, setRodadaTatica] = useState(1)
  const [pericia, setPericia] = useState('')
  const [erroPericia, setErroPericia] = useState<string | null>(null)

  if (!progresso) return null
  const pers = progresso.perseguicaoAtiva ?? criarPerseguicao('perseguindo')

  const handleSortear = () => {
    const lista = candidatos.split(/\n|,/).map((s) => s.trim()).filter(Boolean)
    setAlvoSorteado(sortearAlvo(lista))
  }

  const registrarTentativa = async (sucesso: boolean) => {
    setErroPericia(null)
    const r = avancarPerseguicaoAbstrata(pers, { pericia, sucesso })
    if (!r.ok) {
      setErroPericia(r.erro)
      return
    }
    setPericia('')
    await atualizarPerseguicao(r.estado)
  }

  return (
    <div className="space-y-4">
      {/* Sorteio de alvo */}
      <section className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
          <Crosshair className="h-4 w-4 text-[var(--accent-amber)]" />
          Sorteio de Alvo (empate tático)
        </div>
        <textarea
          rows={2}
          value={candidatos}
          onChange={(e) => setCandidatos(e.target.value)}
          placeholder="Um alvo por linha (ou separados por vírgula)"
          className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-xs"
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSortear}
            className="touch-btn-sm rounded-xl bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[#111318]"
          >
            Sortear alvo
          </button>
          {alvoSorteado && (
            <span className="rounded-lg border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)] px-3 py-1.5 text-sm font-bold text-[var(--accent-amber)]">
              Alvo: {alvoSorteado}
            </span>
          )}
        </div>
      </section>

      {/* Perseguição */}
      <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <Footprints className="h-4 w-4 text-[var(--accent-blue)]" />
            Perseguição
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setAba('abstrata')}
              className={`rounded-lg border px-2.5 py-1 text-xs ${
                aba === 'abstrata'
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              Abstrata (3×3)
            </button>
            <button
              type="button"
              onClick={() => setAba('tatica')}
              className={`rounded-lg border px-2.5 py-1 text-xs ${
                aba === 'tatica'
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              Tática (máx. 3 rod.)
            </button>
          </div>
        </div>

        {aba === 'tatica' ? (
          <div className="space-y-2.5 text-xs">
            <p className="text-[var(--text-secondary)]">
              Quando alguém foge em combate, jogue no máximo <strong>3 rodadas</strong> de perseguição antes da presa achar cobertura (ou entrar em área não explorada).
            </p>
            <div className="flex items-center gap-2">
              {[1, 2, 3].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRodadaTatica(r)}
                  className={`touch-btn-sm flex-1 rounded-xl border font-semibold ${
                    rodadaTatica >= r
                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  Rodada {r}/3
                </button>
              ))}
              <button
                type="button"
                onClick={() => setRodadaTatica(1)}
                className="touch-btn-sm rounded-xl border border-[var(--border-strong)] px-3"
                aria-label="Reiniciar rodadas"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-[var(--accent-green)]">Sucessos: {pers.sucessos}/3</span>
                <span className="font-semibold text-[var(--accent-red)]">Falhas: {pers.falhas}/3</span>
              </div>
              <button
                type="button"
                onClick={() => void atualizarPerseguicao(criarPerseguicao(pers.papel === 'perseguindo' ? 'fugindo' : 'perseguindo'))}
                className="rounded-lg border border-[var(--border-strong)] px-2.5 py-1 text-[var(--text-secondary)]"
              >
                Modo: {pers.papel === 'perseguindo' ? 'Perseguindo' : 'Fugindo'}
              </button>
            </div>

            {pers.status !== 'em_andamento' && (
              <div
                className={`rounded-xl border p-3 font-semibold ${
                  pers.status === 'vitoria'
                    ? 'border-[var(--accent-green)]/45 bg-[var(--accent-green)]/12 text-[var(--accent-green)]'
                    : 'border-[var(--accent-red)]/45 bg-[var(--accent-red)]/12 text-[var(--accent-red)]'
                }`}
              >
                {pers.status === 'vitoria'
                  ? pers.papel === 'perseguindo'
                    ? 'Sucesso! Você alcançou a presa.'
                    : 'Sucesso! Você conseguiu escapar.'
                  : pers.papel === 'perseguindo'
                    ? 'Falha! A presa escapou.'
                    : 'Falha! Você foi alcançado.'}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <input
                value={pericia}
                onChange={(e) => setPericia(e.target.value)}
                disabled={pers.status !== 'em_andamento'}
                placeholder="Perícia (não pode repetir)…"
                className="h-11 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs disabled:opacity-50"
              />
              <button
                type="button"
                disabled={pers.status !== 'em_andamento' || !pericia.trim()}
                onClick={() => void registrarTentativa(true)}
                className="touch-btn-sm inline-flex items-center gap-1 rounded-xl bg-[var(--accent-green)] px-3 font-semibold text-[#0d1117] disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" />
                Sucesso
              </button>
              <button
                type="button"
                disabled={pers.status !== 'em_andamento' || !pericia.trim()}
                onClick={() => void registrarTentativa(false)}
                className="touch-btn-sm inline-flex items-center gap-1 rounded-xl bg-[var(--accent-red)] px-3 font-semibold text-white disabled:opacity-40"
              >
                <X className="h-3.5 w-3.5" />
                Falha
              </button>
              <button
                type="button"
                onClick={() => {
                  setErroPericia(null)
                  void atualizarPerseguicao(criarPerseguicao(pers.papel))
                }}
                className="touch-btn-sm rounded-xl border border-[var(--border-strong)] px-3"
                aria-label="Reiniciar perseguição"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
            {erroPericia && <p className="text-[var(--accent-red)]">{erroPericia}</p>}

            {pers.tentativas.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {pers.tentativas.map((t, i) => (
                  <span
                    key={`${t.pericia}-${i}`}
                    className={`rounded-md px-2 py-1 ${
                      t.sucesso
                        ? 'bg-[var(--accent-green)]/15 text-[var(--accent-green)]'
                        : 'bg-[var(--accent-red)]/15 text-[var(--accent-red)]'
                    }`}
                  >
                    {t.pericia} ({t.sucesso ? '✓' : '✗'})
                  </span>
                ))}
              </div>
            )}

            <ul className="space-y-0.5 text-[11px] text-[var(--text-muted)]">
              {OPOSICOES_PERSEGUICAO.map((o) => (
                <li key={o}>• {o}</li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  )
}
