-- 保留管理员已有设置。下单、取消使用已有的需确认节点。
INSERT INTO t_intent_node (id, intent_code, name, level, parent_code, kind, mcp_tool_id, sort_order, require_confirm)
SELECT seed.id, seed.tool, seed.name, 2, 'emall_shopping_service', 2, seed.tool, seed.sort_order, 0
FROM (VALUES
    ('900000000000000213', 'emall_query_addresses', 'E-MALL 查询我的收货地址', 40),
    ('900000000000000214', 'emall_preview_order', 'E-MALL 订单试算与优惠推荐', 50)
) AS seed(id, tool, name, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM t_intent_node existing WHERE existing.intent_code = seed.tool)
ON CONFLICT DO NOTHING;
