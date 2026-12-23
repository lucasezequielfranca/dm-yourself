/**
 * Biblioteca Universal de Campanhas:
 * Iniciar / Continuar / Importar Pacote de Capítulo (.zip ou .json) / Carregar Masmorra de Teste.
 */
import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  AlertTriangle,
  Archive,
  BookOpen,
  Boxes,
  CheckCircle2,
  FolderPlus,
  Play,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { db, type CampaignRecord } from '../../data/db'
import {
  carregarPacoteTeste,
  importarPacoteArquivo,
  type ResultadoImportacao,
} from '../../data/pacoteImporter'
import { DIFICULDADES } from '../../content/rules-dmy/dificuldade'
import { Modal } from '../../ui/Overlay'

interface LibraryPageProps {
  onAbrirCampanha: (campanhaId: string, mostrarResumo: boolean) => void
  onAbrirMiniaturasGlobal: () => void
  onAbrirBackupGlobal: () => void
}

export function LibraryPage({
  onAbrirCampanha,
  onAbrirMiniaturasGlobal,
  onAbrirBackupGlobal,
}: LibraryPageProps) {
  const fileRef = useRef<HTMLInputElement | null>(null)
  const [importando, setImportando] = useState(false)
  const [relatorio, setRelatorio] = useState<ResultadoImportacao | null>(null)
  const [confirmExcluir, setConfirmExcluir] = useState<CampaignRecord | null>(null)

  const campanhas = useLiveQuery(
    () => db.campaigns.orderBy('updatedAt').reverse().toArray(),
    [],
    []
  )
  const progressos = useLiveQuery(() => db.progress.toArray(), [], [])
  const capitulos = useLiveQuery(() => db.chapters.toArray(), [], [])
  const journalCount = useLiveQuery(() => db.journal.toArray(), [], [])
  const totalMinis = useLiveQuery(() => db.minis.count(), [], 0)

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImportando(true)
    try {
      const res = await importarPacoteArquivo(file)
      setRelatorio(res)
    } finally {
      setImportando(false)
    }
  }

  const handleCarregarDemo = async () => {
    setImportando(true)
    try {
      const res = await carregarPacoteTeste()
      if (res.ok && res.campanhaId && res.problemas.length === 0) {
        onAbrirCampanha(res.campanhaId, false)
      } else {
        setRelatorio(res)
      }
    } finally {
      setImportando(false)
    }
  }

  const excluirCampanha = async (campId: string) => {
    await db.transaction('rw', db.tables, async () => {
        await db.campaigns.delete(campId)
        await db.chapters.where('campanhaId').equals(campId).delete()
        await db.assets.where('campanhaId').equals(campId).delete()
        await db.progress.delete(campId)
        await db.fog.where('campanhaId').equals(campId).delete()
        await db.doodles.where('campanhaId').equals(campId).delete()
        await db.journal.where('campanhaId').equals(campId).delete()
      }
    )
    setConfirmExcluir(null)
  }

  return (
    <div className="flex min-h-full flex-col bg-[var(--bg-obsidian)]">
      {/* Cabeçalho */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <img src="./favicon.svg" alt="" className="h-10 w-10 rounded-xl shadow-md" />
            <div>
              <h1 className="folio-title text-xl font-bold text-[var(--text-primary)]">
                DM Yourself
              </h1>
              <p className="text-xs text-[var(--text-secondary)]">
                Biblioteca offline · Escudo anti-spoiler para D&amp;D 5e solo
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onAbrirMiniaturasGlobal}
              className="touch-btn-sm inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] hover:border-[var(--accent-amber)]/60"
            >
              <Boxes className="h-4 w-4 text-[var(--accent-amber)]" />
              Acervo ({totalMinis})
            </button>
            <button
              type="button"
              onClick={onAbrirBackupGlobal}
              className="touch-btn-sm inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-sm text-[var(--text-primary)] hover:border-[var(--accent-amber)]/60"
            >
              <Archive className="h-4 w-4 text-[var(--accent-amber)]" />
              Backup
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6">
        {/* Ações de importação */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--accent-amber)]/25 bg-[var(--bg-parchment-dark)] p-6">
          <div className="max-w-xl space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-[var(--accent-amber)]">
              <Shield className="h-3.5 w-3.5" />
              100% Offline &amp; Protegido contra Spoilers
            </div>
            <h2 className="folio-title text-lg font-semibold text-[var(--text-primary)]">
              Importar pacote de capítulo
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Aceita arquivos <code className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 text-xs">.zip</code> (JSON + mapas) ou{' '}
              <code className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 text-xs">.json</code> no schema 1.0. A validação checa apenas integridade técnica, sem nunca exibir textos ocultos.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileRef}
              type="file"
              accept=".zip,.json,application/zip,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              disabled={importando}
              onClick={() => fileRef.current?.click()}
              className="touch-btn inline-flex items-center gap-2 rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#11100d] hover:brightness-105 disabled:opacity-50"
            >
              <FolderPlus className="h-4 w-4" />
              Importar Pacote
            </button>
            <button
              type="button"
              disabled={importando}
              onClick={handleCarregarDemo}
              className="touch-btn inline-flex items-center gap-2 rounded-xl border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)] px-4 text-sm font-medium text-[var(--accent-amber)] hover:bg-[var(--accent-amber)]/25 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {importando ? 'Carregando…' : 'Carregar Masmorra de Teste'}
            </button>
          </div>
        </section>

        {/* Lista de campanhas */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Suas Campanhas ({campanhas.length})
            </h2>
          </div>

          {campanhas.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/60 px-6 py-14 text-center">
              <BookOpen className="mb-3 h-10 w-10 text-[var(--text-muted)]" />
              <h3 className="text-base font-medium text-[var(--text-primary)]">
                Nenhuma campanha importada ainda
              </h3>
              <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
                Importe um pacote de capítulo em formato JSON/ZIP ou experimente imediatamente a masmorra fictícia de teste{' '}
                <strong className="text-[var(--text-primary)]">A Cripta do Moleiro</strong>.
              </p>
              <button
                type="button"
                disabled={importando}
                onClick={handleCarregarDemo}
                className="touch-btn mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#111318]"
              >
                <Sparkles className="h-4 w-4" />
                Abrir A Cripta do Moleiro (Teste)
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {campanhas.map((camp) => {
                const prog = progressos.find((p) => p.campanhaId === camp.id)
                const caps = capitulos.filter((c) => c.campanhaId === camp.id)
                const capAtivo = caps.find((c) => c.capituloId === camp.capituloAtivoId) ?? caps[0]
                const salaAtual = capAtivo?.pacote.cartoes.find((c) => c.id === prog?.salaAtualId)
                const entradas = journalCount.filter((j) => j.campanhaId === camp.id).length
                const temHistorico = entradas > 1 || (prog?.ticks ?? 0) > 0 || (prog?.cartoesDestravados.length ?? 0) > 1
                const dif = DIFICULDADES[camp.dificuldade]

                return (
                  <article
                    key={camp.id}
                    className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="folio-title truncate text-lg font-semibold text-[var(--text-primary)]">
                            {camp.nome}
                          </h3>
                          <p className="truncate text-xs text-[var(--text-secondary)]">
                            {capAtivo?.pacote.capitulo_nome ?? 'Capítulo'} · {caps.length} cap.
                          </p>
                        </div>
                        <span className="shrink-0 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--accent-amber)]">
                          {dif.nome}
                        </span>
                      </div>

                      <div className="space-y-2 rounded-xl bg-[var(--bg-inset)] p-3 text-xs">
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <div className="text-[var(--text-muted)]">Sala atual</div>
                            <div className="truncate font-medium text-[var(--text-primary)]">
                              {salaAtual?.titulo_neutro ?? '—'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[var(--text-muted)]">Destravadas</div>
                            <div className="tabular-nums font-medium text-[var(--text-primary)]">
                              {prog?.cartoesDestravados.length ?? 0}/{capAtivo?.pacote.cartoes.length ?? 0}
                            </div>
                          </div>
                          <div>
                            <div className="text-[var(--text-muted)]">Tempo</div>
                            <div className="tabular-nums font-medium text-[var(--text-primary)]">
                              {prog?.ticks ?? 0} ticks ({(prog?.ticks ?? 0) * 5} min)
                            </div>
                          </div>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-surface)]">
                          <div
                            className="h-full rounded-full bg-[var(--accent-amber)] transition-all"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round(
                                  ((prog?.cartoesDestravados.length ?? 0) /
                                    Math.max(1, capAtivo?.pacote.cartoes.length ?? 1)) *
                                    100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onAbrirCampanha(camp.id, temHistorico)}
                        className="touch-btn inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-amber)] px-4 text-sm font-semibold text-[#111318] hover:brightness-105"
                      >
                        <Play className="h-4 w-4" />
                        {temHistorico ? 'Continuar' : 'Iniciar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmExcluir(camp)}
                        aria-label={`Excluir ${camp.nome}`}
                        className="touch-btn flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-[var(--accent-red)]/50 hover:text-[var(--accent-red)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </main>

      {/* Relatório silencioso de validação */}
      <Modal
        open={relatorio !== null}
        onClose={() => setRelatorio(null)}
        title={relatorio?.ok ? 'Pacote importado com sucesso' : 'Falha na validação técnica'}
        subtitle="Relatório silencioso — apenas IDs e caminhos técnicos, sem conteúdo oculto."
      >
        {relatorio && (
          <div className="space-y-4">
            <div
              className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${
                relatorio.ok
                  ? 'border-[var(--accent-green)]/40 bg-[var(--accent-green)]/10 text-[var(--text-primary)]'
                  : 'border-[var(--accent-red)]/40 bg-[var(--accent-red)]/10 text-[var(--text-primary)]'
              }`}
            >
              {relatorio.ok ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-green)]" />
              ) : (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-red)]" />
              )}
              <div>
                {relatorio.ok && relatorio.resumo ? (
                  <p>
                    {relatorio.resumo.cartoes} cartões · {relatorio.resumo.mapas} mapa(s) ({relatorio.imagensSalvas ?? 0} imagem(ns) no pacote) · {relatorio.resumo.mascaras} tarja(s) · {relatorio.resumo.testes} teste(s) silencioso(s).
                  </p>
                ) : (
                  <p>Corrija os erros técnicos listados abaixo antes de importar.</p>
                )}
              </div>
            </div>

            {relatorio.problemas.length > 0 && (
              <ul className="max-h-64 space-y-2 overflow-y-auto text-xs">
                {relatorio.problemas.map((p, i) => (
                  <li
                    key={`${p.caminho}-${i}`}
                    className={`rounded-lg border p-2.5 ${
                      p.severidade === 'erro'
                        ? 'border-[var(--accent-red)]/35 bg-[var(--accent-red)]/5'
                        : 'border-[var(--accent-amber)]/35 bg-[var(--accent-amber)]/5'
                    }`}
                  >
                    <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                      [{p.severidade.toUpperCase()}] {p.caminho} ({p.codigo})
                    </div>
                    <div className="mt-0.5 text-[var(--text-primary)]">{p.mensagem}</div>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRelatorio(null)}
                className="touch-btn rounded-xl border border-[var(--border-strong)] px-4 text-sm text-[var(--text-primary)]"
              >
                Fechar
              </button>
              {relatorio.ok && relatorio.campanhaId && (
                <button
                  type="button"
                  onClick={() => {
                    const id = relatorio.campanhaId!
                    setRelatorio(null)
                    onAbrirCampanha(id, false)
                  }}
                  className="touch-btn rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#111318]"
                >
                  Abrir Campanha
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Confirmação de exclusão */}
      <Modal
        open={confirmExcluir !== null}
        onClose={() => setConfirmExcluir(null)}
        title="Excluir campanha?"
        subtitle={confirmExcluir?.nome}
      >
        {confirmExcluir && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Isso remove os capítulos, mapas, névoa, rabiscos, progresso e diário desta campanha. O acervo global de miniaturas será mantido.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmExcluir(null)}
                className="touch-btn rounded-xl border border-[var(--border-strong)] px-4 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => excluirCampanha(confirmExcluir.id)}
                className="touch-btn rounded-xl bg-[var(--accent-red)] px-4 text-sm font-semibold text-white"
              >
                Excluir
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
