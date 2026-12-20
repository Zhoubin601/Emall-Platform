package com.zhoubibi.emall.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.zhoubibi.emall.entity.UserCoupon;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;
import org.apache.ibatis.annotations.Select;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Mapper
public interface UserCouponMapper extends BaseMapper<UserCoupon> {
    @Select("""
            SELECT uc.id FROM sms_user_coupon uc JOIN sms_coupon c ON c.id = uc.coupon_id
            WHERE uc.user_id = #{userId} AND uc.status = 0 AND c.end_time >= #{now}
              AND c.min_amount <= #{subtotal} AND c.discount_amount > 0
            ORDER BY GREATEST(0, #{gross} - c.discount_amount), c.end_time, uc.id LIMIT 1
            """)
    Long bestCoupon(@Param("userId") long userId, @Param("now") LocalDateTime now,
                    @Param("subtotal") BigDecimal subtotal, @Param("gross") BigDecimal gross);

    @Update("UPDATE sms_user_coupon SET status = 1, use_time = NOW() " +
            "WHERE id = #{id} AND user_id = #{userId} AND status = 0")
    int consume(@Param("id") Long id, @Param("userId") Long userId);

    @Update("UPDATE sms_user_coupon SET status = #{targetStatus}, use_time = NULL " +
            "WHERE id = #{id} AND user_id = #{userId} AND status = 1")
    int release(
            @Param("id") Long id,
            @Param("userId") Long userId,
            @Param("targetStatus") Integer targetStatus);
}
