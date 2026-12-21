/** L'elettrocardiogramma del primo sito Mirage (separatore in home e linea del biglietto). Sugli schermi stretti non si schiaccia: restano fuori le code della linea. */
export default function Pulse({ className }: { className?: string }) {
  return (
    <svg className={['pulse', className].filter(Boolean).join(' ')} viewBox="0 0 820 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <path d="M0 45 H250 L272 45 L286 20 L300 70 L316 4 L334 86 L350 45 H420 L436 45 L448 30 L460 58 L472 45 H820" />
    </svg>
  )
}
