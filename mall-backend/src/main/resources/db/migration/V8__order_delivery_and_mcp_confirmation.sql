ALTER TABLE oms_order
    ADD COLUMN receiver_name VARCHAR(64) NULL,
    ADD COLUMN receiver_phone VARCHAR(20) NULL,
    ADD COLUMN delivery_address VARCHAR(400) NULL,
    ADD COLUMN mcp_preview_id CHAR(36) NULL,
    ADD UNIQUE INDEX uk_order_mcp_preview (user_id, mcp_preview_id);
