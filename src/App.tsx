import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react'
import { LibraryPage } from './features/library/LibraryPage'
import { ReaderPage } from './features/reader/ReaderPage'
import { useReaderStore } from './stores/useReaderStore'

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro na interface:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full items-center justify-center bg-[var(--bg-desk)] p-6 text-center">
          <div className="max-w-md space-y-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-6">
            <h1 className="folio-title text-lg font-semibold text-[var(--text-primary)]">
              Algo deu errado
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="touch-btn rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#11100d]"
            >
              Recarregar
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  const { livroAtivo, abrirLivro, carregarPrefs } = useReaderStore()

  useEffect(() => {
    void carregarPrefs()
  }, [carregarPrefs])

  return (
    <AppErrorBoundary>
      <div className="h-full w-full overflow-hidden bg-[var(--bg-desk)] text-[var(--text-primary)]">
        {livroAtivo ? (
          <ReaderPage />
        ) : (
          <LibraryPage onAbrirLivro={(id) => void abrirLivro(id)} />
        )}
      </div>
    </AppErrorBoundary>
  )
}
