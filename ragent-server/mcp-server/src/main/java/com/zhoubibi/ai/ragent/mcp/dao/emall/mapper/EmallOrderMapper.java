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

import com.zhoubibi.ai.ragent.mcp.dao.emall.entity.EmallOrderDO;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface EmallOrderMapper {

    @Select("""
            <script>
            SELECT id, order_sn, status, total_amount, create_time
            FROM oms_order
            WHERE user_id = #{mallUserId}
            <if test="from != null">
                AND create_time >= #{from} AND #{to} > create_time
            </if>
            <if test="scope == 'pending_payment'">
                AND status = 0
            </if>
            <if test="scope == 'refund'">
                AND status IN (5, 6)
            </if>
            ORDER BY create_time DESC, id DESC
            LIMIT #{limit}
            </script>
            """)
    List<EmallOrderDO> selectRecent(@Param("mallUserId") long mallUserId,
                                    @Param("from") LocalDateTime from, @Param("to") LocalDateTime to,
                                    @Param("scope") String scope, @Param("limit") int limit);

    @Select("""
            SELECT id, order_sn, status, total_amount, create_time
            FROM oms_order WHERE user_id = #{mallUserId} AND mcp_preview_id = #{previewId}
            """)
    Optional<EmallOrderDO> selectByPreviewId(@Param("mallUserId") long mallUserId, @Param("previewId") String previewId);

    @Select("""
            SELECT id, order_sn, status, total_amount, create_time
            FROM oms_order
            WHERE user_id = #{mallUserId} AND order_sn = #{orderSn}
            ORDER BY id
            LIMIT 1
            """)
    Optional<EmallOrderDO> selectByOrderSn(@Param("mallUserId") long mallUserId, @Param("orderSn") String orderSn);
}
