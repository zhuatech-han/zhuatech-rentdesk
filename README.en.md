[中文](README.md) | [English](README.en.md)

# RentDesk · Equipment rental and deposit management

[ZhiHua Technology (Shanghai Rujing Zhihua Information Technology Co., Ltd.)](https://www.zhuatech.cn/) · v1.1.0 · Spring Boot 4, Vue 3 and MySQL 8.4

For single-store photography studios, AV rental counters and equipment libraries. Customers reserve a time slot. Staff issue and inspect each asset separately. The ledger keeps rent, deposits, refunds, late fees and damage charges separate.

**Source available for non-commercial study.** For licensing and customization contact [han@zhuatech.cn](mailto:han@zhuatech.cn) or [jack@zhuatech.cn](mailto:jack@zhuatech.cn). WhatsApp [+86 17521234993](https://wa.me/8617521234993).

#### Availability by rental period

![Availability by rental period](docs/images/catalog.png)

## Customer bookings

Search by category, keyword and start time. Choose pickup or delivery and check the total before submitting. Each model has an hourly, daily or weekly rate, a minimum term, a deposit and a late fee. Zero rates and deposits are supported. Customers can cancel pending bookings, request extensions and return items individually.

<img src="docs/images/mobile.png" width="210" alt="Mobile catalog"> <img src="docs/images/reserve.png" width="210" alt="Booking quote"> <img src="docs/images/orders.png" width="210" alt="My rentals"> <img src="docs/images/receipt.png" width="210" alt="Return receipt">

## Staff workflow

Online bookings and counter orders use the same stock. Search by order, asset code or phone. Confirm offline payment at handover. Extension approval rechecks availability. Record damage at inspection and send affected units for repair.

In the example, two days plus a one-day extension at CNY 168 per day yield CNY 504 in rent. A CNY 60.50 damage charge reduces the CNY 2,500 deposit refund to CNY 2,439.50. All screenshots use simulated data.

#### Rental desk

![Rental desk](docs/images/desk.png)

#### Payment and handover

![Payment and handover](docs/images/issue.png)

#### Inspection and refund

![Inspection and refund](docs/images/settle.png)

## Inventory and reports

Every asset has a unique code. New rates apply only to future orders. Reports group by booking date, category and current status. Amounts are displayed in yuan and exported as integer fen.

#### Inventory and repair

![Inventory and repair](docs/images/inventory.png)

#### Rates and minimum duration

![Rates and minimum duration](docs/images/product.png)

#### Rental report

![Rental report](docs/images/stats.png)

<details>
<summary>Store settings, users, permissions, menus and audit history</summary>

#### Store settings

![Store settings](docs/images/site.png)

#### Staff sign-in

![Staff sign-in](docs/images/login.png)

#### Staff accounts

![Staff accounts](docs/images/accounts.png)

Search by name or account and filter by status. View or edit an employee without losing your place in the list.

![Employee details](docs/images/staff-detail.png)

![Edit employee](docs/images/staff-edit.png)

<img src="docs/images/staff-phone.png" width="224" alt="Staff list"> <img src="docs/images/staff-view.png" width="224" alt="Details"> <img src="docs/images/staff-form.png" width="224" alt="Edit">

#### Roles

![Roles](docs/images/roles.png)

#### Create a role

![Create a role](docs/images/permission.png)

#### Departments

![Departments](docs/images/orgs.png)

#### Menu settings

![Menu settings](docs/images/menus.png)

#### Audit log

![Audit log](docs/images/audit.png)

</details>

## Installation

Use Node.js 24.19, Docker Compose v2 and BuildKit. Allow access to npm, Maven Central and container registries. Run from the repository root on a fresh installation.

```sh
node scripts/init-env.js
docker compose config --quiet
docker compose up -d --build --wait --wait-timeout 180
curl -fsS http://127.0.0.1:4338/api/health
```

After the health check returns UP, open the [catalog](http://127.0.0.1:4338/#catalog), [orders](http://127.0.0.1:4338/#orders), [staff desk](http://127.0.0.1:4338/#desk), [inventory](http://127.0.0.1:4338/#inventory) or [console](http://127.0.0.1:4338/admin.html). Sign in as admin using ADMIN_PASSWORD in the local `.env` and change it. Existing accounts retain their passwords.

[Configuration](.env.example) covers WEB_PORT, COOKIE_SECURE, initial admin and MySQL passwords and ENGINE_SECRET. First startup provisions zhuatech_rentdesk with four categories, six example models, 15 sample assets, three roles, seven menus and no orders.

## Architecture and directory

| Module | Purpose |
| --- | --- |
| [frontend/src](frontend/src) and [public](public) | Vue 3, Vite and local Wind assets for customers, staff and administrators |
| [backend](backend) | Java 21, Spring Boot 4, Spring Security, BCrypt, JPA and JDBC. A store lock serializes writes to orders, reporting rows and audit records within a transaction |
| [rental.js](rental.js) and [engine.js](engine.js) | Internal Node.js 24 service for availability, extensions, settlement and visitor isolation. The UI polls every six seconds |
| [Database migrations](backend/src/main/resources/db/migration) | Flyway V1–V4 create the directory, store snapshot, rentals, audit records, settlement constraints and indexes |
| [compose.yaml](compose.yaml) and [scripts](scripts) | Nginx, API, rules service and MySQL. Secret generation, backup and restore |

## Verification and deployment

Use an isolated empty database for [tests](test). They create staff accounts and rental data. Docker builds check Vue formatting, lint, compilation and backend tests. Screenshots are saved locally under review/enterprise.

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

- Use same-origin HTTPS with COOKIE_SECURE enabled and isolate internal services. Check `docker compose ps` and `docker compose logs --tail=80 backend` if startup fails. Run `npm run backup` before upgrades. Start MySQL alone in a fresh project and run `node scripts/database.js restore-new FILE.sql` with the matching checksum. Verify before switching over. See the [operations guide in Chinese](docs/operations.md).
- Customer access depends on a 30-day cookie in the same browser. Hours are informational. Uncollected bookings expire 30 minutes after the scheduled start. Late fees round up to whole billing units. Staff must reconcile later bookings affected by delays or damage.
- Single store with offline payment records and delivery details only. No live payments, refunds, SMS, WeChat notifications, logistics, RFID, buyouts, cross-store transfers or cross-device accounts. The snapshot grows with order history and contains contact and delivery details. Assess capacity, retention and privacy. Keep configuration, customer data and backups private.

## Support and terms

Include versions, steps and sanitized screenshots in [issues](https://github.com/zhuatech-han/zhuatech-rentdesk/issues). Include regression tests with contributions. Report security concerns privately to [han@zhuatech.cn](mailto:han@zhuatech.cn).

The source is available for personal study, technical research and non-commercial exchange. Commercial use, enterprise deployment and custom development require prior written authorization. Provided as is without warranty under the [ZhuaTech Non-Commercial Source License](LICENSE). [Third-party terms](vendor/README.md) remain in effect. Design process adapted from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (@heydamir), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
