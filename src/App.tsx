import { useState, useEffect } from 'react'
import { signInWithGoogle, signOut, getSession, onAuthStateChange } from './lib/auth'
import { ensureCharacter } from './lib/auth'

function App() {
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    ;(async () => {
      const { user: u, error } = await getSession()
      setUser(u ?? null)
      setLoading(false)
      if (u && !error) {
        await ensureCharacter(u.id)
      }
    })()

    const sub = onAuthStateChange((u) => {
      setUser(u ?? null)
      setLoading(false)
    })
    return () => sub?.unsubscribe?.()
  }, [])

  if (loading) return null

  if (!user) {
    return (
      <div style={{ padding: 40, fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
        <h1>Solo Stat Tracker</h1>
        <p>Sign in with Google to start leveling your character</p>
        <button
          onClick={signInWithGoogle}
          style={{
            padding: '12px 24px',
            fontSize: 16,
            cursor: 'pointer',
            background: '#4285F4',
            color: 'white',
            border: 'none',
            borderRadius: 8,
          }}
        >
          Sign in with Google
        </button>
      </div>
    )
  }

  return (
    <div style={{ padding: 20, fontFamily: 'system-ui, sans-serif' }}>
      <h1>Welcome, {user.email ?? 'Hunter'}</h1>
      <button
        onClick={signOut}
        style={{
          padding: '8px 16px',
          fontSize: 14,
          cursor: 'pointer',
          background: '#dc2626',
          color: 'white',
          border: 'none',
          borderRadius: 6,
        }}
      >
        Sign out
      </button>
      <p>Character loaded. Quest system next.</p>
    </div>
  )
}

export default App
