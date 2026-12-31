/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { parseEnv } from 'node:util'
const dir = 'review/enterprise'
mkdirSync(dir, { recursive: true })
if (!process.env.QUEUE_TEST_ENV) throw Error('请指定专用测试卷对应的 QUEUE_TEST_ENV')
const conf = parseEnv(readFileSync(process.env.QUEUE_TEST_ENV, 'utf8'))
const base = 'http://127.0.0.1:' + Number(conf.WEB_PORT)
const b = await chromium.launch({ channel: process.env.CHANNEL || 'msedge' })
const errors = []
let checks = 0
try {
  const page = async (hash, width = 1366) => {
    const p = await b.newPage({
      viewport: { width, height: 850 },
      locale: 'zh-CN',
      timezoneId: 'Asia/Shanghai',
      reducedMotion: 'reduce',
    })
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(8500)
    await p.goto(base + '/' + hash)
    return p
  }
  const shot = async (p, name) => {
    await p.evaluate(() => document.fonts.ready)
    await p.mouse.move(1, 1)
    await p.screenshot({
      path: dir + '/' + name + '.png',
      fullPage: !(await p.locator('dialog[open]').count()),
    })
  }
  const api = async (p, path, data, status = 200) => {
    const r = data
      ? await p.request.post(base + '/api/' + path, { data, headers: { 'X-Queue': '1' } })
      : await p.request.get(base + '/api/' + path)
    assert.equal(r.status(), status, path + ' ' + (data?.op || '') + ' ' + r.status())
    checks++
    if (path.startsWith('export')) return r.text()
    return r.json()
  }
  const admin = await page('#desk'),
    guest = await page('#catalog', 390),
    other = await page('#catalog', 375),
    staff = await page('#desk', 1024)
  const state = (p) => api(p, 'state')
  const c = (p, op, extra = {}, status = 200) => api(p, 'change', { op, ...extra }, status)
  const btn = (p, name) => p.getByRole('button', { name, exact: true })
  const fit = async (p, name) => {
    for (const width of [320, 390, 768, 1366]) {
      await p.setViewportSize({ width, height: 850 })
      assert(
        await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        name + ' ' + width,
      )
    }
  }
  await admin.waitForSelector('.sign')
  await shot(admin, 'login')
  await admin.getByLabel('账号').fill('admin')
  await admin.getByLabel('密码').fill(conf.ADMIN_PASSWORD)
  await btn(admin, '登录').click()
  await admin.waitForSelector('.tools')
  const start = await state(admin)
  assert(start.admin)
  assert.equal(start.orders.length, 0, '请使用专用新库')
  assert.equal((await api(admin, 'health')).status, 'UP')
  await api(other, 'directory', null, 403)
  await api(other, 'audit', null, 403)
  await c(other, 'issue', {}, 403)
  const bad = await other.request.post(base + '/api/change', { data: { op: 'reserve' } })
  assert.equal(bad.status(), 403)
  const id = randomBytes(3).toString('hex'),
    pwd = randomBytes(16).toString('hex'),
    user = 'entry' + id
  const edit = (data) => api(admin, 'directory', data)
  await edit({ kind: 'orgs', title: '影像租赁部' })
  await edit({ kind: 'roles', title: '摄影器材专员', grants: ['desk'] })
  let dirData = await api(admin, 'directory')
  const role = dirData.roles.find((x) => x.title === '摄影器材专员').id,
    org = dirData.orgs.find((x) => x.title === '影像租赁部').id
  const employee = {
    kind: 'accounts',
    key: user,
    title: '小林',
    enabled: true,
    desk: 'A',
    role,
    org,
  }
  await edit({ ...employee, password: pwd })
  await api(staff, 'login', { login: user, password: pwd })
  await api(staff, 'directory', null, 403)

  await c(staff, 'stock', { model: 'CAM', asset: 'X1' }, 403)
  await c(guest, 'close', {}, 403)
  const reload = async (p) => {
    await p.reload()
    await p.waitForSelector('.tools')
  }
  const modal = (p) => p.locator('dialog[open]')
  const confirm = async (p, name) => {
    await modal(p).getByRole('button', { name, exact: true }).click()
    await modal(p).waitFor({ state: 'hidden' })
  }
  await guest.waitForSelector('.card')
  await shot(guest, 'mobile')
  await fit(guest, 'catalog')
  await shot(guest, 'catalog')
  await guest.setViewportSize({ width: 390, height: 850 })
  await btn(guest, '预约').first().click()
  await guest.getByLabel('姓名').fill('林晓')
  await guest.getByLabel('手机号').fill('13800000000')
  await guest.getByLabel('租期（天）').fill('2')
  await shot(guest, 'reserve')
  await confirm(guest, '确认预约')
  await guest.waitForSelector('.ticket')
  await shot(guest, 'orders')
  const t = (await state(guest)).orders[0]
  assert.equal(t.periods, 2)
  assert(!(await state(other)).orders.length)
  assert(!JSON.stringify(await state(other)).includes(t.phone))
  await c(other, 'cancel', { id: t.id, version: 1 }, 409)
  assert.equal((await state(staff)).orders[0].id, t.id)
  await reload(admin)
  await btn(admin, '收款交付').click()
  await shot(admin, 'issue')
  await confirm(admin, '已线下收款，确认办理')
  await c(staff, 'issue', { id: t.id, version: 1, total: 283600 }, 409)
  await reload(guest)
  await btn(guest, '申请续租').click()
  await confirm(guest, '申请续租')
  await reload(admin)
  await btn(admin, '同意续租').click()
  await confirm(admin, '已线下收款，确认办理')
  await reload(guest)
  assert.equal((await state(guest)).orders[0].rent, 50400)
  await btn(guest, '申请归还').click()
  await confirm(guest, '申请归还')
  await reload(admin)
  await btn(admin, '归还结算').click()
  await admin.getByLabel('损坏赔偿（元）').fill('60.50')
  await admin.getByLabel('损坏说明').fill('遮光罩破损')
  await shot(admin, 'settle')
  await confirm(admin, '已线下结算，确认归还')
  const result = (await state(guest)).orders[0]
  assert.equal(result.refunded, 243950)
  assert.equal(result.status, 'done')
  await reload(guest)
  await shot(guest, 'receipt')
  await fit(guest, 'receipt')
  await admin.getByRole('link', { name: '库存' }).click()
  await admin.waitForSelector('.units')
  await shot(admin, 'inventory')
  await btn(admin, '恢复出租').first().click()
  await confirm(admin, '恢复出租')
  await btn(admin, '入库').first().click()
  await modal(admin).getByLabel('设备码').fill('CAM-101')
  await confirm(admin, '设备入库')
  await c(admin, 'stock', { model: 'CAM', asset: 'cam-101' }, 409)
  await btn(admin, '编辑').first().click()
  await shot(admin, 'product')
  await confirm(admin, '保存型号')
  await fit(admin, 'inventory')
  await admin.getByRole('link', { name: '工作台' }).click()
  await btn(admin, '门店开单').click()
  await modal(admin).getByLabel('姓名').fill('周宁')
  await modal(admin).getByLabel('手机号').fill('13900000000')
  await modal(admin).getByLabel('指定设备码').fill('CAM-101')
  await confirm(admin, '门店开单')
  assert.equal((await state(admin)).orders[0].asset, 'CAM-101')
  const data = (model, extra = {}) => ({
    model,
    qty: 1,
    periods: 1,
    version: 1,
    request: randomBytes(12).toString('hex'),
    name: '陈舟',
    phone: '13700000000',
    method: '自提',
    start: 0,
    ...extra,
  })
  const race = await Promise.all(
    [guest, other].map((p) =>
      p.request.post(base + '/api/change', {
        data: { op: 'reserve', ...data('REC') },
        headers: { 'X-Queue': '1' },
      }),
    ),
  )
  assert.deepEqual(race.map((x) => x.status()).sort(), [200, 409])
  const m = (
    await c(other, 'reserve', data('MIC', { method: '配送', address: '江湾路 1 号', qty: 2 }))
  ).orders[0]
  await c(staff, 'issue', { id: m.id, version: 1, total: 43800 }, 409)
  assert(!(await state(staff)).orders.some((v) => v.service === 'B'))
  await c(admin, 'issue', { id: m.id, version: 1, total: 43800 })
  await c(guest, 'reserve', data('PRO', { name: '李明', start: Date.now() + 86400000 }))
  await reload(admin)
  await shot(admin, 'desk')
  await fit(admin, 'desk')
  const dates = '?from=' + t.day + '&to=' + t.day
  const rows = await api(admin, 'stats' + dates)
  assert(
    rows.some(
      (r) => r.phase === 'done' && Number(r.returned_sum) === 243950 && Number(r.rental) === 50400,
    ),
  )
  const csv = await api(admin, 'export' + dates)
  assert(csv.includes('243950'))
  assert(!csv.includes(t.phone))
  await api(staff, 'stats' + dates, null, 403)
  await api(admin, 'site', start.site)
  await api(admin, 'site', start.site, 409)
  await edit({ ...employee, existing: true, enabled: false })
  assert.equal((await api(staff, 'me')).login, 'guest')
  await admin.goto(base + '/admin.html')
  await admin.waitForSelector('.metrics')
  await shot(admin, 'stats')
  await fit(admin, 'stats')
  for (const code of ['accounts', 'roles', 'orgs', 'menus', 'site', 'audit']) {
    await admin.locator('[data-menu=' + code + ']').click()
    await admin.waitForSelector(code === 'site' ? '.settings' : 'table tbody tr td')
    await admin.waitForSelector('[data-menu=' + code + '].active')
    if (['stats', 'roles', 'site', 'accounts', 'audit', 'menus', 'orgs'].includes(code))
      await shot(admin, code)
    if (code === 'roles') {
      await btn(admin, '新增角色').click()
      await admin.waitForSelector('dialog[open]')
      await shot(admin, 'permission')
      await admin.keyboard.press('Escape')
    }
    await fit(admin, code)
  }

  await api(admin, 'logout', {})
  await api(admin, 'directory', null, 403)
  assert.deepEqual(errors, [])
  console.log(
    '通过',
    checks,
    '次接口状态核验，完成租借、续租、归还、押金、库存并发、权限、导出及四档宽度验收',
  )
} finally {
  await b.close()
}
