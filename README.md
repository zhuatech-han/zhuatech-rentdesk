[中文](README.md) | [English](README.en.md)

# RentDesk · 知华设备租赁管理系统

[知华科技（上海如静知华信息科技有限公司）](https://www.zhuatech.cn/) · v1.1.0 · Spring Boot 4、Vue 3、MySQL 8.4

面向摄影工作室、影音器材馆和单店设备出租柜台。顾客按时段预约，店员按设备码交付和验收。每台设备独立出单，租金、押金、超时费和赔偿分开记账。

**源码公开，仅限非商业学习交流。商业授权或深度定制开发请联系知华科技**，微信 zhuatech / zhuatech2，邮箱 [han@zhuatech.cn](mailto:han@zhuatech.cn)。[使用手册](docs/operations.md) · [授权与联系](#授权与联系)

#### 器材目录与时段余量

![器材目录与时段余量](docs/images/catalog.png)

## 顾客预约

按品类、关键词和起租时间选器材，选择自提或配送。小时、天、周三种计费单位都可设置最低租期、零租金、零押金和超时单价。按所选数量与时长显示合计，提交时复查库存。多台可分开归还，待交付可取消，租用中可申请续租或归还。

<img src="docs/images/mobile.png" width="210" alt="手机端目录"> <img src="docs/images/reserve.png" width="210" alt="预约试算"> <img src="docs/images/orders.png" width="210" alt="我的租单"> <img src="docs/images/receipt.png" width="210" alt="结算明细">

## 店员办理

线上和门店共用库存。按单号、设备码或手机号查找租单，门店开单可指定实物。确认收到线下款项后交付。续租审批复查时段冲突。归还时按应还时间计算超时费，有损坏需登记原因并转入维修。

示例中一台相机日租 168 元，租两天续一天，共收租金 504 元。押金 2,500 元，赔偿 60.50 元，按时归还退 2,439.50 元。所有截图使用验收模拟数据。

#### 租赁工作台

![租赁工作台](docs/images/desk.png)

#### 核对收款与交付

![核对收款与交付](docs/images/issue.png)

#### 验收扣款与退押

![验收扣款与退押](docs/images/settle.png)

## 库存和经营报表

每件实物使用唯一设备码。调价仅影响新单。运营报表按下单日期、品类和状态归集，金额以元显示，导出 CSV 以分存储。

#### 库存与维修

![库存与维修](docs/images/inventory.png)

#### 型号与计价

![型号与计价](docs/images/product.png)

#### 运营概览

![运营概览](docs/images/stats.png)

<details>
<summary>门店、员工、权限、菜单与审计截图</summary>

#### 门店设置

![门店设置](docs/images/site.png)

#### 员工登录

![员工登录](docs/images/login.png)

#### 员工账号

![员工账号](docs/images/accounts.png)

按姓名、账号或状态查找员工。查看详情、修改资料后，列表保留原筛选和页码。

![员工详情](docs/images/staff-detail.png)

![编辑员工](docs/images/staff-edit.png)

<img src="docs/images/staff-phone.png" width="224" alt="手机员工列表"> <img src="docs/images/staff-view.png" width="224" alt="手机详情"> <img src="docs/images/staff-form.png" width="224" alt="手机编辑">

#### 角色权限

![角色权限](docs/images/roles.png)

#### 建立角色

![建立角色](docs/images/permission.png)

#### 部门管理

![部门管理](docs/images/orgs.png)

#### 菜单管理

![菜单管理](docs/images/menus.png)

#### 审计日志

![审计日志](docs/images/audit.png)

</details>

## 安装与启动

需要 Node.js 24.19、Docker Compose v2、BuildKit，以及访问镜像仓库、Maven Central 和 npm 的网络。在项目根目录执行一次初始化。

```sh
node scripts/init-env.js
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
curl -fsS http://127.0.0.1:4338/api/health
```

健康检查返回 UP 后访问 [器材目录](http://127.0.0.1:4338/#catalog)、[我的租单](http://127.0.0.1:4338/#orders)、[租赁工作台](http://127.0.0.1:4338/#desk)、[库存](http://127.0.0.1:4338/#inventory) 或 [运营管理](http://127.0.0.1:4338/admin.html)。用 admin 和本机 `.env` 的 ADMIN_PASSWORD 登录工作台，首次登录后修改密码。已有库不会重置口令。

[配置模板](.env.example)列出 WEB_PORT、COOKIE_SECURE、管理员初始密码、数据库密码和 ENGINE_SECRET。首次启动自动初始化 zhuatech_rentdesk，含四个品类、六个示例型号、15 台模拟设备、三个角色和七项菜单，租单为空。

## 架构与目录

| 目录或文件 | 职责 |
| --- | --- |
| [frontend/src](frontend/src) · [public](public) | Vue 3、Vite、Wind 本地样式，顾客、员工和运营管理页面 |
| [backend](backend) | Java 21、Spring Boot 4、Spring Security、BCrypt、JPA 和 JDBC。锁定门店，租单、报表及审计在同一事务提交 |
| [rental.js](rental.js) · [engine.js](engine.js) | Node.js 24 内部规则服务，按台校验时段、审核续租、计算费用及隔离访客。页面每 6 秒更新 |
| [数据库迁移](backend/src/main/resources/db/migration) | Flyway V1–V4 建立组织账号、门店、租单、审计、结算约束和索引 |
| [compose.yaml](compose.yaml) · [scripts](scripts) | Nginx 反向代理、后端、内部规则服务、MySQL。随机配置、备份及新库恢复 |

## 验证与部署

在独立空库运行 [测试](test)，会创建模拟订单和员工。前端格式、ESLint、构建和后端测试由 Docker 构建执行。验收输出在本机 review/enterprise 下。

```sh
npm ci --ignore-scripts
npm run verify
npx playwright install chromium
WEB_PORT=15232 node scripts/init-env.js .env.qa
docker compose -p rentdeskqa --env-file .env.qa up -d --build --wait --wait-timeout 180
CHANNEL=chromium QUEUE_TEST_ENV=.env.qa npm run test:enterprise
CHANNEL=chromium QUEUE_TEST_ENV=.env.qa node test/console.js
docker compose -p rentdeskqa --env-file .env.qa stop
```

- 对外部署前配置同源 HTTPS 并启用 COOKIE_SECURE，隔离数据库和内部服务。升级前执行 `npm run backup`，在新库按[运维手册](docs/operations.md)恢复校验。启动失败查看 `docker compose ps` 和 `docker compose logs --tail=80 backend`。
- 顾客身份依赖同一浏览器的 30 天 Cookie，未提供跨设备会员登录。营业时间仅展示。预约起租后 30 分钟内交付，超时自动失效。已租设备超时按完整计费单位向上取整。损坏或逾期影响下一单时需人工协调。
- 单店学习版只登记线下款项和配送信息，未接支付退款、短信、微信推送、物流、RFID、买断和跨店调拨。门店快照随历史增长，含联系方式和配送地址，需评估容量、保留周期与数据保护。请勿提交配置、备份及客户资料。

## 授权与联系

[问题反馈](https://github.com/zhuatech-han/zhuatech-rentdesk/issues)请附版本、复现步骤和脱敏截图。贡献代码请附回归测试。安全问题请私下联系 [han@zhuatech.cn](mailto:han@zhuatech.cn)。

源码公开、非商业使用。软件按现状提供，使用条件及免责声明见 [LICENSE](LICENSE)，第三方版权与许可见 [Wind 资源说明](vendor/README.md)。界面设计流程参考 [unslop](https://github.com/heydamir/unslop)，Damir Sokolovsky（@heydamir），[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。

本项目由知华科技（上海如静知华信息科技有限公司）提供公开源码学习版本，主要用于个人学习、技术研究与非商业交流。未经书面授权不得商用。企业信息化建设、中小企业数字化转型、中小企业 AI 转型、私有化部署、软件外包、软件项目外包、软件实施、FDE 外包、OPC 技术支持及深度定制开发，请访问知华科技官网 <https://www.zhuatech.cn/>，或添加微信 zhuatech、zhuatech2 咨询。

**商业授权或深度定制开发请联系知华科技**

| 微信 zhuatech | 微信 zhuatech2 |
| --- | --- |
| <img src="public/brand/wechat-zhuatech.png" width="180" alt="微信 zhuatech"> | <img src="public/brand/wechat-zhuatech2.png" width="180" alt="微信 zhuatech2"> |
