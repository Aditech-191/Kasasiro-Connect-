import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  demoKey: text('demo_key').unique(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').notNull().default(''),
  role: text('role').notNull().default('household'), // household | collector | recycler | admin
  area: text('area').notNull().default('Wandegeya'),
  language: text('language').notNull().default('en'), // en | lg
  points: integer('points').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const recyclers = pgTable('recyclers', {
  id: serial('id').primaryKey(),
  ownerProfileId: integer('owner_profile_id').references(() => profiles.id),
  name: text('name').notNull(),
  area: text('area').notNull(),
  address: text('address').notNull(),
  phoneWhatsapp: text('phone_whatsapp').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  hours: text('hours').notNull().default('Mon–Sat, 8:00 AM – 6:00 PM'),
  description: text('description').notNull().default(''),
  verified: boolean('verified').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const materials = pgTable('materials', {
  id: serial('id').primaryKey(),
  recyclerId: integer('recycler_id')
    .references(() => recyclers.id, { onDelete: 'cascade' })
    .notNull(),
  wasteType: text('waste_type').notNull(), // plastic | paper | glass | metal | organic | ewaste
  pricePerKgUgx: integer('price_per_kg_ugx').notNull(),
  minKg: integer('min_kg').notNull().default(2),
  notes: text('notes').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const pickupRequests = pgTable('pickup_requests', {
  id: serial('id').primaryKey(),
  householdId: integer('household_id')
    .references(() => profiles.id)
    .notNull(),
  wasteType: text('waste_type').notNull(), // plastic | paper | glass | metal | organic | ewaste | hazardous | mixed
  estimatedKg: doublePrecision('estimated_kg').notNull(),
  photoUrl: text('photo_url').notNull().default(''),
  area: text('area').notNull(),
  parishNote: text('parish_note').notNull().default(''),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  preferredTime: text('preferred_time').notNull(),
  isSorted: boolean('is_sorted').notNull().default(true),
  status: text('status').notNull().default('open'), // open | accepted | collected | cancelled
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pickups = pgTable('pickups', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id')
    .references(() => pickupRequests.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  collectorId: integer('collector_id')
    .references(() => profiles.id)
    .notNull(),
  recyclerId: integer('recycler_id').references(() => recyclers.id),
  actualKg: doublePrecision('actual_kg'),
  sortedVerified: boolean('sorted_verified').notNull().default(true),
  pointsAwarded: integer('points_awarded').notNull().default(0),
  collectorNotes: text('collector_notes').notNull().default(''),
  acceptedAt: timestamp('accepted_at').defaultNow().notNull(),
  collectedAt: timestamp('collected_at'),
});

export const pointsLedger = pgTable('points_ledger', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id')
    .references(() => profiles.id)
    .notNull(),
  delta: integer('delta').notNull(),
  reason: text('reason').notNull(),
  category: text('category').notNull(), // pickup | sorted_bonus | quiz | redemption
  referenceId: text('reference_id').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const lessons = pgTable('lessons', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  wasteType: text('waste_type').notNull(),
  title: text('title').notNull(),
  titleLg: text('title_lg').notNull().default(''),
  summary: text('summary').notNull(),
  dosJson: text('dos_json').notNull(),
  dontsJson: text('donts_json').notNull(),
  whereItGoes: text('where_it_goes').notNull(),
  pointsReward: integer('points_reward').notNull().default(25),
  sortOrder: integer('sort_order').notNull().default(1),
});

export const quizQuestions = pgTable('quiz_questions', {
  id: serial('id').primaryKey(),
  lessonId: integer('lesson_id')
    .references(() => lessons.id, { onDelete: 'cascade' })
    .notNull(),
  question: text('question').notNull(),
  optionsJson: text('options_json').notNull(),
  correctIndex: integer('correct_index').notNull(),
  explanation: text('explanation').notNull(),
  pointsReward: integer('points_reward').notNull().default(25),
});

export const badges = pgTable('badges', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  minPoints: integer('min_points').notNull(),
  iconName: text('icon_name').notNull(),
});

export const quizCompletions = pgTable(
  'quiz_completions',
  {
    id: serial('id').primaryKey(),
    profileId: integer('profile_id')
      .references(() => profiles.id)
      .notNull(),
    lessonId: integer('lesson_id')
      .references(() => lessons.id, { onDelete: 'cascade' })
      .notNull(),
    score: integer('score').notNull(),
    totalQuestions: integer('total_questions').notNull(),
    passed: boolean('passed').notNull().default(false),
    completedAt: timestamp('completed_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('quiz_profile_lesson_idx').on(table.profileId, table.lessonId)],
);

export const rewardRedemptions = pgTable('reward_redemptions', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id')
    .references(() => profiles.id)
    .notNull(),
  perkId: text('perk_id').notNull(),
  perkTitle: text('perk_title').notNull(),
  pointsSpent: integer('points_spent').notNull(),
  voucherCode: text('voucher_code').notNull(),
  recipientNote: text('recipient_note').notNull().default(''),
  status: text('status').notNull().default('issued'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatSessions = pgTable('chat_sessions', {
  id: serial('id').primaryKey(),
  profileId: integer('profile_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull().default('household'),
  language: text('language').notNull().default('en'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => chatSessions.id, { onDelete: 'cascade' })
    .notNull(),
  profileId: integer('profile_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  sender: text('sender').notNull(), // user | assistant
  content: text('content').notNull(),
  language: text('language').notNull().default('en'),
  actionRoute: text('action_route').notNull().default(''),
  actionLabel: text('action_label').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatAnalytics = pgTable('chat_analytics', {
  id: serial('id').primaryKey(),
  normalizedQuestion: text('normalized_question').notNull(),
  role: text('role').notNull().default('guest'),
  language: text('language').notNull().default('en'),
  screen: text('screen').notNull().default('pickups'),
  answered: boolean('answered').notNull().default(true),
  topic: text('topic').notNull().default('general'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const profilesRelations = relations(profiles, ({ many }) => ({
  pickupRequests: many(pickupRequests),
  pointsLedger: many(pointsLedger),
  chatSessions: many(chatSessions),
}));

export const chatSessionsRelations = relations(chatSessions, ({ one, many }) => ({
  profile: one(profiles, {
    fields: [chatSessions.profileId],
    references: [profiles.id],
  }),
  messages: many(chatMessages),
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
  session: one(chatSessions, {
    fields: [chatMessages.sessionId],
    references: [chatSessions.id],
  }),
}));

export const recyclersRelations = relations(recyclers, ({ many }) => ({
  materials: many(materials),
}));

export const materialsRelations = relations(materials, ({ one }) => ({
  recycler: one(recyclers, {
    fields: [materials.recyclerId],
    references: [recyclers.id],
  }),
}));

export const lessonsRelations = relations(lessons, ({ many }) => ({
  questions: many(quizQuestions),
}));

export const quizQuestionsRelations = relations(quizQuestions, ({ one }) => ({
  lesson: one(lessons, {
    fields: [quizQuestions.lessonId],
    references: [lessons.id],
  }),
}));
