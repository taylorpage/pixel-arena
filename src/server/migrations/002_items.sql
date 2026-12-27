ALTER TABLE characters
  ADD COLUMN gold INTEGER NOT NULL DEFAULT 0 CHECK (gold >= 0),
  ADD COLUMN xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0);

-- One row per item, so a single item can be dropped, wagered or sold by changing its owner.
-- item_key names an entry in src/shared/items.ts, which holds its name and bonuses.
CREATE TABLE items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  character_id UUID NOT NULL REFERENCES characters(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  equipped_slot TEXT CHECK (equipped_slot IN ('weapon', 'shield', 'armor')), -- NULL means in the backpack
  created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (character_id, equipped_slot) -- one item per slot, any number in the backpack
);

-- Characters made before items existed keep what they had.
INSERT INTO items (character_id, item_key, equipped_slot) SELECT id, 'training-sword', 'weapon' FROM characters;
INSERT INTO items (character_id, item_key, equipped_slot) SELECT id, 'wooden-shield', 'shield' FROM characters WHERE shield;
ALTER TABLE characters DROP COLUMN shield; -- the equipped shield says this now
