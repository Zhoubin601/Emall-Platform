-- Replace the original text placeholders on the seeded products and their SKUs.
UPDATE pms_product AS product
JOIN (
    SELECT 11 AS product_id, 'Huawei+Mate60' AS old_label, 'huawei-mate-60-pro' AS image_name
    UNION ALL SELECT 12, 'Xiaomi+14', 'xiaomi-14'
    UNION ALL SELECT 13, 'Legion+Y9000P', 'lenovo-legion-y9000p'
    UNION ALL SELECT 14, 'Dell+XPS+15', 'dell-xps-15'
    UNION ALL SELECT 15, 'AirPods+Pro', 'airpods-pro-2'
    UNION ALL SELECT 16, '4K+Projector', 'xgimi-4k-projector'
    UNION ALL SELECT 17, 'Keychron+K8', 'keychron-k8'
    UNION ALL SELECT 18, '4K+Monitor', 'lg-27-inch-4k-monitor'
    UNION ALL SELECT 19, 'Cargo+Pants', 'cargo-joggers'
    UNION ALL SELECT 20, 'Jacket', 'outdoor-shell-jacket'
    UNION ALL SELECT 21, 'Dress', 'floral-dress'
    UNION ALL SELECT 22, 'Jeans', 'wide-leg-jeans'
    UNION ALL SELECT 23, 'Green+Tea', 'longjing-green-tea'
    UNION ALL SELECT 24, 'Instant+Coffee', 'saturnbird-instant-coffee'
    UNION ALL SELECT 25, 'Toothbrush', 'philips-electric-toothbrush'
    UNION ALL SELECT 26, 'Hair+Dryer', 'dyson-hair-dryer'
    UNION ALL SELECT 27, 'DJI+Mini+4', 'dji-mini-4-pro'
    UNION ALL SELECT 28, 'Switch+OLED', 'nintendo-switch-oled'
    UNION ALL SELECT 29, '2TB+HDD', 'wd-2tb-portable-drive'
    UNION ALL SELECT 30, 'Smart+Speaker', 'xiaomi-smart-speaker-pro'
) AS image ON image.product_id = product.id
LEFT JOIN pms_sku AS sku
    ON sku.product_id = product.id
    AND sku.pic_url = CONCAT('https://dummyimage.com/400x400/e0f2fe/0369a1.png&text=', image.old_label)
SET product.pic_url = CASE
        WHEN product.pic_url = CONCAT('https://dummyimage.com/400x400/e0f2fe/0369a1.png&text=', image.old_label)
        THEN CONCAT('/uploads/catalog/', image.image_name, '.webp')
        ELSE product.pic_url
    END,
    sku.pic_url = CONCAT('/uploads/catalog/', image.image_name, '.webp')
WHERE sku.id IS NOT NULL
    OR product.pic_url = CONCAT('https://dummyimage.com/400x400/e0f2fe/0369a1.png&text=', image.old_label);

