import { useState, useEffect } from 'react'
import { signInWithGoogle, signOut, getSession, onAuthStateChange, ensureCharacter } from './lib/auth'
import { getCharacter } from './lib/character'
import { getActiveQuests } from './lib/quests'

function App() {
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [character, setCharacter] = useState<any>(null)
  const [quests, setQuests] = useState<any[]>([])

  useEffect(() => {
    ;(async () => {
      // Handle OAuth redirect callback (e.g. /auth/callback?code=...)
      if (window.location.pathname === '/auth/callback') {
        window.history.replaceState({}, '', '/')
      }

      const { user: u, error } = await getSession()
      setUser(u ?? null)
      setLoading(false)
      if (u && !error) {
        await ensureCharacter(u.id)
        await loadData(u.id)
      }
    })()

    const sub = onAuthStateChange((u) => {
      setUser(u ?? null)
      setLoading(false)
      if (u) {
        ensureCharacter(u.id)
        loadData(u.id)
      } else {
        setCharacter(null)
        setQuests([])
      }
    })
    return () => {
      if (typeof sub?.unsubscribe === 'function') sub.unsubscribe()
    }
  }, [])

  const loadData = async (userId: string) => {
    const c = await getCharacter(userId)
    setCharacter(c ?? null)
    const q = await getActiveQuests(userId)
    setQuests(q)
  }

  if (loading) return null

  if (!user) {
    return (
      <div style={{ padding: 40, fontFamily: 'system-ui, sans-serif', textAlign: 'center', minHeight: '100vh', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <h1 style={{ fontSize: 48, marginBottom: 16 }}>Solo Stat Tracker</h1>
        <p style={{ marginBottom: 32, fontSize: 18, color: '#666' }}>Sign in with Google to start leveling your character</p>
        <button
          onClick={signInWithGoogle}
          style={{
            padding: '14px 32px',
            fontSize: 18,
            cursor: 'pointer',
            background: '#4285F4',
            color: 'white',
            border: 'none',
            borderRadius: 10,
          }}
        >
          Sign in with Google
        </button>
      </div>
    )
  }

  return (
    <div style={{ padding: 20, fontFamily: 'system-ui, sans-serif', minHeight: '100vh' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1>Solo Stat Tracker</h1>
        <button onClick={signOut} style={{ background: '#dc2626', color: 'white', border: 'none', padding: '8px 16px', borderRadius: 6, cursor: 'pointer' }}>
          Sign out
        </button>
      </header>

      {/* Character card */}
      {character && (
        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 16, marginBottom: 24 }}>
          <div style={{ background: '#111', color: 'white', padding: 20, borderRadius: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 12, opacity: 0.7, textTransform: 'uppercase' }}>Level</div>
            <div style={{ fontSize: 32, fontWeight: 'bold' }}>{character.level}</div>
          </div>
          <div style={{ background: '#111', color: 'white', padding: 20, borderRadius: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 12, opacity: 0.7, textTransform: 'uppercase' }}>XP</div>
            <div style={{ fontSize: 24 }}>{character.xp}</div>
          </div>
          <div style={{ background: '#111', color: 'white', padding: 20, borderRadius: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 12, opacity: 0.7, textTransform: 'uppercase' }}>Strength</div>
            <div style={{ fontSize: 24 }}>{character.strength}</div>
          </div>
          <div style={{ background: '#111', color: 'white', padding: 20, borderRadius: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 12, opacity: 0.7, textTransform: 'uppercase' }}>Agility</div>
            <div style={{ fontSize: 24 }}>{character.agility}</div>
          </div>
          <div style={{ background: '#111', color: 'white', padding: 20, borderRadius: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 12, opacity: 0.7, textTransform: 'uppercase' }}>Intelligence</div>
            <div style={{ fontSize: 24 }}>{character.intelligence}</div>
          </div>
          <div style={{ background: '#111', color: 'white', padding: 20, borderRadius: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 12, opacity: 0.7, textTransform: 'uppercase' }}>Skill Points</div>
            <div style={{ fontSize: 24, color: '#f59e0b' }}>{character.skill_points}</div>
          </div>
        </section>
      )}

      {/* Quests */}
      <section style={{ marginBottom: 24 }}>
        <h2 style={{ marginBottom: 12 }}>Quests</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {quests.map((q) => (
            <div key={q.id} style={{ border: '1px solid #e5e5e5', borderRadius: 10, padding: 16, background: q.completed_at ? '#f0fdf4' : '#fff' }}>
              <div style={{ fontWeight: 'bold', marginBottom: 4 }}>{q.title}</div>
              <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 8 }}>{q.category} · {q.is_daily ? 'Daily' : 'One-time'}</div>
              <div style={{ fontSize: 12, opacity: 0.6, marginBottom: 8 }}>+{q.xp_reward} XP</div>
              <button
                disabled={!!q.completed_at}
                onClick={() => handleCompleteQuest(q)}
                style={{
                  width: '100%',
                  padding: 8,
                  borderRadius: 6,
                  border: 'none',
                  background: q.completed_at ? '#9ca3af' : '#111',
                  color: q.completed_at ? '#fff' : '#fff',
                  cursor: q.completed_at ? 'not-allowed' : 'pointer',
                }}
              >
                {q.completed_at ? 'Completed' : 'Complete'}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export default App