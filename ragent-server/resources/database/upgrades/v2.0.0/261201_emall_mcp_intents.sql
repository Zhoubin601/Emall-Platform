-- 初始化 E-MALL 订单服务意图节点。已有节点及管理员调整可跨重启保留。
INSERT INTO t_intent_node (id, intent_code, name, level, parent_code, kind, mcp_tool_id, sort_order)
SELECT seed.id, seed.intent_code, seed.name, seed.level, seed.parent_code, seed.kind, seed.mcp_tool_id, seed.sort_order
FROM (VALUES
    ('900000000000000201', 'emall_service', 'E-MALL 商城客服', 0, NULL, 1, NULL, 80),
    ('900000000000000202', 'emall_order_service', '商城订单服务', 1, 'emall_service', 1, NULL, 10),
    ('900000000000000203', 'emall_query_order', 'E-MALL 商城订单查询', 2, 'emall_order_service', 2, 'emall_query_order', 10),
    ('900000000000000204', 'emall_query_logistics', 'E-MALL 商城发货状态', 2, 'emall_order_service', 2, 'emall_query_logistics', 20)
) AS seed(id, intent_code, name, level, parent_code, kind, mcp_tool_id, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM t_intent_node existing WHERE existing.intent_code = seed.intent_code)
ON CONFLICT DO NOTHING;
