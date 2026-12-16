/*
 * Licensed to the Apache Software Foundation (ASF) under one or more
 * contributor license agreements.  See the NOTICE file distributed with
 * this work for additional information regarding copyright ownership.
 * The ASF licenses this file to You under the Apache License, Version 2.0
 * (the "License"); you may not use this file except in compliance with
 * the License.  You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

package com.nageoffer.ai.ragent.mcp.dao.emall.mapper;

import com.nageoffer.ai.ragent.mcp.dao.emall.entity.EmallProductMatchDO;
import com.nageoffer.ai.ragent.mcp.dao.emall.entity.EmallSkuDO;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public interface EmallCatalogMapper {

    // Keep the promotion window, SKU restriction and stock rule in sync with OrderService.isPromoApplicable.
    String ACTIVE_PROMO_PRICE = """
            CASE WHEN #{now} BETWEEN p.promo_start_time AND p.promo_end_time
                       AND (p.promo_sku_id IS NULL OR p.promo_sku_id = s.id)
                       AND (p.promo_stock IS NULL OR p.promo_stock > 0)
                 THEN p.promo_price END
            """;

    @Select("""
            <script>
            WITH matching_skus AS (
                SELECT p.id AS product_id, p.name AS product_name, s.stock,
                       COALESCE(
            """ + ACTIVE_PROMO_PRICE + """
                       , s.price) AS current_price
                FROM pms_product p
                JOIN pms_sku s ON s.product_id = p.id
                WHERE p.status = 1
                <if test="keyword != null">
                  AND (LOCATE(#{keyword}, p.name) > 0 OR LOCATE(#{keyword}, p.description) > 0)
                </if>
                <if test="categoryId != null">
                  AND (p.category_id = #{categoryId} OR EXISTS (
                      SELECT 1 FROM pms_category c WHERE c.id = p.category_id AND c.parent_id = #{categoryId}
                  ))
                </if>
            )
            SELECT product_id, product_name,
                   COALESCE(MIN(CASE WHEN stock > 0 THEN current_price END), MIN(current_price)) AS price,
                   MAX(CASE WHEN stock > 0 THEN 1 ELSE 0 END) AS in_stock,
                   COUNT(*) OVER () AS match_count
            FROM matching_skus
            WHERE current_price >= 0
            <if test="maxPrice != null">
              AND #{maxPrice} >= current_price
            </if>
            GROUP BY product_id, product_name
            ORDER BY in_stock DESC, price, product_id
            LIMIT #{limit}
            </script>
            """)
    List<EmallProductMatchDO> searchProducts(@Param("keyword") String keyword,
                                            @Param("categoryId") Long categoryId,
                                            @Param("maxPrice") BigDecimal maxPrice,
                                            @Param("now") LocalDateTime now,
                                            @Param("limit") int limit);

    @Select("""
            <script>
            WITH matching_skus AS (
                SELECT s.id AS sku_id, p.name AS product_name, s.spec_name, s.price, s.stock, p.promo_stock,
            """ + ACTIVE_PROMO_PRICE + """
                       AS promo_price
                FROM pms_product p
                JOIN pms_sku s ON s.product_id = p.id
                WHERE p.id = #{productId} AND p.status = 1
                <if test="skuId != null">
                  AND s.id = #{skuId}
                </if>
                <if test="specName != null">
                  AND LOCATE(#{specName}, s.spec_name) > 0
                </if>
            )
            SELECT sku_id, product_name, spec_name, price, promo_price,
                   CASE WHEN promo_price IS NOT NULL AND promo_stock IS NOT NULL
                        THEN LEAST(stock, promo_stock) ELSE stock END AS available_stock,
                   COUNT(*) OVER () AS match_count
            FROM matching_skus
            WHERE COALESCE(promo_price, price) >= 0
            ORDER BY available_stock DESC, sku_id
            LIMIT #{limit}
            </script>
            """)
    List<EmallSkuDO> selectSkus(@Param("productId") long productId,
                               @Param("skuId") Long skuId,
                               @Param("specName") String specName,
                               @Param("now") LocalDateTime now,
                               @Param("limit") int limit);
}
