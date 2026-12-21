import type { ReactNode } from 'react'

type Props = {
  title: string
  /** Accanto al titolo: un'azione o un link al sito */
  aside?: ReactNode
  children: ReactNode
}

/** Titolo e contenuto di una pagina di Gestione contenuti; le schede sopra le mette AdminContent */
export default function ContentPage({ title, aside, children }: Props) {
  return (
    <>
      <title>{`${title} - Gestione contenuti - Mirage`}</title>
      <div className="cms__title">
        <h1>{title}</h1>
        {aside}
      </div>
      {children}
    </>
  )
}
