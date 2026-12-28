-- Points a player has put into mana, like the other stats in 007_stats.sql. Nothing reads or changes these yet.
ALTER TABLE characters ADD COLUMN stat_mana INTEGER NOT NULL DEFAULT 0 CHECK (stat_mana >= 0);
