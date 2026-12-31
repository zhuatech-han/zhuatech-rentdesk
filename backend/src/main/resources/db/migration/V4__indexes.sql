-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
CREATE INDEX rental_day_phase ON q_rental(visit_day,service_key,phase);
CREATE INDEX rental_asset_due ON q_rental(asset,phase,due_at);
