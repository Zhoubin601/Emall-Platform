package com.zhoubibi.emall.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.zhoubibi.emall.entity.User;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface UserMapper extends BaseMapper<User> {
    // 继承 BaseMapper 之后，这里面空着就行，神功已经大成
}