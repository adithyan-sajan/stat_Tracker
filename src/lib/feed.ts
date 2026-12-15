import { supabase, uploadPhoto } from './supabase'
import { addXP } from './character'

/** Create a feed post when sharing a quest completion */
export async function createFeedPost(userId: string, questLogId: string, sharedExternally: boolean = false, platform?: string) {
  // Generate unique deep link code for external sharing
  const deepLinkCode = sharedExternally ? crypto.randomUUID() : null

  const { data: post, error } = await supabase
    .from('feed_posts')
    .insert({
      user_id: userId,
      quest_log_id: questLogId,
      shared_externally: sharedExternally,
      external_platform: platform,
      deep_link_code: deepLinkCode,
      bonus_claimed: false,
    })
    .select()
    .single()

  if (error) throw error

  // Grant share bonus
  if (sharedExternally) {
    await grantExternalShareBonus(userId)
  } else {
    await grantInternalShareBonus(userId)
  }

  return post
}

/** Grant +25% XP bonus for in-app share */
async function grantInternalShareBonus(userId: string) {
  // Get the latest quest log to calculate bonus
  const { data: latestLog } = await supabase
    .from('quest_log')
    .select('xp_awarded, stat_awarded, stat_amount')
    .eq('user_id', userId)
    .eq('status', 'verified')
    .order('completed_at', { ascending: false })
    .limit(1)
    .single()

  if (latestLog) {
    const bonusXP = Math.floor(latestLog.xp_awarded * 0.25)
    await addXP(userId, bonusXP)
    // Note: Could also add stat bonus, but keeping it simple for v1
  }
}

/** Grant +50% XP bonus for external share (once per day) */
async function grantExternalShareBonus(userId: string) {
  // Check if already claimed today
  const { data: profile } = await supabase
    .from('profiles')
    .select('external_share_bonus_claimed, external_share_bonus_claimed_at')
    .eq('id', userId)
    .single()

  const today = new Date().toISOString().split('T')[0]
  const claimedToday = profile?.external_share_bonus_claimed_at?.startsWith(today)

  if (claimedToday) return { bonus: 0, claimed: true }

  // Get latest quest for bonus calculation
  const { data: latestLog } = await supabase
    .from('quest_log')
    .select('xp_awarded')
    .eq('user_id', userId)
    .eq('status', 'verified')
    .order('completed_at', { ascending: false })
    .limit(1)
    .single()

  if (!latestLog) return { bonus: 0, claimed: false }

  const bonusXP = Math.floor(latestLog.xp_awarded * 0.5)

  // Award bonus
  await addXP(userId, bonusXP)

  // Update profile
  await supabase
    .from('profiles')
    .update({
      external_share_bonus_claimed: true,
      external_share_bonus_claimed_at: new Date().toISOString(),
    })
    .eq('id', userId)

  return { bonus: bonusXP, claimed: false }
}

/** Handle deep link from external share */
export async function handleDeepLinkShare(code: string) {
  const { data: post, error } = await supabase
    .from('feed_posts')
    .select('*, quest_logs(*)')
    .eq('deep_link_code', code)
    .single()

  if (error || !post) throw new Error('Invalid share link')

  // If user is logged in and hasn't claimed bonus, grant it
  // This would be called when the app opens with the deep link

  return post
}

/** Get feed posts from friends */
export async function getFeedPosts(userId: string, limit = 20, offset = 0) {
  const { data: posts, error } = await supabase
    .from('feed_posts')
    .select(`
      *,
      user:profiles!user_id (
        id,
        email,
        display_name,
        avatar_url
      ),
      quest_log:quest_logs (
        id,
        quest_id,
        xp_awarded,
        stat_awarded,
        stat_amount,
        completed_at,
        quest:quests (
          title,
          category,
          stat_reward
        )
      )
    `)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) throw error
  return posts
}