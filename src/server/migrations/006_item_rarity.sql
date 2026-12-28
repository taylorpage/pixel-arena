-- The rarity of each copy of an item, chosen when it is created. It is saved, not looked up, so a copy keeps its
-- rarity if src/shared/items.ts changes later or rarity is ever rolled. Items made before this get their item's rarity.
ALTER TABLE items ADD COLUMN rarity TEXT NOT NULL DEFAULT 'common'
  CHECK (rarity IN ('common', 'uncommon', 'rare', 'epic', 'legendary'));
UPDATE items SET rarity = 'uncommon' WHERE item_key IN (
    'health-charm', 'bone-sword', 'spiked-shield', 'wizard-hat', 'chain-armor', 'thief-gloves',
    'healer-gloves', 'running-boots', 'moss-boots', 'lucky-coin');
UPDATE items SET rarity = 'rare' WHERE item_key IN (
    'power-ring', 'guard-amulet', 'golden-sword', 'assassin-blade', 'tower-shield', 'leaf-crown',
    'berserker-helm', 'thorn-armor', 'shadow-garb', 'royal-robe', 'giant-gauntlets', 'thorn-ring',
    'glass-ring', 'scholar-amulet', 'vampire-fang', 'heart-locket');
UPDATE items SET rarity = 'epic' WHERE item_key IN (
    'steel-sword', 'vampire-blade', 'cursed-greatsword', 'dragon-shield', 'knight-helm', 'knight-boots',
    'troll-ring');
UPDATE items SET rarity = 'legendary' WHERE item_key IN (
    'dragon-armor', 'phoenix-feather', 'life-crystal', 'swift-feather');
ALTER TABLE items ALTER COLUMN rarity DROP DEFAULT; -- whoever creates an item must say
