-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
ALTER TABLE q_rental ADD COLUMN rent BIGINT NOT NULL DEFAULT 0;
ALTER TABLE q_rental ADD COLUMN deposit BIGINT NOT NULL DEFAULT 0;
ALTER TABLE q_rental ADD COLUMN refunded BIGINT NOT NULL DEFAULT 0;
ALTER TABLE q_rental ADD COLUMN damages BIGINT NOT NULL DEFAULT 0;
ALTER TABLE q_rental ADD COLUMN late BIGINT NOT NULL DEFAULT 0;
ALTER TABLE q_rental ADD COLUMN extra BIGINT NOT NULL DEFAULT 0;
ALTER TABLE q_rental ADD CONSTRAINT valid_amounts CHECK (rent>=0 AND deposit>=0 AND refunded>=0 AND damages>=0 AND late>=0 AND extra>=0 AND refunded<=deposit AND (phase<>'done' OR deposit+extra=refunded+damages+late));
