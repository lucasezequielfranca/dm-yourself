/**
 * Biblioteca minimalista de livros PDF com tarjas pretas anti-spoiler.
 */
import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  FileJson,
  FolderPlus,
  Play,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { db, type BookRecord } from '../../data/db'
import {
  anexarTarjasJson,
  carregarLivroDemo,
  importarArquivoLivro,
  type ResultadoImportacaoLivro,
} from '../../data/bookImporter'
import { contarProgressoLivro } from '../../domain/tarjasSchema'
import { Modal } from '../../ui/Overlay'

interface LibraryPageProps {
  onAbrirLivro: (livroId: string) => void
}

function CapaMiniatura({ blob }: { blob?: Blob }) {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => {
      URL.revokeObjectURL(u)
    }
  }, [blob])

  if (!url) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[var(--bg-inset)] text-[var(--text-muted)]">
        <BookOpen className="h-8 w-8 opacity-60" />
      </div>
    )
  }

  return <img src={url} alt="Capa" className="h-full w-full object-cover object-top" />
}

export function LibraryPage({ onAbrirLivro }: LibraryPageProps) {
  const importRef = useRef<HTMLInputElement | null>(null)
  const attachRef = useRef<HTMLInputElement | null>(null)
  const attachTargetIdRef = useRef<string | null>(null)

  const [importando, setImportando] = useState(false)
  const [relatorio, setRelatorio] = useState<ResultadoImportacaoLivro | null>(null)
  const [confirmExcluir, setConfirmExcluir] = useState<BookRecord | null>(null)

  const livros = useLiveQuery(() => db.books.orderBy('updatedAt').reverse().toArray(), [], [])
  const progressos = useLiveQuery(() => db.progress.toArray(), [], [])

  const handleImportar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImportando(true)
    try {
      const buf = await file.arrayBuffer()
      const res = await importarArquivoLivro(buf, file.name)
      setRelatorio(res)
    } finally {
      setImportando(false)
    }
  }

  const handleAnexarTarjas = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    const livroId = attachTargetIdRef.current
    attachTargetIdRef.current = null
    if (!file || !livroId) return
    setImportando(true)
    try {
      const txt = await file.text()
      const res = await anexarTarjasJson(livroId, txt)
      setRelatorio(res)
    } finally {
      setImportando(false)
    }
  }

  const handleCarregarDemo = async () => {
    setImportando(true)
    try {
      const res = await carregarLivroDemo()
      if (res.ok && res.livroId) {
        onAbrirLivro(res.livroId)
      } else {
        setRelatorio(res)
      }
    } finally {
      setImportando(false)
    }
  }

  const excluirLivro = async (id: string) => {
    await db.transaction('rw', db.books, db.progress, async () => {
      await db.books.delete(id)
      await db.progress.delete(id)
    })
    setConfirmExcluir(null)
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[var(--bg-desk)]">
      {/* Cabeçalho enxuto */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <img src="./favicon.svg" alt="" className="h-9 w-9 rounded-xl shadow-md" />
            <div>
              <h1 className="folio-title text-lg font-bold leading-tight text-[var(--text-primary)]">
                DM Yourself
              </h1>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Leitor offline de PDF com tarjas pretas anti-spoiler
              </p>
            </div>
          </div>
          <div className="hidden items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1 text-[11px] text-[var(--text-secondary)] sm:inline-flex">
            <Shield className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            100% offline · Tela cheia
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 pb-12">
        {/* Card principal de importação */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--accent-amber)]/25 bg-[#191612] p-5 sm:p-6">
          <div className="max-w-lg space-y-1.5">
            <h2 className="folio-title text-lg font-semibold text-[var(--text-primary)]">
              Abra seu livro original sem spoilers
            </h2>
            <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
              Importe um pacote{' '}
              <code className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 text-xs text-[var(--text-primary)]">
                .zip
              </code>{' '}
              (PDF + <code className="rounded bg-[var(--bg-inset)] px-1 py-0.5 text-xs">tarjas.json</code>) ou qualquer{' '}
              <code className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 text-xs text-[var(--text-primary)]">
                .pdf
              </code>
              . Tudo que for spoiler fica coberto por tarjas pretas clicáveis com label neutro.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={importRef}
              type="file"
              accept=".zip,.pdf,application/zip,application/pdf"
              onChange={handleImportar}
              className="hidden"
            />
            <input
              ref={attachRef}
              type="file"
              accept=".json,application/json"
              onChange={handleAnexarTarjas}
              className="hidden"
            />
            <button
              type="button"
              data-testid="import-book-btn"
              disabled={importando}
              onClick={() => importRef.current?.click()}
              className="touch-btn inline-flex items-center gap-2 rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#11100d] hover:brightness-105 disabled:opacity-50"
            >
              <FolderPlus className="h-4 w-4" />
              {importando ? 'Importando…' : 'Importar Livro (.zip / .pdf)'}
            </button>
            <button
              type="button"
              data-testid="load-demo-btn"
              disabled={importando}
              onClick={() => void handleCarregarDemo()}
              className="touch-btn inline-flex items-center gap-2 rounded-xl border border-[var(--accent-amber)]/45 bg-[var(--accent-amber-soft)] px-4 text-sm font-medium text-[var(--accent-amber)] hover:bg-[var(--accent-amber)]/22 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              Livro de Teste
            </button>
          </div>
        </section>

        {/* Lista de livros */}
        <section className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-[var(--text-muted)]">
            Sua Biblioteca ({livros.length})
          </h2>

          {livros.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/50 px-6 py-14 text-center">
              <BookOpen className="mb-3 h-10 w-10 text-[var(--text-muted)]" />
              <h3 className="text-base font-medium text-[var(--text-primary)]">
                Nenhum livro importado ainda
              </h3>
              <p className="mt-1 max-w-md text-sm text-[var(--text-secondary)]">
                Importe o <code className="text-xs">.zip</code> da sua campanha ou abra o livro demonstrativo{' '}
                <strong className="text-[var(--text-primary)]">A Cripta do Moleiro</strong> para testar as tarjas clicáveis.
              </p>
              <button
                type="button"
                disabled={importando}
                onClick={() => void handleCarregarDemo()}
                className="touch-btn mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#11100d]"
              >
                <Sparkles className="h-4 w-4" />
                Abrir A Cripta do Moleiro (Teste)
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {livros.map((book) => {
                const prog = progressos.find((p) => p.livroId === book.id)
                const stats = contarProgressoLivro(
                  book.tarjas,
                  prog?.tarjasCustom ?? [],
                  prog?.tarjasRemovidasIds ?? [],
                  prog?.tarjasLimpas ?? []
                )
                return (
                  <article
                    key={book.id}
                    data-testid={`book-card-${book.id}`}
                    className="flex gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="h-32 w-24 shrink-0 overflow-hidden rounded-lg border border-[var(--border-strong)] shadow-md">
                      <CapaMiniatura blob={book.capaBlob} />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <h3 className="folio-title line-clamp-2 text-base font-semibold leading-snug text-[var(--text-primary)]">
                          {book.titulo}
                        </h3>
                        {book.subtitulo && (
                          <p className="truncate text-xs text-[var(--text-secondary)]">
                            {book.subtitulo}
                          </p>
                        )}
                        <div className="tabular-nums flex flex-wrap gap-x-3 gap-y-0.5 pt-1 text-[11px] text-[var(--text-secondary)]">
                          <span>
                            Pág. {prog?.paginaAtual ?? 1}/{book.totalPaginas}
                          </span>
                          <span>
                            Tarjas limpas: {stats.limpas}/{stats.total}
                          </span>
                        </div>
                        {stats.total > 0 && (
                          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-inset)]">
                            <div
                              className="h-full rounded-full bg-[var(--accent-amber)] transition-all"
                              style={{ width: `${stats.percentual}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onAbrirLivro(book.id)}
                          className="touch-btn inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-amber)] px-4 text-sm font-semibold text-[#11100d] hover:brightness-105"
                        >
                          <Play className="h-4 w-4" />
                          Abrir
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            attachTargetIdRef.current = book.id
                            attachRef.current?.click()
                          }}
                          title="Anexar ou atualizar tarjas.json"
                          aria-label={`Anexar tarjas.json para ${book.titulo}`}
                          className="touch-btn flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent-amber)]/50 hover:text-[var(--accent-amber)]"
                        >
                          <FileJson className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmExcluir(book)}
                          title="Excluir livro"
                          aria-label={`Excluir ${book.titulo}`}
                          className="touch-btn flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent-red)]/50 hover:text-[var(--accent-red)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </main>

      {/* Relatório silencioso */}
      <Modal
        open={relatorio !== null}
        onClose={() => setRelatorio(null)}
        title={relatorio?.ok ? 'Livro importado!' : 'Erro ao importar arquivo'}
        subtitle="Relatório técnico silencioso — sem exibir texto oculto."
      >
        {relatorio && (
          <div className="space-y-4">
            <div
              className={`flex items-start gap-3 rounded-xl border p-3.5 text-sm ${
                relatorio.ok
                  ? 'border-[var(--accent-green)]/40 bg-[var(--accent-green)]/10'
                  : 'border-[var(--accent-red)]/40 bg-[var(--accent-red)]/10'
              }`}
            >
              {relatorio.ok ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-green)]" />
              ) : (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-red)]" />
              )}
              <div>
                {relatorio.ok ? (
                  <p>
                    <strong>{relatorio.titulo}</strong> — {relatorio.totalPaginas} página(s) e{' '}
                    <strong>{relatorio.totalTarjas}</strong> tarja(s) carregadas.
                  </p>
                ) : (
                  <p>Corrija os problemas abaixo e tente novamente:</p>
                )}
              </div>
            </div>

            {relatorio.erros.length > 0 && (
              <ul className="max-h-56 space-y-2 overflow-y-auto text-xs">
                {relatorio.erros.map((err, i) => (
                  <li
                    key={`${err.caminho}-${i}`}
                    className="rounded-lg border border-[var(--accent-red)]/35 bg-[var(--accent-red)]/5 p-2.5"
                  >
                    <div className="font-mono text-[11px] text-[var(--text-secondary)]">
                      {err.caminho}
                    </div>
                    <div className="mt-0.5 text-[var(--text-primary)]">{err.mensagem}</div>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRelatorio(null)}
                className="touch-btn rounded-xl border border-[var(--border-strong)] px-4 text-sm"
              >
                Fechar
              </button>
              {relatorio.ok && relatorio.livroId && (
                <button
                  type="button"
                  onClick={() => {
                    const id = relatorio.livroId!
                    setRelatorio(null)
                    onAbrirLivro(id)
                  }}
                  className="touch-btn rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#11100d]"
                >
                  Abrir agora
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
        title="Excluir livro?"
        subtitle={confirmExcluir?.titulo}
      >
        {confirmExcluir && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--text-secondary)]">
              Isso apaga o PDF, as tarjas customizadas e o progresso salvo deste livro neste dispositivo.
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
                onClick={() => void excluirLivro(confirmExcluir.id)}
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
