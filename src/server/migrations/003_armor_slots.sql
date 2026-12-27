-- "armor" becomes four slots, plus two for accessories. Armor already worn is a chest piece.
ALTER TABLE items DROP CONSTRAINT items_equipped_slot_check;
UPDATE items SET equipped_slot = 'chest' WHERE equipped_slot = 'armor';
ALTER TABLE items ADD CONSTRAINT items_equipped_slot_check CHECK (equipped_slot IN
  ('head', 'chest', 'hands', 'feet', 'weapon', 'shield', 'accessory1', 'accessory2'));
