/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { initial, change, advance, snapshot, settlement } from '../rental.js'
import { loadSite, validateSite } from '../config.js'
const site = loadSite(),
  now = Date.UTC(2026, 10, 10),
  day = 86400000
const book = {
  op: 'reserve',
  model: 'REC',
  qty: 1,
  periods: 1,
  name: '林一',
  phone: '13800000000',
  method: '自提',
  version: 1,
  start: 0,
}
function fixture() {
  const q = initial()
  const act = (data = {}, role = 'guest', at = now, owner = 'u') =>
    change(q, { ...book, request: randomUUID(), ...data }, owner, site, role, at, 'tester')
  act()
  const t = q.orders[0]
  const issue = () => act({ op: 'issue', id: t.id, total: 64500 }, 'B')
  const close = (v = {}, at = now) =>
    act({ op: 'close', id: t.id, version: t.version, late: 0, damages: 0, ...v }, 'B', at)
  return { q, act, t, issue, close }
}
for (const [name, v] of Object.entries({
  手机号: { phone: '111' },
  空姓名: { name: ' ' },
  配送地址: { method: '配送' },
  过去时间: { start: now - 1 },
  超期预约: { start: now + 91 * day },
  租期: { periods: 0 },
  小数数量: { qty: 1.2 },
  库存不足: { qty: 5 },
  旧报价: { version: 2 },
})) {
  test('拒绝' + name, () => {
    const { act, q } = fixture()
    assert.throws(() => act({ model: 'CAM', ...v }))
    assert.equal(q.orders.length, 1)
  })
}
test('相邻时段可订，重叠时段拒绝', () => {
  const { act } = fixture()
  assert.throws(() => act({ start: now + day - 1 }))
  act({ start: now + day })
})
test('禁止重放', () => {
  const { act, t } = fixture()
  assert.throws(() => act({ model: 'CAM', request: t.request }))
})
test('取消释放库存', () => {
  const { act, t } = fixture()
  act({ op: 'cancel', id: t.id })
  act()
})
test('无人领取自动失效', () => {
  const { q, act, t } = fixture()
  assert(!advance(q, now + 1799999))
  assert(advance(q, now + 1800000))
  assert.equal(t.status, 'expired')
  act()
})
test('品类隔离', () => {
  const { q, act, t } = fixture()
  assert.throws(() => act({ op: 'issue', id: t.id, total: 64500 }, 'A'))
  assert.equal(snapshot(q, 'v', 'A', site, now).orders.length, 0)
})
test('顾客隔离', () => {
  const { q, act, t } = fixture()
  assert.throws(() => act({ op: 'cancel', id: t.id }, 'guest', now, 'v'))
  assert(!JSON.stringify(snapshot(q, 'v', 'guest', site, now)).includes(t.phone))
  assert(!JSON.stringify(snapshot(q, 'u', 'guest', site, now)).includes(t.request))
})
test('交付金额不可篡改', () => {
  const { act, t } = fixture()
  assert.throws(() => act({ op: 'issue', id: t.id, total: 0 }, 'admin'))
})
test('租单保留旧费率', () => {
  const { q, t, issue } = fixture()
  q.models.at(-1).rate = 1234
  issue()
  assert.equal(t.rent, 4500)
})
test('续租审核时复查库存', () => {
  const { act, t, issue } = fixture()
  issue()
  act({ op: 'extend', id: t.id, version: 2, more: 1 })
  act({ start: t.due })
  assert.throws(() => act({ op: 'approve', version: 3, id: t.id, total: 4500 }, 'admin'))
  act({ op: 'reject', version: 3, id: t.id }, 'admin')
  assert(!t.extension)
})
test('续租收款', () => {
  const { act, t, issue } = fixture()
  issue()
  act({ op: 'extend', id: t.id, version: 2, more: 2 })
  act({ op: 'approve', version: 3, id: t.id, total: 9000 }, 'admin')
  assert.equal(t.rent, 13500)
  assert.equal(t.due, now + 3 * day)
})
test('超时边界和补收', () => {
  const { t, issue, close } = fixture()
  issue()
  assert.equal(settlement(t, t.due, 0).late, 0)
  assert.throws(() => close({}, t.due + 1))
  close({ damages: 59000, reason: '外壳破损', late: 4500 }, t.due + 1)
  assert.equal(t.extra, 3500)
  assert.equal(t.refunded, 0)
})
test('超期未归还阻止再次交付', () => {
  const { act, t, q, issue } = fixture()
  issue()
  act({ start: t.due })
  assert.throws(() => act({ op: 'issue', id: q.orders[0].id, total: 64500 }, 'B', t.due))
})
test('押金全退，禁止重复结算', () => {
  const { t, issue, close } = fixture()
  issue()
  close()
  assert.equal(t.refunded, 60000)
  assert.throws(() => close())
})
test('损坏转维修，恢复后可借', () => {
  const { t, issue, close, act } = fixture()
  issue()
  assert.throws(() => close({ damages: 1 }))
  close({ damages: 1, reason: '划痕' })
  assert.equal(t.refunded, 59999)
  assert.throws(() => act())
  act({ op: 'restore', asset: t.asset, version: 2 }, 'B')
  act()
})
test('多件分开归还', () => {
  const { act, q } = fixture()
  act({ model: 'CAM', qty: 3 })
  assert.equal(new Set(q.orders.map((t) => t.asset)).size, 4)
  act({ op: 'cancel', id: q.orders[0].id })
  assert.equal(q.orders[1].status, 'pending')
})
test('设备码忽略大小写去重', () => {
  const { act } = fixture()
  assert.throws(() => act({ op: 'stock', asset: 'cam-001' }, 'B'))
})
test('禁止重复品类', () =>
  assert.throws(() =>
    validateSite({ ...site, services: { ...site.services, A: site.services.B } }),
  ))
