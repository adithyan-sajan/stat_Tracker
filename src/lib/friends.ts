import { supabase } from './supabase'

/** Get 3 random friends for verification */
export async function getRandomFriends(userId: string, count: number = 3): Promise<string[]> {
  const { data: friends, error } = await supabase
    .from('friends')
    .select('friend_id')
    .eq('user_id', userId)
    .eq('status', 'accepted')

  if (error) throw error

  if (!friends || friends.length === 0) return []

  // Shuffle and pick random friends
  const shuffled = friends.map(f => f.friend_id).sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count)
}

/** Get all friends for a user */
export async function getFriends(userId: string) {
  const { data: friends, error } = await supabase
    .from('friends')
    .select(`
      id,
      status,
      created_at,
      friend:profiles!friend_id (
        id,
        email,
        display_name,
        avatar_url
      )
    `)
    .eq('user_id', userId)

  if (error) throw error
  return friends
}

/** Get pending friend requests */
export async function getPendingRequests(userId: string) {
  const { data: requests, error } = await supabase
    .from('friends')
    .select(`
      id,
      status,
      created_at,
      requester:profiles!user_id (
        id,
        email,
        display_name,
        avatar_url
      )
    `)
    .eq('friend_id', userId)
    .eq('status', 'pending')

  if (error) throw error
  return requests
}

/** Send a friend request */
export async function sendFriendRequest(userId: string, targetUserId: string) {
  // Check if already friends or request exists
  const { data: existing } = await supabase
    .from('friends')
    .select('id, status')
    .or(`and(user_id.eq.${userId},friend_id.eq.${targetUserId}),and(user_id.eq.${targetUserId},friend_id.eq.${userId})`)
    .single()

  if (existing) {
    throw new Error('Friend request already exists or already friends')
  }

  const { data, error } = await supabase
    .from('friends')
    .insert({
      user_id: userId,
      friend_id: targetUserId,
      status: 'pending',
    })
    .select()
    .single()

  if (error) throw error
  return data
}

/** Accept a friend request */
export async function acceptFriendRequest(userId: string, requestId: string) {
  const { data: request, error } = await supabase
    .from('friends')
    .update({ status: 'accepted' })
    .eq('id', requestId)
    .eq('friend_id', userId)
    .eq('status', 'pending')
    .select()
    .single()

  if (error) throw error

  // Create reverse friendship
  const { data: friendRequest } = await supabase
    .from('friends')
    .select('user_id, friend_id')
    .eq('id', requestId)
    .single()

  if (friendRequest) {
    await supabase
      .from('friends')
      .insert({
        user_id: friendRequest.friend_id,
        friend_id: friendRequest.user_id,
        status: 'accepted',
      })
  }

  return request
}

/** Remove a friend */
export async function removeFriend(userId: string, friendId: string) {
  const { error } = await supabase
    .from('friends')
    .delete()
    .or(`and(user_id.eq.${userId},friend_id.eq.${friendId}),and(user_id.eq.${friendId},friend_id.eq.${userId})`)

  if (error) throw error
}

/** Get online status of friends (via Realtime presence) */
export function subscribeToFriendPresence(userId: string, callback: (friends: any[]) => void) {
  const channel = supabase
    .channel(`friends:${userId}`)
    .on('presence', { event: 'sync' }, () => {
      const state = supabase.channel(`friends:${userId}`).presenceState()
      const friends = Object.values(state).flat().map((p: any) => p.user_id)
      callback(friends)
    })
    .subscribe()

  return channel
}

/** Update user's online status */
export async function updateOnlineStatus(userId: string, online: boolean) {
  const channel = supabase.channel(`presence:${userId}`)
  await channel.track({ user_id: userId, online })
}