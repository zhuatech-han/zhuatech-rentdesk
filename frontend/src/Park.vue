<!-- 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2 -->
<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from "vue";
import SceneArt from "./SceneArt.vue";
const s = ref(),
  me = ref(),
  busy = ref(false),
  error = ref(""),
  msg = ref(""),
  query = ref(""),
  category = ref(""),
  filter = ref(""),
  start = ref(""),
  login = ref(""),
  password = ref(""),
  dialog = ref(),
  op = ref(""),
  f = ref({}),
  current = ref(),
  route = ref("catalog");
const phases = {
  pending: "待交付",
  out: "租用中",
  returning: "待验收",
  done: "已结清",
  cancelled: "已取消",
  expired: "已失效",
};
const actions = {
  issue: "收款交付",
  approve: "同意续租",
  reject: "拒绝续租",
  extend: "申请续租",
  close: "归还结算",
  void: "撤销租单",
  cancel: "取消预约",
  requestReturn: "申请归还",
  stock: "设备入库",
  product: "保存型号",
  counter: "门店开单",
  reserve: "确认预约",
  repair: "送修",
  restore: "恢复出租",
};
const duration = { 时: 3600000, 天: 86400000, 周: 604800000 };
const when = (n) =>
  Number.isFinite(n) && Math.abs(n) < 8e15
    ? new Date(n + 28800000).toISOString().slice(0, 16).replace("T", " ")
    : "—";
const yuan = (n) => "¥" + (n / 100).toFixed(2).replace(/\.00$/, "");
const cents = (v) => Math.round(Number(v) * 100);
const staff = computed(() => ["desk", "inventory"].includes(route.value));
const authorized = computed(
  () => s.value?.scope !== "guest" && s.value?.signedIn,
);
const booking = computed(() => ["reserve", "counter"].includes(op.value));
const model = computed(() =>
  s.value?.models.find((m) => m.id === f.value.model),
);
const at = (v) => (v ? Date.parse(v + "+08:00") : s.value.now);
function available(m, v = start.value, n = m.min) {
  const a = at(v),
    end = a + n * duration[m.unit];
  return m.windows.filter((spans) => !spans.some(([x, y]) => x < end && a < y))
    .length;
}
const stock = computed(() =>
  model.value ? available(model.value, f.value.start, f.value.periods) : 0,
);
const match = (...values) =>
  values.join(" ").toLowerCase().includes(query.value.trim().toLowerCase());
const models = computed(() =>
  s.value.models.filter(
    (m) =>
      (route.value === "inventory"
        ? s.value.admin || s.value.scope === m.service
        : m.enabled) &&
      (!category.value || m.service === category.value) &&
      match(
        m.name,
        m.spec,
        m.id,
        ...s.value.assets.filter((a) => a.model === m.id).map((a) => a.asset),
      ),
  ),
);
const list = computed(() =>
  s.value.orders.filter(
    (t) =>
      (staff.value ? t.managed : t.mine) &&
      (!filter.value || t.status === filter.value) &&
      match(t.name, t.code, t.phone, t.title, t.asset),
  ),
);
const diff = computed(
  () => current.value?.deposit - current.value?.late - cents(f.value.damages),
);
const charge = computed(() =>
  op.value === "issue"
    ? current.value.rate * current.value.periods + current.value.pledge
    : current.value.extension * current.value.rate,
);
function assetState(a) {
  const t = s.value.orders.find(
    (t) => t.asset === a.asset && ["out", "returning"].includes(t.status),
  );
  return a.repair
    ? "维修中"
    : t
      ? phases[t.status]
      : s.value.orders.some(
            (t) => t.asset === a.asset && t.status === "pending",
          )
        ? "已预约"
        : "在库";
}
function nav() {
  dialog.value?.close();
  const k = location.hash.slice(1);
  route.value = ["orders", "inventory", "desk"].includes(k) ? k : "catalog";
  query.value = category.value = filter.value = error.value = msg.value = "";
  window.scrollTo(0, 0);
}
let seq = 0,
  timer;
