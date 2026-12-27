-- One row per finished arena fight. Win and loss totals are counted from these.
CREATE TABLE fights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  red_id UUID REFERENCES characters(id) ON DELETE SET NULL, -- a deleted opponent does not change your record
  blue_id UUID REFERENCES characters(id) ON DELETE SET NULL,
  result TEXT NOT NULL CHECK (result IN ('red', 'blue', 'draw')),
  ended_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX fights_red_id_idx ON fights (red_id);
CREATE INDEX fights_blue_id_idx ON fights (blue_id);
