-- Level is now worked out from XP (levelFor in src/shared/rules.ts), so the two can never disagree.
-- Characters above level 1 first get at least the XP their level needs, so nobody loses a level.
UPDATE characters SET xp = GREATEST(xp, 50 * level * (level - 1));
ALTER TABLE characters DROP COLUMN level;
