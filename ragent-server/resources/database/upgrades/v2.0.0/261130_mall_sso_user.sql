-- v2.0.0 商城单点登录账号关联，可重复执行
BEGIN;

ALTER TABLE t_user ADD COLUMN IF NOT EXISTS mall_user_id BIGINT;

CREATE UNIQUE INDEX IF NOT EXISTS uk_t_user_mall_user_id ON t_user (mall_user_id);

COMMENT ON COLUMN t_user.mall_user_id IS '关联的商城用户ID';

COMMIT;
