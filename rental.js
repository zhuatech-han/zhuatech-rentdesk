/* 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 */
import { randomUUID } from 'node:crypto'
const hour = 3600000,
  day = 24 * hour
const duration = { 时: hour, 天: day, 周: 7 * day }
const valid = (v, m = '请核对输入') => {
  if (!v) throw Error(m)
}
function num(n, min = 0, max = 99999999) {
  valid(Number.isSafeInteger(n) && n >= min && n <= max)
  return n
}
function str(v, max = 32, min = 1) {
  valid(
    typeof v === 'string' &&
      v.trim().length >= min &&
      v.trim().length <= max &&
      !/[\x00-\x1f]/.test(v),
  )
  return v.trim()
}
const open = (t) => ['out', 'returning'].includes(t.status)
const active = (t) => open(t) || t.status === 'pending'
function capacity(q, asset, now, exclude) {
  return q.orders
    .filter((t) => t !== exclude && t.asset === asset && active(t))
    .map((t) => [t.start, open(t) && t.due <= now ? Number.MAX_SAFE_INTEGER : t.due])
}
function free(q, asset, start, end, now, except) {
  return !capacity(q, asset, now, except).some(([a, b]) => a < end && start < b)
}
export function initial() {
  const models = [],
    assets = []
  for (const [id, service, name, spec, price, pledge, unit, count] of [
    ['CAM', 'A', '全画幅微单', '24–70 mm 标准变焦套机', 168, 2500, '天', 4],
    ['MIC', 'B', '一拖二无线麦克风', '双通道 · 含充电盒', 38, 400, '天', 3],
    ['LED', 'C', '双色温补光灯', '60 W · 含柔光罩及灯架', 12, 300, '时', 3],
    ['PRO', 'D', '便携投影仪', '1080P · 含遥控器', 280, 1200, '周', 2],
    ['LENS', 'A', '人像定焦镜头', '85 mm · F1.8', 65, 800, '天', 2],
    ['REC', 'B', '手持录音机', '四轨录音 · 含防风罩', 45, 600, '天', 1],
  ]) {
    models.push({
      id,
      service,
      name,
      spec,
      unit,
      rate: price * 100,
      pledge: pledge * 100,
      min: 1,
      penalty: price * 100,
      version: 1,
      enabled: true,
    })
    for (let i = 1; i <= count; i++)
      assets.push({ asset: id + '-00' + i, model: id, repair: false, version: 1 })
  }
  return { models, assets, orders: [], seq: 0 }
}
export function advance(q, now) {
  let changed = false
  for (const t of q.orders)
    if (t.status === 'pending' && now >= t.expiry) {
      t.status = 'expired'
      t.end = now
      t.version++
      changed = true
    }
  return changed
}
export function settlement(t, now, damages) {
  const late = Math.max(0, Math.ceil((now - t.due) / duration[t.unit])) * t.penalty
  const delta = t.deposit - late - damages
  return { damages, late, refunded: Math.max(0, delta), extra: Math.max(0, -delta) }
}
// Every command executes inside the caller's transaction. A rejected document is discarded.
export function change(q, b, owner, site, role, now, operator) {
  const { op } = b
  const staff = role === 'admin' || ['A', 'B', 'C', 'D'].includes(role)
  const scope = (k) => valid(staff && (role === 'admin' || role === k), '无权管理此品类')
  const fresh = (v) => valid(v.version === b.version, '记录已更新，请刷新')
  const model = q.models.find((m) => m.id === b.model)
  if (op === 'product') {
    scope(b.service)
    valid(
      Object.hasOwn(site.services, b.service) &&
        Object.hasOwn(duration, b.unit) &&
        typeof b.enabled === 'boolean',
    )
    const v = {
      service: b.service,
      name: str(b.name),
      spec: str(b.spec, 60),
      unit: b.unit,
      min: num(b.min, 1, 60),
      rate: num(b.rate),
      pledge: num(b.pledge),
      penalty: num(b.penalty),
      enabled: b.enabled,
    }
    if (b.model) {
      valid(model)
      scope(model.service)
      valid(model.service === b.service)
      fresh(model)
      Object.assign(model, v, { version: model.version + 1 })
    } else q.models.push({ ...v, id: randomUUID().slice(0, 8), version: 1 })
    return
  }
  if (op === 'stock') {
    valid(model)
    scope(model.service)
    const asset = str(b.asset, 24).toUpperCase()
    valid(/^[A-Z0-9][A-Z0-9-]{1,23}$/.test(asset), '设备码只能用字母、数字和短横线，长度 2–24')
    valid(!q.assets.some((a) => a.asset === asset), '设备码已存在')
    q.assets.push({ model: model.id, asset, repair: false, version: 1 })
    return
  }
  if (op === 'repair' || op === 'restore') {
    const a = q.assets.find((x) => x.asset === b.asset)
    valid(a)
    scope(q.models.find((m) => m.id === a.model).service)
    fresh(a)
    valid(a.repair === (op === 'restore'))
    valid(!q.orders.some((t) => active(t) && t.asset === a.asset), '请先处理关联租单')
    a.repair = !a.repair
    a.version++
    return
  }
  if (op === 'reserve' || op === 'counter') {
    valid(model && model.enabled, '器材已下架')
    fresh(model)
    const walk = op === 'counter'
    if (walk) scope(model.service)
    valid(walk || owner)
    const start = b.start === 0 ? now : num(b.start, now, now + 90 * day)
    const periods = num(b.periods, model.min, 90),
      due = start + periods * duration[model.unit],
      qty = num(b.qty, 1, 10)
    valid(['自提', '配送'].includes(b.method))
    const address = b.method === '配送' ? str(b.address, 96, 4) : ''
    const name = str(b.name, 20),
      phone = str(b.phone, 11)
    valid(/^1[3-9]\d{9}$/.test(phone), '请填写正确的手机号')
    valid(
      typeof b.request === 'string' &&
        /^[a-f\d-]{16,48}$/.test(b.request) &&
        !q.orders.some((t) => t.request === b.request),
      '请勿重复提交',
    )
    valid(
      walk ||
        q.orders.filter((t) => t.owner === owner && t.status === 'pending').length + qty <= 10,
      '最多保留 10 笔待取订单',
    )
    const units = q.assets.filter(
      (a) =>
        a.model === model.id &&
        !a.repair &&
        (!walk || !b.asset || b.asset === a.asset) &&
        free(q, a.asset, start, due, now),
    )
    valid(units.length >= qty, '该时段可租数量不足')
    for (const a of units.slice(0, qty)) {
      const { service, id, unit, rate, pledge, penalty } = model
      q.orders.unshift({
        id: randomUUID(),
        code: 'R' + String(++q.seq).padStart(6, '0'),
        version: 1,
        owner: walk ? null : owner,
        request: b.request,
        source: walk ? '门店' : '线上',
        status: 'pending',
        asset: a.asset,
        service,
        model: id,
        title: model.name,
        unit,
        rate,
        pledge,
        penalty,
        periods,
        start,
        due,
        at: now,
        expiry: start + 30 * 60000,
        day: new Date(now + 8 * hour).toISOString().slice(0, 10),
        method: b.method,
        address,
        name,
        phone,
        rent: 0,
        deposit: 0,
        late: 0,
        refunded: 0,
        damages: 0,
        extra: 0,
        history: [],
      })
    }
    return
  }
  const t = q.orders.find((x) => x.id === b.id)
  if (['cancel', 'requestReturn', 'extend'].includes(op))
    valid(t && owner && t.owner === owner, '未找到租单')
  else {
    valid(t, '未找到租单')
    scope(t.service)
  }
  fresh(t)
  const unit = q.assets.find((a) => a.asset === t.asset)
  if (['cancel', 'void'].includes(op)) {
    valid(t.status === 'pending')
    t.status = 'cancelled'
    t.end = now
  } else if (op === 'issue') {
    valid(t.status === 'pending' && now >= t.start && now < t.expiry, '请在起租后 30 分钟内交付')
    valid(
      !unit.repair && !q.orders.some((x) => x.asset === t.asset && open(x)),
      '设备未归还或正在维修',
    )
    valid(b.total === t.rate * t.periods + t.pledge, '请重新核实收款')
    t.deposit = t.pledge
    t.rent = t.rate * t.periods
    t.status = 'out'
    t.issued = now
  } else if (op === 'requestReturn') {
    valid(t.status === 'out')
    t.status = 'returning'
    delete t.extension
  } else if (op === 'extend') {
    valid(t.status === 'out' && !t.extension && now < t.due)
    const n = num(b.more, 1, 90 - t.periods)
    valid(free(q, t.asset, t.due, t.due + n * duration[t.unit], now, t), '后续时段已预约')
    t.extension = n
  } else if (op === 'approve' || op === 'reject') {
    valid(t.status === 'out' && t.extension)
    if (op === 'approve') {
      const due = t.due + t.extension * duration[t.unit]
      valid(now < t.due && free(q, t.asset, t.due, due, now, t), '已到期或时段冲突')
      valid(b.total === t.extension * t.rate)
      t.rent += b.total
      t.periods += t.extension
      t.due = due
    }
    delete t.extension
  } else if (op === 'close') {
    valid(open(t))
    const amounts = settlement(t, now, num(b.damages))
    valid(b.late === amounts.late, '超时费已更新，请重新结算')
    t.reason = amounts.damages ? str(b.reason, 80) : ''
    if (amounts.damages) {
      unit.repair = true
      unit.version++
    }
    Object.assign(t, amounts, { end: now, status: 'done' })
    delete t.extension
  } else throw Error('不支持此操作')
  t.history.push({ op, at: now, operator, amount: ['issue', 'approve'].includes(op) ? b.total : 0 })
  t.version++
}
export function snapshot(q, owner, role, site, now) {
  const can = (k) => role === 'admin' || role === k
  const visible = q.models.filter((m) => can(m.service))
  const assets = q.assets.filter((a) => visible.some((m) => m.id === a.model))
  const models = q.models
    .filter((m) => m.enabled || can(m.service))
    .map((m) => ({
      ...m,
      windows: q.assets
        .filter((a) => a.model === m.id && !a.repair)
        .map((a) => capacity(q, a.asset, now)),
    }))
  const orders = q.orders
    .filter((t) => can(t.service) || (owner && owner === t.owner))
    .map((t) => {
      const { owner: token, request, history, ...v } = t
      return {
        ...v,
        mine: !!owner && owner === token,
        managed: can(t.service),
        late: open(t) ? settlement(t, now, 0).late : t.late,
        ...(can(t.service) ? { history } : {}),
      }
    })
  return { site, models, assets, orders, now, scope: role }
}
