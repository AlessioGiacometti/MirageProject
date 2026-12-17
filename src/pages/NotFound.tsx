import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="page notfound">
      <h1>Qui non c'è niente</h1>
      <p>È solo un miraggio. Questa pagina non esiste o è stata spostata.</p>
      <Link to="/" className="btn">Torna alla home</Link>
    </div>
  )
}
