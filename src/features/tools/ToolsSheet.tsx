/**
 * Folha inferior de Ferramentas: Oráculo MinDCO, Imersão 1d6, Tempo/Descanso e Plot Armour/Recursos.
 */
import { Clock, Eye, Shield, Sparkles } from 'lucide-react'
import { BottomSheet } from '../../ui/Overlay'
import { OraclePanel } from '../oracle/OraclePanel'
import { ImmersionPanel } from '../immersion/ImmersionPanel'
import { TimePanel } from '../time/TimePanel'
import { ResourcesPanel } from '../resources/ResourcesPanel'

export type AbaFerramenta = 'oraculo' | 'imersao' | 'tempo' | 'recursos'

interface ToolsSheetProps {
  open: boolean
  aba: AbaFerramenta
  onAbaChange: (aba: AbaFerramenta) => void
  onClose: () => void
}

const ABAS: { id: AbaFerramenta; rotulo: string; icon: typeof Sparkles }[] = [
  { id: 'oraculo', rotulo: 'Oráculo MinDCO', icon: Sparkles },
  { id: 'imersao', rotulo: 'Imersão 1d6', icon: Eye },
  { id: 'tempo', rotulo: 'Tempo & Descanso', icon: Clock },
  { id: 'recursos', rotulo: 'Recursos & Plot', icon: Shield },
]

export function ToolsSheet({ open, aba, onAbaChange, onClose }: ToolsSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Ferramentas DM Yourself"
      subtitle="Oráculo, imersão sensorial, tempo e salvaguardas"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {ABAS.map((a) => {
            const Icon = a.icon
            const ativa = aba === a.id
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => onAbaChange(a.id)}
                className={`touch-btn-sm inline-flex items-center justify-center gap-2 rounded-xl border px-3 text-xs font-semibold ${
                  ativa
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{a.rotulo}</span>
              </button>
            )
          })}
        </div>

        <div>
          {aba === 'oraculo' && <OraclePanel />}
          {aba === 'imersao' && <ImmersionPanel />}
          {aba === 'tempo' && <TimePanel />}
          {aba === 'recursos' && <ResourcesPanel />}
        </div>
      </div>
    </BottomSheet>
  )
}
