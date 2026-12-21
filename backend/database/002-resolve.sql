CREATE TABLE departments(id serial PRIMARY KEY,name text UNIQUE NOT NULL,version int NOT NULL DEFAULT 1);
CREATE TABLE tasks(id serial PRIMARY KEY,group_id text NOT NULL REFERENCES groups,title text NOT NULL,owner text NOT NULL REFERENCES users,due date,done boolean NOT NULL DEFAULT false);
ALTER TABLE users ADD department int REFERENCES departments, ADD active boolean NOT NULL DEFAULT true, ADD version int NOT NULL DEFAULT 1;
ALTER TABLE groups ADD priority text NOT NULL DEFAULT 'กลาง', ADD due date, ADD blocker text;
ALTER TABLE complaints ADD order_no text, ADD sku text;
ALTER TABLE actions ADD category text NOT NULL DEFAULT 'ป้องกัน';
CREATE TRIGGER audit AFTER INSERT OR UPDATE ON departments FOR EACH ROW EXECUTE FUNCTION record_change();
CREATE TRIGGER audit AFTER INSERT OR UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION record_change();
CREATE FUNCTION employee_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO logs(kind,actor,entity,record,reason,request_id,old_data,new_data)
 VALUES('AUDIT',current_setting('rca.actor'),'users',new.email,current_setting('rca.reason'),current_setting('rca.request'),to_jsonb(old)-'password_hash',to_jsonb(new)-'password_hash');
 RETURN NEW;
END $$;
CREATE TRIGGER audit AFTER INSERT OR UPDATE ON users FOR EACH ROW EXECUTE FUNCTION employee_change();
CREATE INDEX tasks_group ON tasks(group_id);
INSERT INTO departments(name) VALUES ('บริการลูกค้า'),('คลังสินค้า'),('โลจิสติกส์'),('บัญชี');
UPDATE users SET department=CASE WHEN role='OWNER' THEN 2 ELSE 1 END;
CREATE VIEW issue_board AS
SELECT g.*,to_char(g.due,'YYYY-MM-DD') due_day,
 CASE WHEN g.state='CONFIRMED' THEN
   CASE WHEN count(a.id)>0 AND bool_and(a.status IN ('IMPLEMENTED','REVIEWED')) THEN 'FOLLOW' ELSE 'FIX' END
 WHEN g.state='REVIEW_REQUIRED' OR EXISTS(SELECT 1 FROM hypotheses h WHERE h.group_id=g.id) THEN 'ANALYZE'
 ELSE 'WAIT' END phase
FROM groups g LEFT JOIN actions a ON a.revision_id=(SELECT id FROM revisions WHERE group_id=g.id ORDER BY revision DESC LIMIT 1)
GROUP BY g.id;
