-- Points a player has put into each stat. These are not totals: level and gear are added on top
-- (stats in src/shared/rules.ts), so 0 means the character is exactly as strong as before.
-- Nothing reads or changes these yet, and luck has no effect in the game yet.
ALTER TABLE characters
  ADD COLUMN stat_health INTEGER NOT NULL DEFAULT 0 CHECK (stat_health >= 0),
  ADD COLUMN stat_attack INTEGER NOT NULL DEFAULT 0 CHECK (stat_attack >= 0),
  ADD COLUMN stat_luck INTEGER NOT NULL DEFAULT 0 CHECK (stat_luck >= 0);
