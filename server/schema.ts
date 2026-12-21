import {sqliteTable, text, integer, primaryKey, index} from 'drizzle-orm/sqlite-core'

export const scores=sqliteTable('scores',{
 player:text('player').notNull(),
 weather:text('weather').notNull(),
 name:text('name').notNull(),
 total:integer('total').notNull(),
 lap:integer('lap').notNull(),
 offline:integer('offline').notNull().default(0),
 posted:integer('posted').notNull()
},t=>[primaryKey({columns:[t.player,t.weather]}),index('results').on(t.weather,t.total,t.posted)])

export const runs=sqliteTable('runs',{
 player:text('player').primaryKey(),
 ticket:text('ticket').notNull(),
 weather:text('weather').notNull(),
 started:integer('started').notNull()
},t=>[index('run_expiry').on(t.started)])
