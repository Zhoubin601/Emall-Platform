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

package com.nageoffer.ai.ragent.mcp.config.emall;

import com.baomidou.mybatisplus.core.MybatisConfiguration;
import com.baomidou.mybatisplus.spring.MybatisSqlSessionFactoryBean;
import com.nageoffer.ai.ragent.mcp.dao.emall.mapper.EmallOrderMapper;
import com.nageoffer.ai.ragent.mcp.executor.emall.EmallMcpIdentity;
import com.zaxxer.hikari.HikariDataSource;
import org.apache.ibatis.session.SqlSessionFactory;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;

@Configuration(proxyBeanMethods = false)
@ConditionalOnProperty(prefix = "ragent.emall", name = "enabled", havingValue = "true")
@MapperScan(basePackageClasses = EmallOrderMapper.class, sqlSessionFactoryRef = "emallSqlSessionFactory")
public class EmallDataSourceConfig {

    @Bean(defaultCandidate = false)
    public HikariDataSource emallDataSource(
            @Value("${ragent.emall.datasource.url}") String url,
            @Value("${ragent.emall.datasource.username}") String username,
            @Value("${ragent.emall.datasource.password}") String password) {
        if (!url.startsWith("jdbc:mysql://") || username.isBlank()) {
            throw new IllegalArgumentException("请配置 EMALL_MCP_MYSQL_URL 和 EMALL_MCP_MYSQL_USERNAME");
        }
        HikariDataSource dataSource = new HikariDataSource();
        dataSource.setPoolName("emall-mcp");
        dataSource.setJdbcUrl(url);
        dataSource.setUsername(username);
        dataSource.setPassword(password);
        dataSource.setReadOnly(true);
        dataSource.setMinimumIdle(0);
        dataSource.setMaximumPoolSize(4);
        return dataSource;
    }

    @Bean
    public SqlSessionFactory emallSqlSessionFactory(@Qualifier("emallDataSource") DataSource dataSource) throws Exception {
        MybatisConfiguration configuration = new MybatisConfiguration();
        configuration.setMapUnderscoreToCamelCase(true);
        configuration.setArgNameBasedConstructorAutoMapping(true);
        MybatisSqlSessionFactoryBean factory = new MybatisSqlSessionFactoryBean();
        factory.setConfiguration(configuration);
        factory.setDataSource(dataSource);
        return factory.getObject();
    }

    @Bean
    public EmallMcpIdentity emallMcpIdentity(@Value("${EMALL_MCP_SECRET:}") String secret) {
        return new EmallMcpIdentity(secret);
    }
}
