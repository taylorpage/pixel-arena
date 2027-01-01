-- A ninth slot, for one item that does something when you press a button, such as a healing potion.
ALTER TABLE items DROP CONSTRAINT items_equipped_slot_check;
ALTER TABLE items ADD CONSTRAINT items_equipped_slot_check CHECK (equipped_slot IN
  ('head', 'chest', 'hands', 'feet', 'weapon', 'shield', 'accessory1', 'accessory2', 'usable'));
