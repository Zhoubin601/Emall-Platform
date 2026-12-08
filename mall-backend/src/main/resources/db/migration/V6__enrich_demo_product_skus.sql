-- 为仍使用单一默认 SKU 的内置演示商品补充规格。新增价格和套装内容为演示配置。
CREATE TEMPORARY TABLE emall_demo_sku_defaults (
    product_id BIGINT PRIMARY KEY,
    sku_id BIGINT NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    spec_name VARCHAR(255) NOT NULL,
    price DECIMAL(10, 2) NOT NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

INSERT INTO emall_demo_sku_defaults (product_id, sku_id, product_name, spec_name, price) VALUES
    (2, 3, 'MacBook Pro M3', '16GB 内存 / 512GB SSD', 14999.00),
    (4, 5, 'RGB 机械键盘 青轴', '青轴 · 104 键有线款', 499.00),
    (5, 6, '纯棉基础款 白色T恤', '白色 · M', 59.00),
    (6, 7, '意式深度烘焙 咖啡豆', '250g / 袋', 89.00),
    (7, 8, '人体工学 无线鼠标', '曜石黑', 399.00),
    (8, 9, '复古胶片 照相机', '单机版', 2599.00),
    (9, 10, '时尚百搭 运动跑鞋', '42 码', 499.00),
    (10, 11, '极简风 陶瓷马克杯', '300mL · 单只装', 29.00),
    (11, 12, '华为 Mate 60 Pro', '12GB + 512GB', 6999.00),
    (12, 13, '小米 14 徕卡光学', '12GB + 256GB', 4599.00),
    (13, 14, '联想 拯救者 Y9000P', '16GB 内存 / 1TB SSD', 9999.00),
    (14, 15, '戴尔 XPS 15', '16GB 内存 / 512GB SSD', 12999.00),
    (15, 16, '苹果 AirPods Pro 2', 'MagSafe 充电盒 · USB-C', 1899.00),
    (16, 17, '极米 4K 投影仪', '标准套装 · 主机与遥控器', 5499.00),
    (17, 18, 'Keychron 机械键盘', 'K8 · 茶轴', 499.00),
    (18, 19, 'LG 27寸 4K 显示器', '标准版 · 含原装底座', 1999.00),
    (19, 20, '日系复古 工装束脚裤', 'M', 129.00),
    (20, 21, '防泼水 户外冲锋衣', 'L', 299.00),
    (21, 22, '法式复古 碎花连衣裙', 'M', 189.00),
    (22, 23, '高腰显瘦 阔腿牛仔裤', '28 码', 139.00),
    (23, 24, '西湖龙井 明前特级', '100g · 罐装', 258.00),
    (24, 25, '三顿半 冻干咖啡', '24 颗装 · 1 盒', 159.00),
    (25, 26, '飞利浦 电动牙刷', '标准套装 · 含 1 支刷头', 299.00),
    (26, 27, '戴森 智能吹风机', '标准套装 · 含顺发风嘴', 2999.00),
    (27, 28, '大疆 无人机 Mini 4', '标准版 · DJI RC-N2', 4799.00),
    (28, 29, '任天堂 Switch OLED', '白色 Joy-Con 套装', 2299.00),
    (29, 30, '西部数据 2TB 硬盘', '2TB · 标准版', 459.00),
    (30, 31, '小米 智能音箱 Pro', '单只装', 299.00);

CREATE TEMPORARY TABLE emall_demo_sku_variants (
    product_id BIGINT NOT NULL,
    spec_name VARCHAR(255) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    stock_percent INT NOT NULL,
    PRIMARY KEY (product_id, spec_name)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- stock_percent 是扣除原 SKU 活动保留量后可分配库存的百分比，余量留在原 SKU。
INSERT INTO emall_demo_sku_variants (product_id, spec_name, price, stock_percent) VALUES
    (2, '16GB 内存 / 1TB SSD', 16499.00, 30),
    (4, '青轴 · 87 键无线款', 529.00, 30),
    (5, '白色 · S', 59.00, 15),
    (5, '白色 · L', 59.00, 30),
    (5, '白色 · XL', 59.00, 20),
    (6, '500g / 袋', 159.00, 35),
    (7, '云雾白', 399.00, 40),
    (8, '胶卷套装 · 含 1 卷胶卷', 2699.00, 30),
    (9, '39 码', 499.00, 8),
    (9, '40 码', 499.00, 12),
    (9, '41 码', 499.00, 18),
    (9, '43 码', 499.00, 18),
    (9, '44 码', 499.00, 9),
    (10, '300mL · 含杯盖', 39.00, 25),
    (10, '450mL · 单只装', 39.00, 25),
    (11, '12GB + 1TB', 7999.00, 25),
    (12, '12GB + 512GB', 4999.00, 35),
    (13, '32GB 内存 / 1TB SSD', 10999.00, 30),
    (14, '32GB 内存 / 1TB SSD', 14999.00, 30),
    (15, 'MagSafe 充电盒 · Lightning', 1899.00, 25),
    (16, '投影套装 · 含幕布', 5999.00, 40),
    (17, 'K8 · 红轴', 499.00, 35),
    (17, 'K8 · 青轴', 499.00, 20),
    (18, '桌面套装 · 含增高架', 2199.00, 30),
    (19, 'S', 129.00, 15),
    (19, 'L', 129.00, 30),
    (19, 'XL', 129.00, 20),
    (20, 'M', 299.00, 25),
    (20, 'XL', 299.00, 25),
    (20, 'XXL', 299.00, 10),
    (21, 'S', 189.00, 25),
    (21, 'L', 189.00, 25),
    (21, 'XL', 189.00, 12),
    (22, '26 码', 139.00, 10),
    (22, '27 码', 139.00, 20),
    (22, '29 码', 139.00, 20),
    (22, '30 码', 139.00, 10),
    (23, '250g · 礼盒装', 599.00, 25),
    (24, '24 颗装 · 含随行杯', 189.00, 30),
    (25, '刷头套装 · 共 3 支刷头', 359.00, 30),
    (26, '收纳套装 · 加配收纳包', 3199.00, 30),
    (27, '带屏遥控版 · DJI RC 2', 5499.00, 24),
    (27, '畅飞套装 · DJI RC 2', 6499.00, 20),
    (28, '霓虹蓝 / 霓虹红 Joy-Con 套装', 2299.00, 35),
    (29, '2TB · 含收纳包', 489.00, 30),
    (30, '桌面套装 · 含防滑底座', 329.00, 25);

CREATE TEMPORARY TABLE emall_demo_sku_candidates (
    product_id BIGINT PRIMARY KEY,
    sku_id BIGINT NOT NULL,
    spec_name VARCHAR(255) NOT NULL,
    stock INT NOT NULL,
    pic_url VARCHAR(255),
    reserved_stock INT NOT NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

START TRANSACTION;

INSERT INTO emall_demo_sku_candidates (product_id, sku_id, spec_name, stock, pic_url, reserved_stock)
SELECT defaults.product_id, defaults.sku_id, defaults.spec_name, sku.stock, sku.pic_url,
       CASE WHEN product.promo_sku_id = sku.id
            THEN LEAST(sku.stock, GREATEST(COALESCE(product.promo_stock, 0), 0))
            ELSE 0 END AS reserved_stock
FROM emall_demo_sku_defaults AS defaults
JOIN pms_product AS product ON product.id = defaults.product_id
    AND CONVERT(product.name USING utf8mb4) COLLATE utf8mb4_unicode_ci = defaults.product_name
JOIN pms_sku AS sku ON sku.id = defaults.sku_id AND sku.product_id = product.id
LEFT JOIN pms_sku AS other_sku ON other_sku.product_id = product.id AND other_sku.id <> sku.id
WHERE sku.spec_name = '默认标准款' AND sku.price = defaults.price
  AND sku.stock >= 0 AND other_sku.id IS NULL
FOR UPDATE OF product, sku;

CREATE TEMPORARY TABLE emall_demo_sku_allocations ENGINE = InnoDB AS
SELECT candidate.product_id, variant.spec_name, variant.price, candidate.pic_url,
       FLOOR((candidate.stock - candidate.reserved_stock) * variant.stock_percent / 100) AS stock
FROM emall_demo_sku_candidates AS candidate
JOIN emall_demo_sku_variants AS variant ON variant.product_id = candidate.product_id;

-- 原 SKU ID 留给现有购物车、订单及绑定该规格的促销；新规格由数据库分配 ID。
INSERT INTO pms_sku (product_id, spec_name, price, stock, pic_url)
SELECT product_id, spec_name, price, stock, pic_url
FROM emall_demo_sku_allocations
ORDER BY product_id, spec_name;

UPDATE pms_sku AS sku
JOIN emall_demo_sku_candidates AS candidate ON candidate.sku_id = sku.id
JOIN (
    SELECT product_id, SUM(stock) AS stock
    FROM emall_demo_sku_allocations
    GROUP BY product_id
) AS allocated ON allocated.product_id = candidate.product_id
SET sku.spec_name = candidate.spec_name,
    sku.stock = candidate.stock - allocated.stock;

UPDATE pms_product AS product
JOIN emall_demo_sku_candidates AS candidate ON candidate.product_id = product.id
SET product.stock = candidate.stock
WHERE product.stock <> candidate.stock;

-- 索尼耳机原有两个 SKU，保留 ID 和库存，只整理仍为演示初始值的规格名。
UPDATE pms_sku AS sku
JOIN pms_product AS product ON product.id = sku.product_id AND product.name = '索尼头戴式降噪耳机'
LEFT JOIN pms_sku AS same_name
    ON same_name.product_id = sku.product_id
    AND same_name.spec_name = CASE sku.id WHEN 4 THEN '黑色' WHEN 32 THEN '银色' END
SET sku.spec_name = CASE sku.id WHEN 4 THEN '黑色' WHEN 32 THEN '银色' END
WHERE product.id = 3 AND sku.price = 1899.00 AND same_name.id IS NULL
  AND ((sku.id = 4 AND sku.spec_name = '默认标准款') OR (sku.id = 32 AND sku.spec_name = '2222'));

-- 旧演示数据的 iPhone 商品标价取了 512GB 规格价，调整为已有的 256GB 常规起价。
UPDATE pms_product AS product
JOIN pms_sku AS base_sku ON base_sku.id = 1 AND base_sku.product_id = product.id
JOIN pms_sku AS high_sku ON high_sku.id = 2 AND high_sku.product_id = product.id
SET product.price = base_sku.price
WHERE product.id = 1 AND product.name = 'iPhone 15 Pro Max' AND product.price = 9999.00
  AND base_sku.spec_name = '钛金属 256GB (标准版)' AND base_sku.price = 8999.00
  AND high_sku.spec_name = '钛金属 512GB (高配版)' AND high_sku.price = 9999.00;

COMMIT;

DROP TEMPORARY TABLE emall_demo_sku_allocations, emall_demo_sku_candidates,
                     emall_demo_sku_variants, emall_demo_sku_defaults;
