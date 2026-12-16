ALTER TABLE cms_feedback
    ADD COLUMN mcp_request_key VARCHAR(36) NULL,
    ADD UNIQUE KEY uk_feedback_mcp_request (user_id, mcp_request_key);
