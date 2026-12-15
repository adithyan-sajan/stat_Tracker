import { supabase, uploadPhoto } from './supabase'
import { addXP, addStat } from './character'
import { getRandomFriends } from './friends'

/** Get active quests for a user (daily + one-time) */
export async function getActiveQuests(userId: string) {
  const { data: quests, error } = await supabase
    .from('quests')
    .select('*')
    .eq('is_active', true)
    .order('created_at', { ascending: true })

  if (error) throw error

  // Separate daily and one-time quests
  const daily = quests?.filter(q => q.is_daily) || []
  const oneTime = quests?.filter(q => !q.is_daily) || []

  // Check which daily quests are completed today
  const today = new Date().toISOString().split('T')[0]
  
  // Get completed quest logs for today
  const { data: logs } = await supabase
    .from('quest_log')
    .select('quest_id, status, completed_at')
    .eq('user_id', userId)
    .gte('completed_at', today)

  const completedQuestIds = new Set(
    logs?.filter(l => l.status === 'verified').map(l => l.quest_id) || []
  )

  // Also check pending verifications
  const pendingQuestIds = new Set(
    logs?.filter(l => l.status === 'pending').map(l => l.quest_id) || []
  )

  return {
    daily: daily.map(q => ({
      ...q,
      completed: completedQuestIds.has(q.id),
      pendingVerification: pendingQuestIds.has(q.id),
    })),
    oneTime: oneTime.map(q => ({
      ...q,
      completed: completedQuestIds.has(q.id),
      pendingVerification: pendingQuestIds.has(q.id),
    })),
  };
}

/** Submit quest proof (photo) for verification */
export async function submitQuestProof(userId: string, questId: string, photoFile: File) {
  // Upload photo to Supabase Storage
  const photoUrl = await uploadPhoto(photoFile, userId)

  // Get quest details for reward
  const { data: quest, error: questError } = await supabase
    .from('quests')
    .select('*')
    .eq('id', questId)
    .single()

  if (questError || !quest) throw questError

  // Get 3 random friends for verification
  const friendIds = await getRandomFriends(userId, 3)

  // Create quest log entry with proof
  const { data: questLog, error: logError } = await supabase
    .from('quest_log')
    .insert({
      user_id: userId,
      quest_id: questId,
      proof_url: photoUrl,
      status: 'pending',
      verification_count: 0,
      required_verifications: 2,
      verifier_ids: friendIds,
    })
    .select()
    .single()

  if (logError) throw logError

  // Notify verifiers (in real app, this would be a push notification)
  // For now, we just return the quest log
  return { success: true, questLogId: questLog.id }
}

/** Verify a quest (called by friend verifiers) */
export async function verifyQuest(userId: string, questLogId: string, approved: boolean) {
  const { data: questLog, error } = await supabase
    .from('quest_log')
    .select('*, quests(*)')
    .eq('id', questLogId)
    .single()

  if (error || !questLog) throw error

  // Check if user is a verifier
  if (!questLog.verifier_ids.includes(userId)) {
    throw new Error('Not authorized to verify this quest')
  }

  if (questLog.status !== 'pending') {
    throw new Error('Quest already verified or rejected')
  }

  if (approved) {
    // Increment verification count
    const newCount = questLog.verification_count + 1
    const isVerified = newCount >= questLog.required_verifications

    const { error: updateError } = await supabase
      .from('quest_log')
      .update({
        verification_count: newCount,
        status: isVerified ? 'verified' : 'pending',
        verified_at: isVerified ? new Date().toISOString() : null,
      })
      .eq('id', questLogId)

    if (updateError) throw updateError

    if (isVerified) {
      // Grant XP and stat reward
      const quest = questLog.quests
      await addXP(questLog.user_id, quest.xp_reward)
      await addStat(questLog.user_id, quest.stat_reward, quest.stat_reward_amount)

      // Check for level up
      // (handled in addXP)
    }

    return { success: true, verified: isVerified }
  } else {
    // Reject the quest
    const { error: updateError } = await supabase
      .from('quest_log')
      .update({
        status: 'rejected',
        verified_at: new Date().toISOString(),
      })
      .eq('id', questLogId)

    if (updateError) throw updateError

    return { success: true, verified: false }
  }
}

/** Check for expired quest verifications (24h timeout) */
export async function checkQuestTimeouts() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

  const { data: expiredLogs } = await supabase
    .from('quest_log')
    .select('id, user_id, quest_id')
    .eq('status', 'pending')
    .lt('created_at', cutoff)

  let expiredCount = 0

  for (const log of expiredLogs || []) {
    await supabase
      .from('quest_log')
      .update({ status: 'rejected', verified_at: new Date().toISOString() })
      .eq('id', log.id)
    expiredCount++
  }

  return { expiredCount };
}