import { supabase } from './supabase'

/** Request notification permission */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) {
    return 'denied'
  }
  return await Notification.requestPermission()
}

/** Schedule daily quest reminder */
export async function scheduleDailyReminder(time: string = '09:00') {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return
  }

  const [hours, minutes] = time.split(':').map(Number)
  const now = new Date()
  const reminderTime = new Date()
  reminderTime.setHours(hours, minutes, 0, 0)

  if (reminderTime <= now) {
    reminderTime.setDate(reminderTime.getDate() + 1)
  }

  const delay = reminderTime.getTime() - now.getTime()

  setTimeout(() => {
    new Notification('Daily Quest Reminder', {
      body: 'Your daily quests are ready! Complete them to earn XP and stats.',
      icon: '/icon-192.png',
    })

    // Schedule next day
    scheduleDailyReminder()
  }, delay)
}

/** Show quest verified notification */
export function notifyQuestVerified(questTitle: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return
  }

  new Notification('Quest Verified!', {
    body: `Your "${questTitle}" quest was verified by friends!`,
    icon: '/icon-192.png',
  })
}

/** Show challenge received notification */
export function notifyChallengeReceived(challengerName: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return
  }

  new Notification('New Challenge!', {
    body: `${challengerName} challenged you to a duel!`,
    icon: '/icon-192.png',
  })
}

/** Show level up notification */
export function notifyLevelUp(level: number, rank: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return
  }

  new Notification('Level Up!', {
    body: `You reached Level ${level} (Rank ${rank})!`,
    icon: '/icon-192.png',
  })
}

/** Show rank up notification */
export function notifyRankUp(rank: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return
  }

  new Notification('Rank Up!', {
    body: `You are now Rank ${rank}!`,
    icon: '/icon-192.png',
  })
}

/** Show skill unlocked notification */
export function notifySkillUnlocked(skillName: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    return
  }

  new Notification('Skill Unlocked!', {
    body: `You unlocked ${skillName}!`,
    icon: '/icon-192.png',
  })
}

/** Initialize all notifications */
export async function initNotifications() {
  const permission = await requestNotificationPermission()
  if (permission === 'granted') {
    scheduleDailyReminder()
  }
}