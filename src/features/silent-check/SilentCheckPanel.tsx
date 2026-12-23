/**
 * Verificador Silencioso de Testes ("Testar sala") e Ouvir em Portas.
 *
 * Anti-spoiler:
 * - Lista fixa de perícias (não revela quais perícias têm teste na sala!).
 * - Falha e ausência de segredo exibem EXATAMENTE: "Você não encontrou nada fora do comum".
 * - Ouvir em Portas pode consultar uma saída visível sem destravar a sala de destino.
 */
import { useEffect, useState } from 'react'
import { Ear, SearchCheck } from 'lucide-react'
import type { Cartao } from '../../domain/schema/pacote'
import {
  avaliarOuvirEmPortas,
  PERICIAS_VERIFICADOR,
  verificarSala,
  type ResultadoOuvir,
} from '../../domain/rules/verificador'
import { useAppStore } from '../../stores/useAppStore'

interface ListenAtDoorsBoxProps {
  cartao: Cartao
  todasSaidasVisiveis: { rotulo: string; destino_id: string }[]
}

export function ListenAtDoorsBox({ cartao, todasSaidasVisiveis }: ListenAtDoorsBoxProps) {
  const { capituloAtivo, progresso, revelarMultiplasMascaras, registrarOuvirRevelado, adicionarDiario } =
    useAppStore()
  const [alvoOuvir, setAlvoOuvir] = useState<string>(cartao.id)
  const [totalOuvir, setTotalOuvir] = useState('')
  const [desvantagem, setDesvantagem] = useState(false)
  const [resOuvir, setResOuvir] = useState<ResultadoOuvir | null>(null)

  useEffect(() => {
    setAlvoOuvir(cartao.id)
    setResOuvir(null)
    setTotalOuvir('')
  }, [cartao.id])

  if (!progresso || !capituloAtivo) return null

  const handleOuvir = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = parseInt(totalOuvir, 10)
    if (Number.isNaN(n)) return
    const cartaoAlvo = capituloAtivo.pacote.cartoes.find((c) => c.id === alvoOuvir)
    const revAlvo = new Set([
      ...(progresso.mascarasReveladas[alvoOuvir] ?? []),
      ...(progresso.testesOuvirRevelados[alvoOuvir] ?? []),
    ])
    const res = avaliarOuvirEmPortas(n, cartaoAlvo, revAlvo)
    setResOuvir(res)
    if (res.revelouIds.length > 0 && cartaoAlvo) {
      if (cartaoAlvo.id === cartao.id) {
        await revelarMultiplasMascaras(cartao.id, res.revelouIds)
      } else {
        await registrarOuvirRevelado(cartaoAlvo.id, res.revelouIds)
      }
      await adicionarDiario(
        'auto',
        `Ouvir em porta (${n})`,
        `Pista auditiva obtida junto a ${cartao.titulo_neutro}.`,
        cartao.id
      )
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] p-3.5">
      <div className="space-y-1">
        <div className="text-xs font-semibold text-[var(--text-primary)]">
          Regra de Ouvir em Portas (Percepção)
        </div>
        <p className="text-[11px] text-[var(--text-secondary)]">
          &lt; 10: nada · CD 10: combate ativo · CD 15: conversa normal · CD 20: passos solitários ou criaturas dormindo.
        </p>
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
        <input
          type="checkbox"
          checked={desvantagem}
          onChange={(e) => setDesvantagem(e.target.checked)}
          className="h-4 w-4 accent-[var(--accent-amber)]"
        />
        Porta de pedra ou local barulhento (aplique Desvantagem no dado físico)
      </label>
      <form onSubmit={handleOuvir} className="flex flex-wrap items-center gap-2">
        <select
          value={alvoOuvir}
          onChange={(e) => setAlvoOuvir(e.target.value)}
          aria-label="Onde ouvir"
          className="h-11 min-w-[160px] flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
        >
          <option value={cartao.id}>Portas desta sala ({cartao.titulo_neutro})</option>
          {todasSaidasVisiveis.map((s) => (
            <option key={s.destino_id} value={s.destino_id}>
              Saída: {s.rotulo}
            </option>
          ))}
        </select>
        <input
          type="number"
          inputMode="numeric"
          value={totalOuvir}
          onChange={(e) => setTotalOuvir(e.target.value)}
          placeholder="Total"
          aria-label="Total de Percepção para ouvir"
          className="h-11 w-24 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-center text-sm"
        />
        <button
          type="submit"
          disabled={!totalOuvir}
          className="touch-btn-sm rounded-xl bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[#11100d] disabled:opacity-40"
        >
          Ouvir
        </button>
      </form>

      {resOuvir && (
        <div className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs">
          <div className="font-medium text-[var(--text-primary)]">{resOuvir.resumoRegra}</div>
          {resOuvir.pistasReveladas.length > 0 && (
            <div className="space-y-1.5 border-t border-[var(--border-subtle)] pt-2">
              {resOuvir.pistasReveladas.map((p) => (
                <p key={p.id} className="text-[var(--accent-amber)]">
                  {p.conteudo}
                </p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

interface SilentCheckPanelProps {
  cartao: Cartao
  todasSaidasVisiveis: { rotulo: string; destino_id: string }[]
  periciaSugerida?: string
}

export function SilentCheckPanel({
  cartao,
  todasSaidasVisiveis,
  periciaSugerida,
}: SilentCheckPanelProps) {
  const { capituloAtivo, progresso, revelarMultiplasMascaras, adicionarDiario } = useAppStore()

  const [pericia, setPericia] = useState<string>(periciaSugerida || 'Genérico')
  const [total, setTotal] = useState('')
  const [feedback, setFeedback] = useState<{ texto: string; sucesso: boolean } | null>(null)
  const [ouvirAberto, setOuvirAberto] = useState(false)

  useEffect(() => {
    setFeedback(null)
    setTotal('')
    setPericia(periciaSugerida || 'Genérico')
  }, [cartao.id, periciaSugerida])

  if (!progresso || !capituloAtivo) return null

  const reveladasSet = new Set(progresso.mascarasReveladas[cartao.id] ?? [])

  const handleVerificar = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = parseInt(total, 10)
    if (Number.isNaN(n)) return
    const res = verificarSala(cartao, reveladasSet, pericia, n)
    if (res.revelouIds.length > 0) {
      await revelarMultiplasMascaras(cartao.id, res.revelouIds)
      await adicionarDiario(
        'auto',
        `Teste (${pericia}: ${n}) em ${cartao.titulo_neutro}`,
        res.mensagem,
        cartao.id
      )
      setFeedback({ texto: res.mensagem, sucesso: true })
    } else {
      setFeedback({ texto: res.mensagem, sucesso: false })
    }
    setTotal('')
  }

  return (
    <section className="space-y-3 border-b border-[var(--border-subtle)] pb-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SearchCheck className="h-4 w-4 text-[var(--accent-amber)]" />
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Testar sala (CD oculta)
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setOuvirAberto((v) => !v)}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
            ouvirAberto
              ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Ear className="h-3.5 w-3.5" />
          Ouvir em Portas
        </button>
      </div>

      <form onSubmit={handleVerificar} className="flex flex-wrap items-center gap-2">
        <select
          value={pericia}
          onChange={(e) => setPericia(e.target.value)}
          aria-label="Perícia"
          className="h-11 min-w-[140px] flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-amber)] focus:outline-none"
        >
          {PERICIAS_VERIFICADOR.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <input
          type="number"
          inputMode="numeric"
          value={total}
          onChange={(e) => setTotal(e.target.value)}
          placeholder="Total do dado"
          aria-label="Total do teste rolado no dado físico"
          className="h-11 w-36 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-center text-sm text-[var(--text-primary)] focus:border-[var(--accent-amber)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!total}
          className="touch-btn-sm rounded-xl border border-[var(--accent-amber)]/50 bg-[var(--bg-elevated)] px-4 text-sm font-medium text-[var(--accent-amber)] hover:bg-[var(--accent-amber-soft)] disabled:opacity-40"
        >
          Verificar
        </button>
      </form>

      {feedback && (
        <div
          role="status"
          data-testid="silent-check-feedback"
          className={`rounded-xl border px-3.5 py-2.5 text-sm ${
            feedback.sucesso
              ? 'border-[var(--accent-green)]/45 bg-[var(--accent-green)]/12 text-[var(--text-primary)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-secondary)]'
          }`}
        >
          {feedback.texto}
        </div>
      )}

      {ouvirAberto && (
        <ListenAtDoorsBox cartao={cartao} todasSaidasVisiveis={todasSaidasVisiveis} />
      )}
    </section>
  )
}
