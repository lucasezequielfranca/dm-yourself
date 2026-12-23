/** Dados. O RNG é injetável para testes determinísticos. */
export type Rng = () => number // [0, 1)

export const cryptoRng: Rng = () => {
  const a = new Uint32Array(1)
  crypto.getRandomValues(a)
  return a[0] / 2 ** 32
}

let rngAtual: Rng = cryptoRng
export function setRng(r: Rng) {
  rngAtual = r
}
export function getRng(): Rng {
  return rngAtual
}

/** Rola 1 dado de `lados` faces (1..lados). */
export function d(lados: number, rng: Rng = rngAtual): number {
  return 1 + Math.floor(rng() * lados)
}

/** Rola `n` dados de `lados` faces. */
export function rolar(n: number, lados: number, rng: Rng = rngAtual): number[] {
  return Array.from({ length: n }, () => d(lados, rng))
}

export function soma(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0)
}

/** Sorteia um elemento da lista. */
export function sortear<T>(xs: readonly T[], rng: Rng = rngAtual): T {
  return xs[Math.floor(rng() * xs.length)]
}

/** Interpreta "1d8" → 8. */
export function ladosDe(notacao: string): number | null {
  const m = /^1d(\d+)$/.exec(notacao.trim())
  return m ? parseInt(m[1], 10) : null
}

/** Moeda: true = coroa (tails). */
export function moeda(rng: Rng = rngAtual): 'cara' | 'coroa' {
  return rng() < 0.5 ? 'cara' : 'coroa'
}
