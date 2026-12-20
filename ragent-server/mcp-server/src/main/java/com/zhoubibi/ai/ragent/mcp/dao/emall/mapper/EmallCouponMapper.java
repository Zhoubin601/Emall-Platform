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

package com.zhoubibi.ai.ragent.mcp.dao.emall.mapper;

import com.zhoubibi.ai.ragent.mcp.dao.emall.entity.EmallCouponDO;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public interface EmallCouponMapper {

    @Select("""
            <script>
            SELECT c.name, c.min_amount, c.discount_amount, c.end_time, uc.id AS user_coupon_id,
                   COUNT(*) OVER () AS match_count
            FROM sms_user_coupon uc
            JOIN sms_coupon c ON c.id = uc.coupon_id
            WHERE uc.user_id = #{mallUserId} AND uc.status = 0
              AND c.end_time >= #{now} AND c.discount_amount >= 0
            <if test="subtotal != null">
              AND #{subtotal} >= c.min_amount
            </if>
            ORDER BY
            <if test="subtotal != null">
              GREATEST(0, #{subtotal} + IF(#{subtotal} >= 99, 0, 10) - c.discount_amount),
            </if>
            c.end_time, c.discount_amount DESC, uc.id
            LIMIT #{limit}
            </script>
            """)
    List<EmallCouponDO> selectUsable(@Param("mallUserId") long mallUserId,
                                    @Param("subtotal") BigDecimal subtotal,
                                    @Param("now") LocalDateTime now,
                                    @Param("limit") int limit);
}
