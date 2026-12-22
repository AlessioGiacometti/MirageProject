import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Outlet } from 'react-router-dom'
import SendButton, { type SendStatus } from '../signup/SendButton'
import TextField from '../signup/TextField'
import { checkRole, login, useRole } from '../../data/admin'
import { messageOf } from '../../data/api'

/** Porta dell'area riservata: finché il server non riconosce la password, dentro non si monta niente */
export default function AdminGate() {
  const role = useRole()
  const [error, setError] = useState('')

  const check = useCallback(() => {
    checkRole().catch((err) => setError(messageOf(err)))
  }, [])
  useEffect(() => {
    check()
  }, [check])

  if (role) return <Outlet />
  return (
    <div className="admin">
      <title>Area riservata - Mirage</title>
      <meta name="robots" content="noindex, nofollow" />
      <header className="admin__head">
        <p className="admin__label">Area riservata</p>
        <h1>Entra</h1>
      </header>
      {role === null ? (
        <Login />
      ) : error ? (
        <div className="login">
          <p className="sf__error" role="alert">{error}</p>
          <button type="button" className="btn" onClick={check}>Riprova</button>
        </div>
      ) : (
        <p className="admin__empty">Carico…</p>
      )}
    </div>
  )
}

function Login() {
  const [status, setStatus] = useState<SendStatus>('idle')
  const [error, setError] = useState('')
  const form = useRef<HTMLFormElement>(null)

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (status === 'pending') return
    const input = form.current!.querySelector('input')!
    if (!form.current!.checkValidity()) return input.focus()
    setStatus('pending')
    setError('')
    try {
      await login(input.value)
    } catch (err) {
      setStatus('error')
      setError(messageOf(err))
      input.select()
    }
  }

  return (
    <form ref={form} className="sf login" onSubmit={onSubmit} noValidate>
      <TextField label="Password" hint="Scrivi la password" name="password" type="password" required maxLength={200} autoComplete="current-password" />
      {error && <p className="sf__error" role="alert">{error}</p>}
      <SendButton status={status}>Entra</SendButton>
    </form>
  )
}
