-- 初始化 E-MALL 导购和优惠券意图节点，保留管理员对已有节点的调整。
INSERT INTO t_intent_node (id, intent_code, name, level, parent_code, kind, mcp_tool_id, sort_order)
SELECT seed.id, seed.intent_code, seed.name, seed.level, seed.parent_code, seed.kind, seed.mcp_tool_id, seed.sort_order
FROM (VALUES
    ('900000000000000205', 'emall_shopping_service', '商城商品与优惠', 1, 'emall_service', 1, NULL, 20),
    ('900000000000000206', 'emall_search_products', 'E-MALL 商品搜索', 2, 'emall_shopping_service', 2, 'emall_search_products', 10),
    ('900000000000000207', 'emall_query_sku', 'E-MALL 商品规格、价格和库存', 2, 'emall_shopping_service', 2, 'emall_query_sku', 20),
    ('900000000000000208', 'emall_query_my_coupons', 'E-MALL 个人可用优惠券', 2, 'emall_shopping_service', 2, 'emall_query_my_coupons', 30)
) AS seed(id, intent_code, name, level, parent_code, kind, mcp_tool_id, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM t_intent_node existing WHERE existing.intent_code = seed.intent_code)
ON CONFLICT DO NOTHING;
