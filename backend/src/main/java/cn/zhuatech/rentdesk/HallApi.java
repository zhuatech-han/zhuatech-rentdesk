// 知华科技（上海如静知华信息科技有限公司） · https://www.zhuatech.cn/ · 商业授权微信 zhuatech / zhuatech2
package cn.zhuatech.rentdesk;

import jakarta.servlet.http.*;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** 访客、品类和经营报表使用独立的权限边界。知华科技 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
@RestController
@RequestMapping("/api")
class HallApi {
  final Accounts accounts;
  final HallService hall;
  final JdbcTemplate db;

  HallApi(Accounts accounts, HallService hall, JdbcTemplate db) {
    this.accounts = accounts;
    this.hall = hall;
    this.db = db;
  }

  /** 服务就绪后重建旧版导入的租单索引。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @EventListener(ApplicationReadyEvent.class)
  public void ready() {
    hall.rebuild();
  }

  /** 复用访客标识或签发三十天的浏览器凭据。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  private String owner(String visitor, HttpServletResponse res) {
    if (visitor != null && visitor.matches("[a-f0-9-]{36}")) return visitor;
    String id = UUID.randomUUID().toString();
    res.addHeader(
        "Set-Cookie",
        ResponseCookie.from("rentDeskVisitor", id)
            .path("/")
            .maxAge(Duration.ofDays(30))
            .httpOnly(true)
            .secure(accounts.secureCookie())
            .sameSite("Strict")
            .build()
            .toString());
    return id;
  }

  /** 按会话和访客身份返回当前可见的租赁。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @GetMapping("/state")
  Map<String, Object> state(
      HttpSession session,
      @CookieValue(name = "rentDeskVisitor", required = false) String id,
      HttpServletResponse res) {
    return hall.state(accounts.actor(session), owner(id, res), null);
  }

  /** 核对操作类型和品类归属，再提交租赁变更。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @PostMapping("/change")
  Map<String, Object> change(
      @RequestBody Map<String, Object> body,
      HttpSession session,
      @CookieValue(name = "rentDeskVisitor", required = false) String id,
      HttpServletResponse res) {
    var actor = accounts.actor(session);
    String op = Objects.toString(body.get("op"), "");
    boolean permitted =
        switch (op) {
          case "reserve", "cancel", "extend", "requestReturn" -> true;
          case "product", "stock", "repair", "restore" -> actor.can("rules") && actor.can("desk");
          case "counter", "issue", "close", "approve", "reject", "void" -> actor.can("desk");
          default -> false;
        };
    if (!permitted) {
      accounts.audit(actor.login(), "denied", "租赁操作", "拒绝");
      throw new ResponseStatusException(HttpStatus.FORBIDDEN, "无权操作");
    }
    return hall.state(actor, owner(id, res), body);
  }

  /** 检查门店设置权限并保存业务参数。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @PostMapping("/site")
  Map<String, Boolean> site(@RequestBody Map<String, Object> data, HttpSession s) {
    hall.configure(accounts.require(s, "site"), data);
    return Map.of("ok", true);
  }

  /** 校验日期范围，按业务、日期和状态汇总租单。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  List<Map<String, Object>> report(LocalDate from, LocalDate to) {
    Accounts.check(!from.isAfter(to) && to.toEpochDay() - from.toEpochDay() <= 366);
    return db.queryForList(
        "select visit_day as day_key,service_key,phase,count(*) as qty,sum(rent) as rental,sum(deposit) as held,sum(refunded) as returned_sum,sum(damages) as damage_sum,sum(late) as late_sum,sum(extra) as additional from q_rental where visit_day between ? and ? group by visit_day,service_key,phase order by visit_day desc,service_key,phase",
        from,
        to);
  }

  /** 检查统计权限并返回报表明细。 https://www.zhuatech.cn/ 商业授权微信 zhuatech / zhuatech2 */
  @GetMapping("/stats")
  List<Map<String, Object>> stats(
      @RequestParam LocalDate from, @RequestParam LocalDate to, HttpSession s) {
    accounts.require(s, "stats");
    return report(from, to);
  }

  /** 导出按日期和业务汇总的租赁金额（分）。https://www.zhuatech.cn/ 微信 zhuatech / zhuatech2 */
  @GetMapping(value = "/export", produces = "text/csv;charset=UTF-8")
  ResponseEntity<byte[]> export(
      @RequestParam LocalDate from, @RequestParam LocalDate to, HttpSession s) {
    Actor a = accounts.require(s, "export");
    accounts.require(s, "stats");
    StringBuilder csv = new StringBuilder("\uFEFF日期,业务,状态,单数,租金分,实收押金分,退押分,赔偿分,超时费分,另补分\r\n");
    for (var row : report(from, to)) {
      StringJoiner fields = new StringJoiner(",");
      for (String key :
          List.of(
              "day_key",
              "service_key",
              "phase",
              "qty",
              "rental",
              "held",
              "returned_sum",
              "damage_sum",
              "late_sum",
              "additional")) fields.add(Objects.toString(row.get(key), ""));
      csv.append(fields).append("\r\n");
    }
    accounts.audit(a.login(), "export", from + " / " + to, "成功");
    return ResponseEntity.ok()
        .header("Content-Disposition", "attachment; filename=rentdesk.csv")
        .body(csv.toString().getBytes(StandardCharsets.UTF_8));
  }
}
