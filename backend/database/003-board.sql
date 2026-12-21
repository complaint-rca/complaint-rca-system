ALTER TABLE groups ADD board_order int NOT NULL DEFAULT 0;
ALTER TABLE complaints ADD work_phase text;
ALTER TABLE complaints ADD CONSTRAINT complaints_work_phase CHECK (work_phase IS NULL OR work_phase IN ('WAIT', 'ANALYZE', 'FIX', 'FOLLOW'));
UPDATE groups SET board_order = numbered.n
FROM (SELECT id, row_number() OVER (ORDER BY id) AS n FROM groups) numbered
WHERE groups.id = numbered.id;
DROP VIEW issue_board;
CREATE VIEW issue_board AS
SELECT g.*, to_char(g.due, 'YYYY-MM-DD') due_day,
 CASE WHEN g.state = 'CONFIRMED' THEN
   CASE WHEN count(a.id) > 0 AND bool_and(a.status IN ('IMPLEMENTED', 'REVIEWED')) THEN 'FOLLOW' ELSE 'FIX' END
 WHEN g.state = 'REVIEW_REQUIRED' OR EXISTS (SELECT 1 FROM hypotheses h WHERE h.group_id = g.id) THEN 'ANALYZE'
 ELSE 'WAIT' END phase
FROM groups g LEFT JOIN actions a ON a.revision_id = (SELECT id FROM revisions WHERE group_id = g.id ORDER BY revision DESC LIMIT 1)
GROUP BY g.id;
UPDATE complaints c SET work_phase = b.phase
FROM issue_board b
WHERE c.group_id = b.id AND c.work_phase IS NULL;
