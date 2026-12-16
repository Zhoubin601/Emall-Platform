package com.zhoubibi.emall.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.zhoubibi.emall.entity.Product;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface ProductMapper extends BaseMapper<Product> {
}