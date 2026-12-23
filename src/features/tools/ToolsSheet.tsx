/**
 * Folha inferior de Ferramentas: Oráculo MinDCO, Imersão 1d6, Tempo/Descanso,
 * Plot Armour/Recursos, Recompensas/Serviços e Cola Rápida (DM Yourself).
 */
import { BookOpenCheck, Clock, Coins, Eye, Shield, Sparkles } from 'lucide-react'
import { BottomSheet } from '../../ui/Overlay'
import { OraclePanel } from '../oracle/OraclePanel'
import { ImmersionPanel } from '../immersion/ImmersionPanel'
import { TimePanel } from '../time/TimePanel'
import { ResourcesPanel } from '../resources/ResourcesPanel'
import { RewardsPanel } from '../rewards/RewardsPanel'
import { QuickReferencePanel } from './QuickReferencePanel'

export type AbaFerramenta =
  | 'oraculo'
  | 'imersao'
  | 'tempo'
  | 'recursos'
  | 'recompensas'
  | 'cola'

interface ToolsSheetProps {
  open: boolean
  aba: AbaFerramenta
  onAbaChange: (aba: AbaFerramenta) => void
  onClose: () => void
}

const ABAS: { id: AbaFerramenta; rotulo: string; icon: typeof Sparkles }[] = [
  { id: 'oraculo', rotulo: 'Oráculo', icon: Sparkles },
  { id: 'imersao', rotulo: 'Imersão 1d6', icon: Eye },
  { id: 'tempo', rotulo: 'Tempo', icon: Clock },
  { id: 'recursos', rotulo: 'Recursos', icon: Shield },
  { id: 'recompensas', rotulo: 'Recompensas', icon: Coins },
  { id: 'cola', rotulo: 'Cola Rápida', icon: BookOpenCheck },
]

export function ToolsSheet({ open, aba, onAbaChange, onClose }: ToolsSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Ferramentas DM Yourself"
      subtitle="Oráculo, imersão, tempo, salvaguardas, recompensas e cola rápida"
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-6">
          {ABAS.map((a) => {
            const Icon = a.icon
            const ativa = aba === a.id
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => onAbaChange(a.id)}
                className={`touch-btn-sm inline-flex items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-semibold ${
                  ativa
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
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
          {aba === 'recompensas' && <RewardsPanel />}
          {aba === 'cola' && <QuickReferencePanel />}
        </div>
      </div>
    </BottomSheet>
  )
}
