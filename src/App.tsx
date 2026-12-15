import { useState, useEffect } from 'react'
import { signInWithGoogle, signOut, getSession, onAuthStateChange, ensureCharacter } from './lib/auth'
import { getCharacter } from './lib/character'
import { getActiveQuests, submitQuestProof } from './lib/quests'
import { getSkills, unlockSkill, equipSkill } from './lib/skills'
import { getFriends, sendFriendRequest, acceptFriendRequest } from './lib/friends'
import { getFeedPosts, createFeedPost } from './lib/feed'
import { createChallenge } from './lib/pvp'
import { initNotifications } from './lib/notifications'

import './App.css'

function App() {
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [character, setCharacter] = useState<any>(null)
  const [quests, setQuests] = useState<any>({ daily: [], oneTime: [] })
  const [skills, setSkills] = useState<any[]>([])
  const [friends, setFriends] = useState<any[]>([])
  const [feedPosts, setFeedPosts] = useState<any[]>([])
  const [activeTab, setActiveTab] = useState<'character' | 'quests' | 'skills' | 'friends' | 'feed'>('character')
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null)
  const [modal, setModal] = useState<{ type: 'photo' | 'skill' | 'friend' | 'share'; data?: any } | null>(null)

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }

  useEffect(() => {
    ;(async () => {
      const { user: u, error } = await getSession()
      setUser(u ?? null)
      setLoading(false)
      if (u && !error) {
        await ensureCharacter(u.id)
        await loadData(u.id)
        initNotifications()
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
        setQuests({ daily: [], oneTime: [] })
        setSkills([])
        setFriends([])
        setFeedPosts([])
      }
    })
    return () => {
      if (typeof sub?.unsubscribe === 'function') sub.unsubscribe()
    }
  }, [])

  const loadData = async (userId: string) => {
    try {
      const [c, q, s, f, fp] = await Promise.all([
        getCharacter(userId),
        getActiveQuests(userId),
        getSkills(userId),
        getFriends(userId),
        getFeedPosts(userId),
      ])
      setCharacter(c)
      setQuests(q)
      setSkills(s)
      setFriends(f)
      setFeedPosts(fp)
    } catch (e) {
      console.error('Failed to load data:', e)
      showToast('Failed to load data', 'error')
    }
  }

  const handleCompleteQuest = async (quest: any) => {
    if (!user) return
    setModal({ type: 'photo', data: quest })
  }

  const handlePhotoSubmit = async (quest: any, photoFile: File) => {
    if (!user) return
    try {
      const result = await submitQuestProof(user.id, quest.id, photoFile)
      showToast('Quest submitted for verification!', 'success')
      setModal(null)
      loadData(user.id)
    } catch (e: any) {
      showToast(e.message, 'error')
    }
  }

  const handleUnlockSkill = async (skill: any) => {
    if (!user) return
    try {
      await unlockSkill(user.id, skill.id)
      showToast('Skill unlocked!', 'success')
      loadData(user.id)
    } catch (e: any) {
      showToast(e.message, 'error')
    }
  }

  const handleEquipSkill = async (skill: any, slotIndex: number) => {
    if (!user) return
    try {
      await equipSkill(user.id, skill.id, slotIndex)
      showToast('Skill equipped!', 'success')
      loadData(user.id)
    } catch (e: any) {
      showToast(e.message, 'error')
    }
  }

  const handleSendFriendRequest = async (targetUserId: string) => {
    if (!user) return
    try {
      await sendFriendRequest(user.id, targetUserId)
      showToast('Friend request sent!', 'success')
      loadData(user.id)
    } catch (e: any) {
      showToast(e.message, 'error')
    }
  }

  const handleAcceptFriendRequest = async (requestId: string) => {
    if (!user) return
    try {
      await acceptFriendRequest(user.id, requestId)
      showToast('Friend request accepted!', 'success')
      loadData(user.id)
    } catch (e: any) {
      showToast(e.message, 'error')
    }
  }

  const handleChallengeFriend = async (friendId: string) => {
    if (!user) return
    try {
      await createChallenge(user.id, friendId)
      showToast('Challenge sent!', 'success')
      loadData(user.id)
    } catch (e: any) {
      showToast(e.message, 'error')
    }
  }

  const handleShareQuest = async (questLogId: string, external: boolean, platform?: string) => {
    if (!user) return
    try {
      await createFeedPost(user.id, questLogId, true, platform)
      showToast('Quest shared!', 'success')
      loadData(user.id)
    } catch (e: any) {
      showToast(e.message, 'error')
    }
  }

  if (loading) return (
    <div className="app loading">
      <div className="system-loader">
        <div className="system-text">SYSTEM INITIALIZING...</div>
        <div className="loader-bar"><div className="loader-fill"></div></div>
      </div>
    </div>
  )

  if (!user) {
    return (
      <div className="app auth-screen">
        <div className="system-window auth-window">
          <div className="window-header">
            <div className="window-title">SYSTEM ACCESS</div>
            <div className="window-controls">
              <span className="control close"></span>
              <span className="control minimize"></span>
              <span className="control maximize"></span>
            </div>
          </div>
          <div className="window-content auth-content">
            <div className="system-logo">⚡</div>
            <h1>SOLO LEVELING SYSTEM</h1>
            <p className="system-text">Welcome, Hunter. The System awaits your awakening.</p>
            <button className="system-btn primary" onClick={signInWithGoogle}>
              <span className="btn-icon">G</span>
              CONNECT WITH GOOGLE
            </button>
            <p className="system-text small">By connecting, you agree to the System's terms.</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="system-header">
        <div className="header-left">
          <div className="system-badge">⚡ SYSTEM v1.0</div>
          <div className="rank-badge rank-{character?.rank?.toLowerCase()}">RANK {character?.rank || 'E'}</div>
        </div>
        <div className="header-center">
          <div className="level-display">
            <span className="level-label">LEVEL</span>
            <span className="level-value">{character?.level || 1}</span>
          </div>
          <div className="xp-bar">
            <div className="xp-fill" style={{ width: `${((character?.xp || 0) % 1000) / 10}%` }}></div>
            <span className="xp-text">{character?.xp || 0} / {character?.level * 1000} XP</span>
          </div>
        </div>
        <div className="header-right">
          <button className="system-btn icon" onClick={() => setActiveTab('feed')} title="Feed">
            <span className="icon">📰</span>
            {feedPosts.length > 0 && <span className="notification-badge">{feedPosts.length}</span>}
          </button>
          <button className="system-btn icon" onClick={() => setModal({ type: 'friend', data: { tab: 'add' } })} title="Friends">
            <span className="icon">👥</span>
            {friends.filter(f => f.status === 'pending').length > 0 && <span className="notification-badge">{friends.filter(f => f.status === 'pending').length}</span>}
          </button>
          <button className="system-btn secondary" onClick={signOut}>SIGN OUT</button>
        </div>
      </header>

      <main className="system-main">
        <nav className="system-nav">
          <button className={`nav-tab ${activeTab === 'character' ? 'active' : ''}`} onClick={() => setActiveTab('character')}>
            <span className="nav-icon">⚡</span> CHARACTER
          </button>
          <button className={`nav-tab ${activeTab === 'quests' ? 'active' : ''}`} onClick={() => setActiveTab('quests')}>
            <span className="nav-icon">📋</span> QUESTS
            {(quests.daily.filter(q => !q.completed && !q.pendingVerification).length + quests.oneTime.filter(q => !q.completed && !q.pendingVerification).length) > 0 && <span className="nav-badge">!</span>}
          </button>
          <button className={`nav-tab ${activeTab === 'skills' ? 'active' : ''}`} onClick={() => setActiveTab('skills')}>
            <span className="nav-icon">⚔️</span> SKILLS
            {character?.skill_points > 0 && <span className="nav-badge">{character.skill_points}</span>}
          </button>
          <button className={`nav-tab ${activeTab === 'friends' ? 'active' : ''}`} onClick={() => setActiveTab('friends')}>
            <span className="nav-icon">👥</span> FRIENDS
          </button>
        </nav>

        <div className="system-content">
          {toast && <div className={`toast toast-${toast.type}`}>{toast.message}</div>}

          {activeTab === 'character' && (
            <div className="tab-panel character-panel">
              <div className="stat-grid">
                <StatCard label="HP" value={character?.hp || 0} icon="❤️" color="#ff4444" />
                <StatCard label="MP" value={character?.mp || 0} icon="💙" color="#4488ff" />
                <StatCard label="STRENGTH" value={character?.strength || 0} icon="💪" color="#ff8800" />
                <StatCard label="AGILITY" value={character?.agility || 0} icon="⚡" color="#00ff88" />
                <StatCard label="INTELLIGENCE" value={character?.intelligence || 0} icon="🧠" color="#aa88ff" />
                <StatCard label="DODGE" value={`${((character?.dodge || 0) * 100).toFixed(1)}%`} icon="💨" color="#88ff88" />
                <StatCard label="CRIT" value={`${((character?.crit || 0) * 100).toFixed(1)}%`} icon="💥" color="#ff4488" />
                <StatCard label="SPEED" value={character?.speed || 0} icon="🏃" color="#ffaa00" />
              </div>

              <div className="section">
                <h3>SKILL POINTS: {character?.skill_points || 0}</h3>
                <p className="system-text">Earn skill points by leveling up. Spend them to unlock skills.</p>
              </div>

              <div className="section">
                <h3>EQUIPPED SKILLS</h3>
                <div className="skill-slots">
                  {[0, 1, 2, 3].map(slot => (
                    <div key={slot} className={`skill-slot ${slot >= (getSkillSlotsForLevel(character?.level || 1) ? 'locked' : '')}`}>
                      <span className="slot-number">{slot + 1}</span>
                      <span className="slot-status">{slot < (getSkillSlotsForLevel(character?.level || 1) ? 'UNLOCKED' : `LVL ${[10, 25, 50][slot] || '?'}`)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'quests' && (
            <div className="tab-panel quests-panel">
              <div className="quest-tabs">
                <button className="quest-tab active">DAILY</button>
                <button className="quest-tab">ONE-TIME</button>
              </div>

              <div className="quest-list">
                {quests.daily.map((quest: any) => (
                  <QuestCard
                    key={quest.id}
                    quest={quest}
                    onComplete={handleCompleteQuest}
                    onShare={(external: boolean, platform?: string) => handleShareQuest(quest.id, true, platform)}
                  />
                ))}
              </div>
              <div className="quest-list">
                {quests.oneTime.map((quest: any) => (
                  <QuestCard
                    key={quest.id}
                    quest={quest}
                    onComplete={handleCompleteQuest}
                    onShare={(external: boolean, platform?: string) => handleShareQuest(quest.id, true, platform)}
                  />
                ))}
              </div>
            </div>
          )}

          {activeTab === 'skills' && (
            <div className="tab-panel skills-panel">
              <div className="skill-tree">
                {skills.map(skill => (
                  <SkillCard
                    key={skill.id}
                    skill={skill}
                    onUnlock={handleUnlockSkill}
                    onEquip={handleEquipSkill}
                    userLevel={character?.level || 1}
                  />
                ))}
              </div>
            </div>
          )}

          {activeTab === 'friends' && (
            <div className="tab-panel friends-panel">
              <div className="friend-tabs">
                <button className="friend-tab active">FRIENDS</button>
                <button className="friend-tab">REQUESTS</button>
                <button className="friend-tab" onClick={() => setModal({ type: 'friend', data: { tab: 'add' } })}>ADD FRIEND</button>
              </div>
              <div className="friend-list">
                {friends.map(friend => (
                  <FriendCard
                    key={friend.id}
                    friend={friend}
                    onChallenge={handleChallengeFriend}
                    onAccept={handleAcceptFriendRequest}
                    onSendRequest={handleSendFriendRequest}
                  />
                ))}
              </div>
            </div>
          )}

          {activeTab === 'feed' && (
            <div className="tab-panel feed-panel">
              <div className="feed-header">
                <h3>SYSTEM FEED</h3>
                <button className="system-btn small" onClick={() => setModal({ type: 'share' })}>SHARE PROGRESS</button>
              </div>
              <div className="feed-list">
                {feedPosts.map((post: any) => (
                  <FeedCard key={post.id} post={post} />
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            {modal.type === 'photo' && (
              <PhotoModal quest={modal.data} onSubmit={handlePhotoSubmit} onClose={() => setModal(null)} />
            )}
            {modal.type === 'skill' && (
              <SkillModal skill={modal.data} onUnlock={handleUnlockSkill} onEquip={handleEquipSkill} onClose={() => setModal(null)} />
            )}
            {modal.type === 'friend' && (
              <FriendModal 
                friends={friends} 
                onSendRequest={handleSendFriendRequest}
                onAccept={handleAcceptFriendRequest}
                onChallenge={handleChallengeFriend}
                onClose={() => setModal(null)}
              />
            )}
            {modal.type === 'share' && (
              <ShareModal onShare={handleShareQuest} onClose={() => setModal(null)} />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// Component helpers
function StatCard({ label, value, icon, color }: { label: string; value: string | number; icon: string; color: string }) {
  return (
    <div className="stat-card" style={{ borderColor: color }}>
      <div className="stat-icon" style={{ color }}>{icon}</div>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

function QuestCard({ quest, onComplete, onShare }: any) {
  const isCompleted = quest.completed || quest.pendingVerification
  return (
    <div className={`quest-card ${quest.pendingVerification ? 'pending' : ''} ${quest.completed ? 'completed' : ''}`}>
      <div className="quest-header">
        <span className="quest-category">{quest.category?.toUpperCase()}</span>
        <span className="quest-type">{quest.is_daily ? 'DAILY' : 'ONE-TIME'}</span>
      </div>
      <h4 className="quest-title">{quest.title}</h4>
      <p className="quest-description">{quest.description}</p>
      <div className="quest-rewards">
        <span className="reward xp">+{quest.xp_reward} XP</span>
        <span className="reward stat">+{quest.stat_reward_amount} {quest.stat_reward.toUpperCase()}</span>
      </div>
      <div className="quest-actions">
        {!isCompleted ? (
          <button className="system-btn primary" onClick={() => onComplete(quest)}>
            SUBMIT PROOF
          </button>
        ) : quest.pendingVerification ? (
          <span className="pending-badge">PENDING VERIFICATION</span>
        ) : (
          <span className="completed-badge">COMPLETED</span>
        )}
        <button className="system-btn ghost" onClick={() => onShare(false, 'twitter')}>SHARE</button>
      </div>
    </div>
  )
}

function SkillCard({ skill, onUnlock, onEquip, userLevel }: any) {
  const canUnlock = !skill.unlocked && (userLevel >= 1) // Simplified
  const canEquip = skill.unlocked
  const isLocked = !skill.unlocked

  return (
    <div className={`skill-card ${skill.unlocked ? 'unlocked' : 'locked'} ${skill.equipped ? 'equipped' : ''}`}>
      <div className="skill-icon">{skill.icon}</div>
      <h4 className="skill-name">{skill.name}</h4>
      <p className="skill-description">{skill.description}</p>
      <div className="skill-stats">
        <span className="skill-stat">{skill.stat_scaling?.toUpperCase()}</span>
        <span className="skill-stat">DMG: {skill.base_damage || 0}</span>
        <span className="skill-stat">MP: {skill.mp_cost || 0}</span>
        <span className="skill-stat">CD: {skill.cooldown_seconds}s</span>
      </div>
      <div className="skill-cost">COST: {skill.unlock_cost} SP</div>
      {!skill.unlocked && canUnlock ? (
        <button className="system-btn primary" onClick={() => onUnlock(skill)}>UNLOCK</button>
      ) : skill.unlocked && !skill.equipped ? (
        <button className="system-btn secondary" onClick={() => onEquip(skill, 0)}>EQUIP</button>
      ) : skill.equipped ? (
        <button className="system-btn equipped" disabled>EQUIPPED</button>
      ) : (
        <span className="locked-text">LOCKED</span>
      )}
    </div>
  )
}

function FriendCard({ friend, onChallenge, onAccept, onSendRequest }: any) {
  return (
    <div className="friend-card">
      <div className="friend-avatar">{friend.friend?.display_name?.[0] || '?'}</div>
      <div className="friend-info">
        <span className="friend-name">{friend.friend?.display_name || friend.friend?.email}</span>
        <span className={`friend-rank rank-${friend.friend?.rank?.toLowerCase()}`}>Rank {friend.friend?.rank || 'E'}</span>
      </div>
      <div className="friend-actions">
        {friend.status === 'pending' ? (
          <button className="system-btn primary" onClick={() => onAccept(friend.id)}>ACCEPT</button>
        ) : friend.status === 'accepted' ? (
          <>
            <button className="system-btn secondary" onClick={() => onChallenge(friend.friend_id)}>CHALLENGE</button>
            <button className="system-btn ghost" onClick={() => onChallenge(friend.friend_id)}>VIEW</button>
          </>
        ) : (
          <button className="system-btn primary" onClick={() => onSendRequest(friend.friend.id)}>ADD</button>
        )}
      </div>
    </div>
  )
}



function PhotoModal({ quest, onSubmit, onClose }: any) {
  const [photo, setPhoto] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setPhoto(file)
      setPreview(URL.createObjectURL(file))
    }
  }

  return (
    <div className="modal-content">
      <h3>SUBMIT PROOF FOR: {quest.title}</h3>
      <p className="system-text">Take a photo as proof of completion</p>
      <input type="file" accept="image/*" capture="environment" onChange={handleFileChange} />
      {preview && <img src={preview} alt="Preview" className="photo-preview" />}
      <div className="modal-actions">
        <button className="system-btn secondary" onClick={onClose}>CANCEL</button>
        <button className="system-btn primary" onClick={() => onSubmit(quest, photo!)} disabled={!photo}>SUBMIT</button>
      </div>
    </div>
  )
}

function SkillModal({ skill, onUnlock, onEquip, onClose }: any) {
  return (
    <div className="modal-content">
      <div className="skill-detail">
        <div className="skill-icon-large">{skill.icon}</div>
        <h3>{skill.name}</h3>
        <p>{skill.description}</p>
        <div className="skill-stats-detail">
          <div className="stat-row"><span>TYPE:</span> <span>{skill.effect_type}</span></div>
          <div className="stat-row"><span>SCALING:</span> <span>{skill.stat_scaling}</span></div>
          <div className="stat-row"><span>BASE DMG:</span> <span>{skill.base_damage}</span></div>
          <div className="stat-row"><span>HEAL:</span> <span>{skill.heal_amount}</span></div>
          <div className="stat-row"><span>MP COST:</span> <span>{skill.mp_cost}</span></div>
          <div className="stat-row"><span>COOLDOWN:</span> <span>{skill.cooldown_seconds}s</span></div>
        </div>
        <div className="skill-cost">UNLOCK COST: {skill.unlock_cost} SP</div>
        {!onUnlock ? (
          <button className="system-btn secondary" onClick={() => onEquip(skill, 0)}>EQUIP</button>
        ) : (
          <button className="system-btn primary" onClick={() => onUnlock(skill)}>UNLOCK FOR {skill.unlock_cost} SP</button>
        )}
      </div>
    </div>
  )
}

function FriendModal({ friends, onSendRequest, onAccept, onChallenge, onClose }: any) {
  return (
    <div className="modal-content">
      <h3>FRIENDS SYSTEM</h3>
      <p className="system-text">Coming soon...</p>
      <button className="system-btn primary" onClick={onClose}>CLOSE</button>
    </div>
  )
}

function ShareModal({ onShare, onClose }: any) {
  return (
    <div className="modal-content">
      <h3>SHARE PROGRESS</h3>
      <div className="share-options">
        <button className="share-btn twitter" onClick={() => onShare(true, 'twitter')}>
          <span>🐦</span> TWITTER (+50% XP DAILY)
        </button>
        <button className="share-btn discord" onClick={() => onShare(true, 'discord')}>
          <span>🎮</span> DISCORD (+50% XP DAILY)
        </button>
        <button className="share-btn instagram" onClick={() => onShare(true, 'instagram')}>
          <span>📸</span> INSTAGRAM (+50% XP DAILY)
        </button>
        <button className="share-btn internal" onClick={() => onShare(false, 'feed')}>
          <span>📰</span> IN-APP FEED (+25% XP)
        </button>
      </div>
      <button className="system-btn secondary" onClick={onClose}>CLOSE</button>
    </div>
  )
}

function FeedCard({ post }: any) {
  return (
    <div className="feed-card">
      <div className="feed-header">
        <div className="feed-avatar">{post.user?.display_name?.[0] || '?'}</div>
        <div className="feed-user">
          <span className="feed-name">{post.user?.display_name}</span>
          <span className="feed-time">{new Date(post.created_at).toLocaleDateString()}</span>
        </div>
      </div>
      <div className="feed-content">
        <p>{post.quest_log?.quest?.title} completed!</p>
        <div className="feed-rewards">+{post.quest_log?.xp_awarded} XP, +{post.quest_log?.stat_amount} {post.quest_log?.stat_awarded?.toUpperCase()}</div>
      </div>
      <div className="feed-actions">
        <button className="feed-action">👍</button>
        <button className="feed-action">💬</button>
        <button className="feed-action">🔗</button>
      </div>
    </div>
  )
}

function getSkillSlotsForLevel(level: number): number {
  let slots = 1
  if (level >= 10) slots++
  if (level >= 25) slots++
  if (level >= 50) slots++
  return Math.min(slots, 4)
}

export default App