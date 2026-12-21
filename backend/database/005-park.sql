ALTER TABLE complaints DROP CONSTRAINT complaints_check1;
ALTER TABLE complaints ADD CONSTRAINT complaints_group_status CHECK (
  status = 'NEEDS_INFO'
  OR (status IN ('GROUPED', 'CLOSED')) = (group_id IS NOT NULL)
);
