-- 商城写工具节点默认要求确认，已有节点由管理员维护。
INSERT INTO t_intent_node (id, intent_code, name, level, parent_code, kind, mcp_tool_id, sort_order, require_confirm)
SELECT seed.id, seed.tool, seed.name, 2, seed.parent_code, 2, seed.tool, seed.sort_order, 1
FROM (VALUES
    ('900000000000000209', 'emall_cancel_order', 'E-MALL 取消待付款订单', 'emall_order_service', 30),
    ('900000000000000210', 'emall_request_refund', 'E-MALL 申请退款审核', 'emall_order_service', 40),
    ('900000000000000211', 'emall_create_order', 'E-MALL 创建待付款订单', 'emall_order_service', 50),
    ('900000000000000212', 'emall_submit_feedback', 'E-MALL 提交客服反馈', 'emall_order_service', 60)
) AS seed(id, tool, name, parent_code, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM t_intent_node existing WHERE existing.intent_code = seed.tool)
ON CONFLICT DO NOTHING;
