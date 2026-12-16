package com.zhoubibi.emall.service;

import com.zhoubibi.emall.entity.Feedback;
import com.zhoubibi.emall.mapper.FeedbackMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class FeedbackService {
    private final FeedbackMapper feedbackMapper;

    public static Feedback prepare(String type, String content) {
        if (content == null || content.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "消息内容不能为空");
        }
        if (content.trim().length() > 1000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "消息内容不能超过 1000 个字符");
        }
        if (type == null || type.isBlank() || type.length() > 50 || "在线沟通".equals(type.trim())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请选择有效的反馈类型");
        }
        Feedback feedback = new Feedback();
        feedback.setType(type.trim());
        feedback.setContent(content.trim());
        feedback.setSenderRole(0);
        feedback.setStatus(0);
        return feedback;
    }

    public void submit(Feedback feedback, long userId, String requestKey) {
        feedback.setUserId(userId);
        feedback.setCreateTime(LocalDateTime.now().withNano(0));
        if (requestKey == null) {
            feedbackMapper.insert(feedback);
        } else {
            feedbackMapper.insertMcpFeedback(feedback, requestKey);
        }
    }
}
