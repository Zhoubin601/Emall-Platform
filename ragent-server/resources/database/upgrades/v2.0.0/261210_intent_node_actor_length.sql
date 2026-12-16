-- Intent node audit fields store usernames from t_user.username.
ALTER TABLE t_intent_node
    ALTER COLUMN create_by TYPE VARCHAR(64),
    ALTER COLUMN update_by TYPE VARCHAR(64);
