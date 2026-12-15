import { supabase } from './supabase'
import { spendSkillPoints } from './character'

/** Get all skills available to a user (unlocked + locked) */
export async function getSkills(userId: string) {
  const { data: skills, error } = await supabase
    .from('skills')
    .select('*')
    .eq('is_active', true)
    .order('unlock_cost', { ascending: true })

  if (error) throw error

  // Get user's unlocked skills
  const { data: userSkills } = await supabase
    .from('user_skills')
    .select('skill_id, unlocked_at, equipped_slot')
    .eq('user_id', userId)

  const unlockedIds = new Set(userSkills?.map(s => s.skill_id) || [])
  const equippedSlots = new Map(userSkills?.filter(s => s.equipped_slot !== null).map(s => [s.equipped_slot, s.skill_id]) || [])

  return skills.map(skill => ({
    ...skill,
    unlocked: unlockedIds.has(skill.id),
    unlocked_at: userSkills?.find(s => s.skill_id === skill.id)?.unlocked_at || null,
    equipped: equippedSlots.has(skill.id),
    equipped_slot: equippedSlots.get(skill.id) || null,
  }))
}

/** Unlock a skill for a user (spends skill points) */
export async function unlockSkill(userId: string, skillId: string) {
  // Check if already unlocked
  const { data: existing } = await supabase
    .from('user_skills')
    .select('id')
    .eq('user_id', userId)
    .eq('skill_id', skillId)
    .single()

  if (existing) {
    throw new Error('Skill already unlocked')
  }

  // Get skill cost
  const { data: skill, error: skillError } = await supabase
    .from('skills')
    .select('unlock_cost')
    .eq('id', skillId)
    .single()

  if (skillError || !skill) throw new Error('Skill not found')

  // Spend skill points (atomic)
  await spendSkillPoints(userId, skill.unlock_cost)

  // Record unlock
  const { data, error } = await supabase
    .from('user_skills')
    .insert({
      user_id: userId,
      skill_id: skillId,
      unlocked_at: new Date().toISOString(),
    })
    .select()
    .single()

  if (error) throw error
  return data
}

/** Equip a skill to a slot */
export async function equipSkill(userId: string, skillId: string, slotIndex: number) {
  // Check if skill is unlocked
  const { data: userSkill } = await supabase
    .from('user_skills')
    .select('id')
    .eq('user_id', userId)
    .eq('skill_id', skillId)
    .single()

  if (!userSkill) throw new Error('Skill not unlocked')

  // Check if slot is unlocked for user's level
  const { data: character } = await supabase
    .from('characters')
    .select('level')
    .eq('user_id', userId)
    .single()

  if (!character) throw new Error('Character not found')

  const { getSkillSlotsForLevel } = await import('./constants')
  const maxSlots = getSkillSlotsForLevel(character.level)
  if (slotIndex >= maxSlots) throw new Error('Slot not unlocked yet')

  // Unequip any skill currently in this slot
  await supabase
    .from('user_skills')
    .update({ equipped_slot: null })
    .eq('user_id', userId)
    .eq('equipped_slot', slotIndex)

  // Equip the new skill
  const { data, error } = await supabase
    .from('user_skills')
    .update({ equipped_slot: slotIndex })
    .eq('id', userSkill.id)
    .select()
    .single()

  if (error) throw error
  return data
}

/** Unequip a skill */
export async function unequipSkill(userId: string, skillId: string) {
  const { data, error } = await supabase
    .from('user_skills')
    .update({ equipped_slot: null })
    .eq('user_id', userId)
    .eq('skill_id', skillId)
    .select()
    .single()

  if (error) throw error
  return data
}

/** Get equipped skills for a user */
export async function getEquippedSkills(userId: string) {
  const { data, error } = await supabase
    .from('user_skills')
    .select(`
      *,
      skill:skills (*)
    `)
    .eq('user_id', userId)
    .not('equipped_slot', 'is', null)
    .order('equipped_slot')

  if (error) throw error
  return data
}