package com.zhoubibi.emall.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.zhoubibi.emall.entity.Feedback;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Param;

public interface FeedbackMapper extends BaseMapper<Feedback> {

    @Insert("""
            INSERT INTO cms_feedback (user_id, type, content, status, create_time, sender_role, mcp_request_key)
            VALUES (#{feedback.userId}, #{feedback.type}, #{feedback.content}, #{feedback.status},
                    #{feedback.createTime}, #{feedback.senderRole}, #{requestKey})
            ON DUPLICATE KEY UPDATE id = id
            """)
    void insertMcpFeedback(@Param("feedback") Feedback feedback, @Param("requestKey") String requestKey);
}
