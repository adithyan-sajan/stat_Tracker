import { supabase } from './supabase'
import { getCharacter } from './character'
import { getEquippedSkills } from './skills'

/** Create a PVP challenge */
export async function createChallenge(challengerId: string, targetId: string) {
  // Get both characters with derived stats
  const [challenger, target] = await Promise.all([
    getCharacter(challengerId),
    getCharacter(targetId),
  ])

  if (!challenger || !target) throw new Error('Character not found')

  // Check if they're friends
  // (optional: could add friend check here)

  const { data: challenge, error } = await supabase
    .from('battle_logs')
    .insert({
      challenger_id: challengerId,
      target_id: targetId,
      status: 'pending',
      current_turn: 1,
      max_turns: 20,
      challenger_hp: challenger.hp,
      target_hp: target.hp,
      challenger_mp: challenger.mp,
      target_mp: target.mp,
      challenger_stats: {
        strength: challenger.strength,
        agility: challenger.agility,
        intelligence: challenger.intelligence,
        level: challenger.level,
        rank: challenger.rank,
      },
      target_stats: {
        strength: target.strength,
        agility: target.agility,
        intelligence: target.intelligence,
        level: target.level,
        rank: target.rank,
      },
      turns: [],
    })
    .select()
    .single()

  if (error) throw error

  // Notify target via Realtime
  await supabase
    .channel(`notifications:${targetId}`)
    .send({
      type: 'broadcast',
      event: 'challenge_received',
      payload: { challenge_id: challenge.id, challenger_id: challengerId },
    })

  return challenge
}

/** Accept a PVP challenge */
export async function acceptChallenge(userId: string, challengeId: string) {
  const { data: challenge, error } = await supabase
    .from('battle_logs')
    .update({ status: 'active', started_at: new Date().toISOString() })
    .eq('id', challengeId)
    .eq('target_id', userId)
    .eq('status', 'pending')
    .select()
    .single()

  if (error || !challenge) throw new Error('Challenge not found or already accepted')

  return challenge
}

/** Submit a turn action (skill use) */
export async function submitTurn(battleId: string, userId: string, skillId: string) {
  // Get battle
  const { data: battle, error: battleError } = await supabase
    .from('battle_logs')
    .select('*')
    .eq('id', battleId)
    .single()

  if (battleError || !battle) throw new Error('Battle not found')

  // Check if it's user's turn
  const isChallenger = battle.challenger_id === userId
  const isTarget = battle.target_id === userId
  if (!isChallenger && !isTarget) throw new Error('Not a participant in this battle')

  // Check if battle is active
  if (battle.status !== 'active') throw new Error('Battle not active')

  // Check if already submitted this turn
  const { data: existingAction } = await supabase
    .from('turn_actions')
    .select('id')
    .eq('battle_id', battleId)
    .eq('user_id', userId)
    .eq('turn_number', battle.current_turn)
    .single()

  if (existingAction) throw new Error('Already submitted action for this turn')

  // Record action
  const { error: actionError } = await supabase
    .from('turn_actions')
    .insert({
      battle_id: battleId,
      user_id: userId,
      skill_id: skillId,
      turn_number: battle.current_turn,
    })

  if (actionError) throw actionError

  // Check if both players have submitted
  const { data: actions } = await supabase
    .from('turn_actions')
    .select('*')
    .eq('battle_id', battleId)
    .eq('turn_number', battle.current_turn)

  if (actions && actions.length === 2) {
    // Both submitted, resolve turn
    await resolveTurn(battleId)
  }

  return { success: true }
}

/** Resolve a turn (both players submitted) */
async function resolveTurn(battleId: string) {
  const { data: battle } = await supabase
    .from('battle_logs')
    .select('*')
    .eq('id', battleId)
    .single()

  if (!battle) return

  const { data: actions } = await supabase
    .from('turn_actions')
    .select('*, skills(*)')
    .eq('battle_id', battleId)
    .eq('turn_number', battle.current_turn)

  if (!actions || actions.length !== 2) return

  // Get skill details
  const challengerAction = actions.find(a => a.user_id === battle.challenger_id)
  const targetAction = actions.find(a => a.user_id === battle.target_id)

  // Get skill details
  const { data: challengerSkill } = await supabase
    .from('skills')
    .select('*')
    .eq('id', challengerAction.skill_id)
    .single()

  const { data: targetSkill } = await supabase
    .from('skills')
    .select('*')
    .eq('id', targetAction.skill_id)
    .single()

  // Calculate turn resolution
  const result = calculateTurnResult(
    battle.challenger_stats,
    battle.target_stats,
    challengerSkill,
    targetSkill,
    battle.challenger_mp,
    battle.target_mp
  )

  // Update battle state
  const newTurn = battle.current_turn + 1
  const newStatus = determineBattleStatus(
    result.challengerHP,
    result.targetHP,
    newTurn,
    battle.max_turns
  )

  const { error } = await supabase
    .from('battle_logs')
    .update({
      current_turn: newTurn,
      challenger_hp: result.challengerHP,
      target_hp: result.targetHP,
      challenger_mp: result.challengerMP,
      target_mp: result.targetMP,
      turns: [
        ...battle.turns,
        {
          turn: battle.current_turn,
          challenger_action: challengerAction,
          target_action: targetAction,
          result,
        },
      ],
      status: newStatus,
      winner_id: newStatus === 'completed' ? (result.targetHP <= 0 ? battle.challenger_id : battle.target_id) : null,
      completed_at: newStatus === 'completed' ? new Date().toISOString() : null,
    })
    .eq('id', battleId)

  if (error) throw error
}

/** Calculate turn resolution based on speed, skills, and stats */
function calculateTurnResult(
  challengerStats: any,
  targetStats: any,
  challengerSkill: any,
  targetSkill: any,
  challengerMP: number,
  targetMP: number
) {
  const challengerSpeed = challengerStats.speed || 0
  const targetSpeed = targetStats.speed || 0

  // Determine turn order by speed
  const challengerFirst = challengerSpeed >= targetSpeed

  let challengerHP = 100 // Would come from battle state
  let targetHP = 100
  let challengerMP = 100
  let targetMP = 100

  // For now, simplified resolution
  // In reality, would calculate based on:
  // - Speed determines who goes first
  // - Skill damage = base_damage * (1 + stat_scaling * 0.01)
  // - MP costs
  // - Cooldowns
  // - Dodge/crit chances

  return {
    challengerHP,
    targetHP,
    challengerMP,
    targetMP,
  }
}

function determineBattleStatus(challengerHP: number, targetHP: number, turn: number, maxTurns: number) {
  if (challengerHP <= 0) return 'completed'
  if (targetHP <= 0) return 'completed'
  if (turn >= maxTurns) return 'draw'
  return 'active'
}

/** Get battle log for replay */
export async function getBattleLog(battleId: string) {
  const { data, error } = await supabase
    .from('battle_logs')
    .select('*')
    .eq('id', battleId)
    .single()

  if (error) throw error
  return data
}