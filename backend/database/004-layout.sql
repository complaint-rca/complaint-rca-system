CREATE TABLE IF NOT EXISTS board_layout (
  phase text NOT NULL CHECK (phase IN ('WAIT', 'ANALYZE', 'FIX', 'FOLLOW')),
  card_key text NOT NULL,
  position int NOT NULL,
  PRIMARY KEY (phase, card_key)
);
