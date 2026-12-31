-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
CREATE TABLE q_rental(
 id VARCHAR(36) PRIMARY KEY, code VARCHAR(32) NOT NULL UNIQUE, service_key CHAR(1) NOT NULL,
 visit_day DATE NOT NULL, phase VARCHAR(12) NOT NULL, asset VARCHAR(24) NOT NULL,
 issued BIGINT NOT NULL, due_at BIGINT NOT NULL, finished BIGINT,
 CHECK(phase IN ('pending','out','returning','done','cancelled','expired'))
);
CREATE TABLE q_audit(
 id BIGINT AUTO_INCREMENT PRIMARY KEY, event_ms BIGINT NOT NULL, actor VARCHAR(40) NOT NULL,
 action_name VARCHAR(40) NOT NULL, subject VARCHAR(96) NOT NULL, result VARCHAR(16) NOT NULL
);
CREATE INDEX audit_actor ON q_audit(actor,event_ms);
