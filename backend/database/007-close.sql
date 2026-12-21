ALTER TABLE complaints DROP CONSTRAINT complaints_group_status;
ALTER TABLE complaints ADD CONSTRAINT complaints_group_status CHECK (
  status IN ('NEEDS_INFO', 'CLOSED')
  OR (status = 'GROUPED') = (group_id IS NOT NULL)
);
