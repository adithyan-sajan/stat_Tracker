-- Seed data for Solo Leveling Stat Tracker
-- Run after schema.sql

-- Quest templates (15 total: 5 workout→Str, 5 study→Int, 5 move→Agi)
insert into quests (title, description, category, stat_reward, xp_reward, stat_reward_amount, is_daily, is_active) values
-- Workout quests (Strength)
('Morning Pushups', 'Do 20 pushups to start your day', 'workout', 'strength', 100, 5, true, true),
('Evening Squats', 'Complete 30 bodyweight squats', 'workout', 'strength', 120, 6, true, true),
('Plank Hold', 'Hold a plank for 60 seconds', 'workout', 'strength', 100, 5, true, true),
('Pull-up Practice', 'Do as many pull-ups as you can (assisted OK)', 'workout', 'strength', 150, 7, true, true),
('Dumbbell Rows', '3 sets of 12 dumbbell rows each arm', 'workout', 'strength', 130, 6, true, true),

-- Study quests (Intelligence)
('Read 20 Pages', 'Read 20 pages of any book', 'study', 'intelligence', 100, 5, true, true),
('Learn 10 New Words', 'Study 10 new vocabulary words', 'study', 'intelligence', 80, 4, true, true),
('Complete a Course Lesson', 'Finish one lesson of an online course', 'study', 'intelligence', 120, 6, true, true),
('Write 500 Words', 'Write 500 words on any topic', 'study', 'intelligence', 100, 5, true, true),
('Solve 5 Problems', 'Solve 5 coding/math/logic problems', 'study', 'intelligence', 150, 7, true, true),

-- Move quests (Agility)
('Walk 5000 Steps', 'Walk at least 5000 steps today', 'move', 'agility', 80, 4, true, true),
('Stretch for 10 Minutes', 'Full body stretching routine', 'move', 'agility', 60, 3, true, true),
('Jump Rope 5 Minutes', 'Jump rope for 5 minutes straight', 'move', 'agility', 120, 6, true, true),
('Yoga Flow', 'Complete a 15-minute yoga session', 'move', 'agility', 100, 5, true, true),
('HIIT Intervals', '4 rounds of 30s work / 30s rest', 'move', 'agility', 140, 7, true, true)
on conflict do nothing;

-- Skill definitions (12 total: 4 Str, 4 Agi, 4 Int)
insert into skills (name, description, icon, stat_scaling, base_damage, heal_amount, mp_cost, cooldown_seconds, effect_type, effect_data, unlock_cost, is_active) values
-- Strength skills
('Mighty Strike', 'A powerful single-target attack', '⚔️', 'strength', 25, 0, 0, 4, 'damage', '{"multiplier": 1.5}', 1, true),
('Iron Skin', 'Gain damage reduction for 2 turns', '🛡️', 'strength', 0, 0, 10, 15, 'buff', '{"damage_reduction": 0.3, "duration": 2}', 2, true),
('Earthshaker', 'Deal damage to all enemies', '🌍', 'strength', 15, 0, 15, 8, 'damage', '{"aoe": true, "multiplier": 1.2}', 3, true),
('Berserker Rage', 'Increase damage at cost of defense', '😤', 'strength', 0, 0, 20, 10, 'buff', '{"damage_boost": 0.5, "defense_penalty": 0.2, "duration": 3}', 3, true),

-- Agility skills
('Quick Slash', 'Fast attack with high crit chance', '⚡', 'agility', 18, 0, 0, 3, 'damage', '{"multiplier": 1.3, "crit_bonus": 0.2}', 1, true),
('Evasive Maneuver', 'Dodge next attack and counter', '💨', 'agility', 10, 0, 5, 5, 'buff', '{"dodge_chance": 1.0, "counter_damage": 20}', 2, true),
('Shadow Step', 'Teleport behind target, guaranteed hit', '👤', 'agility', 22, 0, 10, 6, 'damage', '{"multiplier": 1.4, "guaranteed_hit": true}', 3, true),
('Poison Blade', 'Apply poison damage over time', '☠️', 'agility', 12, 0, 10, 7, 'debuff', '{"dot_damage": 8, "duration": 3}', 3, true),

-- Intelligence skills
('Fireball', 'Launch a fireball dealing magic damage', '🔥', 'intelligence', 30, 0, 15, 6, 'damage', '{"multiplier": 1.8}', 1, true),
('Healing Light', 'Restore HP to self', '✨', 'intelligence', 0, 35, 10, 5, 'heal', '{"heal_multiplier": 1.5}', 1, true),
('Arcane Shield', 'Absorb damage for 3 turns', '🔮', 'intelligence', 0, 0, 15, 12, 'buff', '{"shield_amount": 50, "duration": 3}', 2, true),
('Meteor Storm', 'Rain meteors on all enemies', '☄️', 'intelligence', 20, 0, 25, 10, 'damage', '{"aoe": true, "multiplier": 1.5}', 3, true)
on conflict do nothing;