async function api(path, data) {
  const r = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Queue": "1" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const v = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Error(
      v.error ||
        (r.status === 429 ? "操作频繁，请稍后重试" : "请求未完成，请刷新重试"),
    );
  return v;
}
async function sync() {
  const token = ++seq;
  const data = await api("state");
  if (token !== seq) return;
  if (
    booking.value &&
    dialog.value?.open &&
    !data.models.some((m) => m.id === f.value.model && m.enabled)
  ) {
    dialog.value.close();
    msg.value = "器材已下架";
  }
  if (!me.value || data.signedIn !== (me.value.login !== "guest")) {
    const user = await api("me");
    if (token !== seq) return;
    me.value = user;
    if (!data.signedIn && staff.value) {
      dialog.value?.close();
      current.value = null;
      f.value = {};
    }
  }
  s.value = data;
}
async function run(fn) {
  if (busy.value) return;
  busy.value = true;
  error.value = msg.value = "";
  seq++;
  try {
    await fn();
  } catch (e) {
    error.value = e.message;
    await sync().catch(() => {});
  } finally {
    busy.value = false;
  }
}
async function sign(out = false) {
  await run(async () => {
    await api(
      out ? "logout" : "login",
      out ? {} : { login: login.value, password: password.value },
    );
    password.value = "";
    me.value = null;
    await sync();
  });
}
onMounted(() => {
  nav();
  window.addEventListener("hashchange", nav);
  run(sync);
  timer = setInterval(() => {
    if (!busy.value && !document.hidden)
      sync().catch(() => {
        error.value = "连接中断，请刷新";
      });
  }, 6000);
});
onUnmounted(() => {
  clearInterval(timer);
  window.removeEventListener("hashchange", nav);
});
async function show(action, t = {}) {
  error.value = msg.value = "";
  current.value = t;
  op.value = action;
  f.value = {
    version: t.version,
    id: t.id,
    more: 1,
    damages: 0,
    reason: "",
    asset: t.asset,
  };
  if (booking.value) {
    const m =
      action === "reserve"
        ? t
        : s.value.models.find(
            (v) => v.enabled && (s.value.admin || v.service === s.value.scope),
          );
    f.value = {
      request: Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join(""),
      model: m.id,
      version: m.version,
      qty: 1,
      periods: m.min,
      start: action === "reserve" ? start.value : "",
      method: "自提",
      name: "",
      phone: "",
      address: "",
    };
  }
  if (action === "stock") f.value = { model: t.id, asset: "" };
  if (action === "product")
    f.value = {
      model: t.id,
      version: t.version,
      name: t.name,
      spec: t.spec,
      service: t.service || (s.value.admin ? "A" : s.value.scope),
      rate: (t.rate || 0) / 100,
      pledge: (t.pledge || 0) / 100,
      penalty: (t.penalty || 0) / 100,
      unit: t.unit || "天",
      min: t.min || 1,
      enabled: t.enabled ?? true,
    };
  await nextTick();
  dialog.value.showModal();
}
function selectModel() {
  f.value.version = model.value.version;
  f.value.periods = model.value.min;
  f.value.asset = "";
}
async function save() {
  await run(async () => {
    const data = { ...f.value, op: op.value };
    if (booking.value) {
      data.start = data.start ? at(data.start) : 0;
      if (data.asset)
        data.asset = data.qty === 1 ? data.asset.toUpperCase() : "";
      if (data.start && data.start < s.value.now)
        throw Error("请选择未来时间，或清空时间立即起租");
    }
    if (data.op === "product")
      for (const key of ["rate", "penalty", "pledge"])
        data[key] = cents(data[key]);
    if (["issue", "approve"].includes(data.op)) data.total = charge.value;
    if (data.op === "close") {
      data.damages = cents(data.damages);
      data.late = current.value.late;
    }
    s.value = await api("change", data);
    dialog.value.close();
    if (data.op === "reserve") location.hash = "orders";
    else {
      msg.value = actions[data.op] + "已完成";
      filter.value = "";
    }
  });
}
const navigationOpen = ref(false);
</script>
<template>
  <header @keydown.esc="navigationOpen = false" @click="navigationOpen = false">
    <div class="wrap row">
      <button
        class="menu-toggle"
        aria-controls="product-menu"
        aria-label="导航菜单"
        :aria-expanded="navigationOpen"
        @click.stop="navigationOpen = !navigationOpen"
      >
        <i class="next-icon next-icon-menu next-medium" aria-hidden="true"></i>
      </button>
      <a class="brand row" href="#catalog"
        ><img :src="'/brand/logo.jpg'" alt="" />知华科技</a
      ><b>设备租赁</b><span class="push"></span>
      <nav id="product-menu" class="row" :class="{ open: navigationOpen }">
        <a
          v-for="(label, k) in {
            catalog: '器材目录',
            orders: '我的租单',
            desk: '工作台',
          }"
          :key="k"
          :class="{ chosen: route === k }"
          :href="'#' + k"
          >{{ label }}</a
        >
        <a
          v-if="authorized"
          :class="{ chosen: route === 'inventory' }"
          href="#inventory"
          >库存</a
        >
        <a v-if="me?.menus.length" href="/admin.html">运营管理</a>
        <button v-if="s?.signedIn" class="link" @click="sign(true)">
          退出
        </button>
      </nav>
    </div>
    <div v-if="navigationOpen" class="menu-shade"></div>
  </header>
  <main class="wrap">
    <p v-if="error && !dialog?.open" role="alert">
      {{ error }} <button class="link" @click="run(sync)">刷新</button>
    </p>
    <p v-if="msg" role="status">{{ msg }}</p>
    <template v-if="s">
      <form
        v-if="staff && !s.signedIn"
        class="sign stack"
        @submit.prevent="sign()"
      >
        <h1>员工登录</h1>
        <label
          >账号<input
            v-model.trim="login"
            autocomplete="username"
            required /></label
        ><label
          >密码<input
            v-model="password"
            type="password"
            autocomplete="current-password"
            required /></label
        ><button class="primary" :disabled="busy">登录</button>
      </form>
      <p v-else-if="staff && !authorized">
        当前账号无租还权限 <a href="/admin.html">运营管理</a>
      </p>
      <template v-else-if="['catalog', 'inventory'].includes(route)">
        <div class="heading row">
          <h1>{{ staff ? "设备库存" : s.site.name }}</h1>
          <button
            v-if="staff && s.manageRules"
            class="primary"
            @click="show('product')"
          >
            新增型号
          </button>
        </div>
        <template v-if="!staff"
          ><div class="muted row">
            <span>{{ s.site.hours }}</span
            ><span>{{ s.site.address }}</span
            ><span>{{ s.site.phone }}</span>
          </div></template
        >
        <div class="tools row">
          <div class="tabs row">
            <button
              v-for="(v, k) in { '': '全部', ...s.site.services }"
              :key="k"
              :class="{ chosen: k === category }"
              @click="category = k"
            >
              {{ v }}
            </button>
          </div>
          <input
            v-model="query"
            type="search"
            :placeholder="staff ? '型号或设备码' : '搜索器材'"
            aria-label="搜索器材"
          />
          <label v-if="!staff" class="row"
            >起租时间<input
              v-model="start"
              :min="when(s.now + 60000).replace(' ', 'T')"
              :max="when(s.now + 90 * 86400000).replace(' ', 'T')"
              type="datetime-local"
              aria-label="起租时间" /></label
          ><button v-if="start && !staff" class="link" @click="start = ''">
            现在
          </button>
        </div>
        <section :class="staff ? 'stack' : 'cards'">
          <article
            v-for="m in models"
            :key="m.id"
            :class="staff ? 'item' : 'card'"
          >
            <SceneArt :kind="m.id" />
            <div class="copy">
              <h2>{{ m.name }}</h2>
              <p class="muted">{{ m.spec }}</p>
              <div class="row price">
                <strong
                  >{{ m.rate ? yuan(m.rate) : "免租金"
                  }}<small v-if="m.rate"> / {{ m.unit }}</small></strong
                ><span>押金 {{ yuan(m.pledge) }}</span>
              </div>
              <div class="row">
                <span :class="{ good: m.enabled && available(m) }"
                  >{{
                    !m.enabled
                      ? "已下架"
                      : available(m)
                        ? "可租 " + available(m) + " 台"
                        : "暂无可租"
                  }}
                  · {{ m.min }}{{ m.unit }}起</span
                >
                <button
                  v-if="!staff"
                  class="primary"
                  :disabled="!available(m)"
                  @click="show('reserve', m)"
                >
                  预约
                </button>
                <template v-else-if="s.manageRules"
                  ><button @click="show('product', m)">编辑</button
                  ><button @click="show('stock', m)">入库</button></template
                >
              </div>
            </div>
            <div v-if="staff" class="units">
              <div
                v-for="a in s.assets.filter((x) => x.model === m.id)"
                :key="a.asset"
                class="row"
              >
                <b>{{ a.asset }}</b
                ><span>{{ assetState(a) }}</span>
                <button
                  v-if="
                    s.manageRules && ['在库', '维修中'].includes(assetState(a))
                  "
                  class="link"
                  @click="show(a.repair ? 'restore' : 'repair', a)"
                >
                  {{ a.repair ? "恢复出租" : "送修" }}
                </button>
              </div>
            </div>
          </article>
        </section>
        <p v-if="!models.length" class="empty">未找到器材</p></template
      >
      <template v-else>
        <div class="heading row">
          <h1>{{ staff ? "租赁工作台" : "我的租单" }}</h1>
          <button
            v-if="staff"
            class="primary"
            :disabled="
              !s.models.some(
                (m) => m.enabled && (s.admin || m.service === s.scope),
              )
            "
            @click="show('counter')"
          >
            门店开单</button
          ><a v-else href="#catalog">浏览器材</a>
        </div>
        <div class="row tools">
          <div class="row tabs">
            <button
              v-for="(v, k) in { '': '全部', ...phases }"
              :key="k"
              :class="{ chosen: k === filter }"
              @click="filter = k"
            >
              {{ v }}
              {{
                s.orders.filter(
                  (x) => (staff ? x.managed : x.mine) && (!k || x.status === k),
                ).length
              }}
            </button>
          </div>
          <input
            v-model="query"
            type="search"
            placeholder="租单号、设备码或手机"
            aria-label="查找租单"
          />
        </div>
        <div class="stack">
          <article
            v-for="t in list"
            :key="t.id"
            class="ticket"
            :data-order="t.code"
          >
            <div class="row head">
              <b>{{ t.code }}</b
              ><span>{{ t.source }} · {{ t.method }}</span
              ><span
                :class="
                  t.extension || t.status === 'returning' ? 'warn' : 'blue'
                "
                >{{
                  t.extension
                    ? "申请续租 " + t.extension + t.unit
                    : phases[t.status]
                }}</span
              >
            </div>
            <div class="detail">
              <div>
                <h2>{{ t.title }}</h2>
                <p>{{ t.asset }}</p>
                <span>{{ t.name }}　{{ t.phone }}</span>
                <p v-if="t.address">{{ t.address }}</p>
              </div>
              <div>
                <p>起租　{{ when(t.start) }}</p>
                <p>应还　{{ when(t.due) }}</p>
                <span v-if="t.status === 'pending'"
                  >最晚交付　{{ when(t.expiry) }}</span
                ><span v-if="t.status === 'done'">归还　{{ when(t.end) }}</span>
              </div>
              <div>
                <p>
                  租金 {{ yuan(t.rate * t.periods) }}　押金 {{ yuan(t.pledge) }}
                </p>
                <b v-if="t.status === 'pending'"
                  >应收 {{ yuan(t.rate * t.periods + t.pledge) }}</b
                >
                <p v-if="t.late || t.damages" class="warn">
                  超时 {{ yuan(t.late) }}　赔偿 {{ yuan(t.damages) }}
                  {{ t.reason }}
                </p>
                <b v-if="t.status === 'done'" class="good"
                  >已退 {{ yuan(t.refunded) }}　补收 {{ yuan(t.extra) }}</b
                >
                <p v-if="t.issued && t.status !== 'done'">
                  已收 {{ yuan(t.rent + t.deposit) }}
                </p>
              </div>
              <div class="row controls">
                <template v-if="staff">
                  <template v-if="t.status === 'pending'"
                    ><button
                      :disabled="s.now < t.start"
                      class="primary"
                      @click="show('issue', t)"
                    >
                      收款交付</button
                    ><button @click="show('void', t)">撤单</button></template
                  >
                  <template v-if="t.extension"
                    ><button class="primary" @click="show('approve', t)">
                      同意续租</button
                    ><button @click="show('reject', t)">
                      拒绝续租
                    </button></template
                  >
                  <button
                    v-else-if="['out', 'returning'].includes(t.status)"
                    class="primary"
                    @click="show('close', t)"
                  >
                    归还结算
                  </button></template
                >
                <template v-else
                  ><button
                    v-if="t.status === 'pending'"
                    @click="show('cancel', t)"
                  >
                    取消预约</button
                  ><template v-if="t.status === 'out'"
                    ><button
                      v-if="!t.extension && t.due > s.now && t.periods < 90"
                      @click="show('extend', t)"
                    >
                      申请续租</button
                    ><button class="primary" @click="show('requestReturn', t)">
                      申请归还
                    </button></template
                  ></template
                >
              </div>
            </div>
          </article>
        </div>
        <p v-if="!list.length" class="empty">暂无符合条件的租单</p></template
      >
    </template>
  </main>
  <dialog ref="dialog" aria-labelledby="action-title" @close="error = ''">
    <form v-if="s && current" class="stack" @submit.prevent="save">
      <div class="row heading">
        <h2 id="action-title">
          {{
            booking ? (op === "reserve" ? "预约器材" : "门店开单") : actions[op]
          }}
        </h2>
        <button type="button" class="link" @click="dialog.close()">关闭</button>
      </div>
      <template v-if="booking && model">
        <label v-if="op === 'counter'"
          >选择型号<select v-model="f.model" @change="selectModel">
            <option
              v-for="m in s.models.filter(
                (v) => v.enabled && (s.admin || s.scope === v.service),
              )"
              :key="m.id"
              :value="m.id"
            >
              {{ m.name }}
            </option>
          </select></label
        >
        <div class="row brief">
          <SceneArt :kind="model.id" />
          <div>
            <h2>{{ model.name }}</h2>
            <p>
              {{ yuan(model.rate) }} / {{ model.unit }} · 押金
              {{ yuan(model.pledge) }}
            </p>
            <span>超时每{{ model.unit }} {{ yuan(model.penalty) }}</span>
          </div>
        </div>
        <label
          >起租时间（北京时间，留空即现在）<input
            v-model="f.start"
            :min="when(s.now + 60000).replace(' ', 'T')"
            :max="when(s.now + 90 * 86400000).replace(' ', 'T')"
            type="datetime-local"
        /></label>
        <div class="pair">
          <label
            >租期（{{ model.unit }}）<input
              v-model.number="f.periods"
              type="number"
              required
              :min="model.min"
              max="90" /></label
          ><label
            >数量（可租 {{ stock }} 台）<input
              v-model.number="f.qty"
              type="number"
              min="1"
              :max="Math.min(stock, 10)"
              required
          /></label>
        </div>
        <div class="muted">
          应还 {{ when(at(f.start) + f.periods * duration[model.unit]) }} ·
          起租后 30 分钟内取机
        </div>
        <label v-if="op === 'counter' && f.qty === 1"
          >指定设备码<input v-model.trim="f.asset" placeholder="留空自动分配"
        /></label>
        <div class="pair">
          <label
            >姓名<input v-model.trim="f.name" required maxlength="20" /></label
          ><label
            >手机号<input
              v-model.trim="f.phone"
              required
              type="tel"
              pattern="1[3-9][0-9]{9}"
          /></label>
        </div>
        <label
          >取机方式<select v-model="f.method">
            <option>自提</option>
            <option>配送</option>
          </select></label
        ><label v-if="f.method === '配送'"
          >收货地址<input
            v-model.trim="f.address"
            minlength="4"
            maxlength="96"
            required
        /></label>
        <p class="muted">{{ s.site.notice }}</p>
        <div class="summary">
          <p>
            租金 {{ yuan(f.periods * model.rate * f.qty) }}　押金
            {{ yuan(model.pledge * f.qty) }}
          </p>
          <strong
            >交付时支付
            {{ yuan((f.periods * model.rate + model.pledge) * f.qty) }}</strong
          >
        </div>
      </template>
      <template v-else-if="op === 'product'">
        <div class="pair">
          <label
            >品类<select v-model="f.service" :disabled="!!f.model || !s.admin">
              <option v-for="(name, k) in s.site.services" :key="k" :value="k">
                {{ name }}
              </option>
            </select></label
          ><label
            >型号名称<input v-model.trim="f.name" maxlength="32" required
          /></label>
        </div>
        <label
          >规格<input v-model.trim="f.spec" required maxlength="60"
        /></label>
        <div class="pair">
          <label
            >计价单位<select v-model="f.unit">
              <option>时</option>
              <option>天</option>
              <option>周</option>
            </select></label
          ><label
            >最低租期<input
              v-model.number="f.min"
              type="number"
              min="1"
              max="60"
              required
          /></label>
          <label
            v-for="(v, k) in {
              rate: '单价（元）',
              pledge: '押金（元）',
              penalty: '超时单价（元）',
            }"
            :key="k"
            >{{ v
            }}<input
              v-model.number="f[k]"
              type="number"
              min="0"
              max="999999.99"
              step="0.01"
              required
          /></label>
        </div>
        <label><input v-model="f.enabled" type="checkbox" /> 上架</label>
      </template>
      <template v-else-if="op === 'stock'"
        ><b>{{ current.name }}</b
        ><label
          >设备码<input
            v-model.trim="f.asset"
            required
            minlength="2"
            maxlength="24" /></label
      ></template>
      <template v-else>
        <div>
          <h2>{{ current.title }} {{ current.asset }}</h2>
          <p v-if="current.code">
            {{ current.code }}　{{ current.name }}　{{ current.phone }}
          </p>
        </div>
        <template v-if="op === 'close'"
          ><div class="pair">
            <label
              >损坏赔偿（元）<input
                v-model.number="f.damages"
                type="number"
                min="0"
                step="0.01"
                max="999999.99"
                required
            /></label>
            <p v-if="f.damages" class="warn">结算后设备转维修</p>
          </div>
          <label v-if="f.damages"
            >损坏说明<input v-model.trim="f.reason" required maxlength="80"
          /></label>
          <div class="summary">
            <p>
              押金 {{ yuan(current.deposit) }}　超时费 {{ yuan(current.late) }}
            </p>
            <strong
              >{{ diff >= 0 ? "应退" : "另补" }}
              {{ yuan(Math.abs(diff)) }}</strong
            >
          </div></template
        >
        <template v-if="op === 'extend'"
          ><label
            >续租时长（{{ current.unit }}）<input
              v-model.number="f.more"
              type="number"
              min="1"
              :max="90 - current.periods"
              required /></label
          ><strong>续租费用 {{ yuan(current.rate * f.more) }}</strong></template
        >
        <div v-if="['issue', 'approve'].includes(op)" class="summary">
          <p v-if="op === 'issue'">
            租金 {{ yuan(current.periods * current.rate) }}　押金
            {{ yuan(current.pledge) }}
          </p>
          <p v-else>续租 {{ current.extension }}{{ current.unit }}</p>
          <strong>应收 {{ yuan(charge) }}</strong>
        </div>
      </template>
      <p v-if="error" role="alert">{{ error }}</p>
      <button class="primary" :disabled="busy || (booking && !stock)">
        {{
          op === "close"
            ? "已线下结算，确认归还"
            : ["issue", "approve"].includes(op)
              ? "已线下收款，确认办理"
              : actions[op]
        }}
      </button>
    </form>
  </dialog>
</template>
