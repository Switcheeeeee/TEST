// Risque de pluie: the chance of rain this hour and hour by hour, where the person is, with the temperature. Data: Open-Meteo, no key.
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o }), pill = (label, color, { icon, font = 15, ...o }) => HStack({ spacing: 6, clip: "capsule", ...o }, icon ? Icon(icon, { font: 17, weight: "semibold", color }) : null, t(label, font, "semibold", { color, padding: { trailing: icon ? 4 : 0 } }));
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    main: (label, action, args, o = {}) => Button({ action, args }, pill(label, ground, { height: 40, padding: { horizontal: 16 }, background: ink, ...o })),
    quiet: (label, action, args, o = {}) => Button({ action, args }, pill(label, ink, { height: 32, padding: { horizontal: 12 }, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, ...o })),
    round: (icon, label, action, args, o = {}) => Button({ action, args }, Icon(icon, { label, font: 17, color: gray, width: 32, height: 32, ...o })),
    tile: (name, o = {}) => Icon(name, { font: 20, color: accent, width: 36, height: 36, background: well, cornerRadius: 12, ...o }),
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    pair: (title, line, font = 15, o = {}) => VStack({ align: "leading", spacing: font > 13 ? 6 : 4, maxWidth: "infinity", frameAlign: "leading" }, t(title, font, "semibold", o), line ? t(line, font, "regular", { color: gray, ...o }) : null),
    chip: (value, font = 15, o = {}) => t(value, font, "bold", { color: ground, background: accent, cornerRadius: 10, height: 36, padding: { horizontal: 8 }, ...o }),
    box: (o, ...kids) => VStack({ align: "leading", spacing: 6, padding: 12, background: well, cornerRadius: 16, ...o }, kids),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const numOf = (locale, options) => { const key = "#" + locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.NumberFormat(locale, options)); return FORMATS.get(key); };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

const HOUR = 3600000, LIKELY = 50, MAYBE = 30;
const P = (light, dark) => ({ light, dark });
// Dry: a pale sky with deep blue bars. Rain likely this hour: the ground turns rain blue and the ink white.
const DRY = { ground: P("#EAF3FB", "#0F1C2B"), well: P("#D6E6F5", "#1A2B3F"), ink: P("#0E2A47", "#EAF3FB"), gray: P("#0E2A47B3", "#EAF3FBB3"), muted: P("#0E2A479E", "#EAF3FB8C"), accent: P("#1F5FA8", "#7FB2E5"), soft: P("#1F5FA873", "#7FB2E573"), track: P("#0E2A4730", "#EAF3FB2E") };
const WET = { ground: P("#1F4F8F", "#132C4F"), well: "#FFFFFF1F", ink: "#FFFFFF", gray: "#FFFFFFB8", muted: "#FFFFFFA6", accent: "#BFE0FF", soft: "#BFE0FF73", track: "#FFFFFF33" };
const PARTS = ["nuit", "matin", "après-midi", "soir"];
const TODAY = ["Cette nuit", "Ce matin", "Cet après-midi", "Ce soir"], TOMORROW = ["Cette nuit", "Demain matin", "Demain après-midi", "Demain soir"];

widget = {
  layout: 2,
  initialState: { w: null, place: "", err: "" },
  refreshMinutes: 30,
  async load(ctx) {
    let here;
    try { here = await location.current({ maxAge: 600, place: true }); } catch (e) { if (!ctx.state.w) throw e; ctx.state.w = null; ctx.state.place = ""; ctx.state.err = "location"; return; }
    const inch = ctx.units.system === "us", fahr = ctx.units.temperature === "fahrenheit";
    const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + here.latitude.toFixed(2) + "&longitude=" + here.longitude.toFixed(2)
      + "&current=temperature_2m&hourly=precipitation_probability,precipitation,temperature_2m&daily=precipitation_probability_max,precipitation_sum,temperature_2m_max,temperature_2m_min"
      + "&forecast_days=6&timezone=auto&timeformat=unixtime" + (inch ? "&precipitation_unit=inch" : "") + (fahr ? "&temperature_unit=fahrenheit" : ""));
    if (!r.ok) throw new Error("HTTP " + r.status + " for forecast: " + (await r.text()).slice(0, 200));
    const d = await r.json(), zone = d.timezone || ctx.timeZone, hp = d.hourly?.precipitation_probability ?? [], hm = d.hourly?.precipitation ?? [], ht = d.hourly?.temperature_2m ?? [], dy = d.daily ?? {};
    // An hourly rain value covers the hour BEFORE its time: 15:00 holds 14:00 to 15:00. So each slot starts 1 hour earlier. A temperature is of its moment: the slot takes the one at its start.
    const hours = (d.hourly?.time ?? []).map((s, i) => ({ at: s * 1000 - HOUR, p: Math.round(hp[i] ?? 0), mm: hm[i] ?? 0, temp: ht[i - 1] ?? ht[i] ?? null })).filter(h => h.at + HOUR > ctx.now).slice(0, 54);
    if (!hours.length) throw new Error("No hours in the forecast");
    const days = (dy.time ?? []).map((s, i) => ({ day: dayOf(s * 1000, zone), p: dy.precipitation_probability_max?.[i] ?? null, mm: dy.precipitation_sum?.[i] ?? null, hi: dy.temperature_2m_max?.[i] ?? null, lo: dy.temperature_2m_min?.[i] ?? null }));
    ctx.state.w = { zone, hours, days, unit: inch ? "in" : "mm", deg: fahr ? "F" : "C", temp: d.current?.temperature_2m ?? null, at: ctx.now, fix: here.timestamp ?? ctx.now };
    ctx.state.place = here.place?.city ?? here.place?.name ?? ""; ctx.state.err = "";
  },
  actions: { async refresh(ctx) { await widget.load(ctx); } },
  leftOut: { small: ["refresh"] },
  // The bars and the temperature move on at each hour between 2 loads.
  timeline(ctx) { const w = ctx.state.w; return w ? w.hours.filter(h => h.at > ctx.now).slice(0, 6).map(h => ({ at: h.at, state: {} })) : []; },
  // Rain likely this hour or the next one.
  relevantNow(ctx) { const w = ctx.state.w; return !!w && w.hours.some(h => h.at + HOUR > ctx.now && h.at < ctx.now + HOUR && h.p >= LIKELY); },
  render(ctx) {
    const f = ctx.family, w = ctx.state.w, W = ctx.width - 40, C = ctx.height - 40, xl = f === "extraLarge";
    const ahead = w ? w.hours.filter(h => h.at + HOUR > ctx.now) : [], now = ahead[0];
    const pal = now && now.at <= ctx.now && now.p >= LIKELY ? WET : DRY;
    const { t, second, round, root } = system(pal), LEFT = { maxWidth: "infinity", frameAlign: "leading" }, digits = { monospacedDigit: true };
    const zone = w?.zone || ctx.timeZone;
    const hourOf = ms => formatOf(ctx.locale, { hour: "numeric", hour12: ctx.units.hours === 12, timeZone: zone }).format(new Date(ms));
    const pct = p => numOf(ctx.locale, { style: "percent" }).format(p / 100);
    const amt = v => numOf(ctx.locale, { maximumFractionDigits: w?.unit === "in" ? 2 : 1 }).format(v) + " " + (w?.unit || "mm");
    const deg = v => Math.round(v) + " °" + (w?.deg || "C");
    const again = round("arrow-clockwise", "Actualiser", "refresh", {}, { frameAlign: "topTrailing" });
    // The motif: 1 bar per hour, as tall as the chance. Likely rain is solid, a lower chance pale, 0 a dot on the base line.
    const bars = (list, width, h, gap, every) => {
      const bw = (width - gap * (list.length - 1)) / list.length;
      const strip = ZStack({ label: "Risque de pluie heure par heure", align: "bottomLeading", width, height: h }, HStack({ spacing: gap, align: "bottom" }, list.map(x => Capsule({ fill: x.p >= LIKELY ? pal.accent : x.p > 0 ? pal.soft : pal.track, width: bw, height: Math.max(Math.min(bw, 6), Math.min(1, x.p / 100) * h) }))));
      if (!every) return strip;
      const marks = [];
      for (let i = 0; i < list.length; i += every) marks.push(t(hourOf(list[i].at), 13, "regular", { color: pal.muted, width: Math.min(every, list.length - i) * (bw + gap) - gap, frameAlign: "leading", ...digits }));
      return VStack({ spacing: 4, align: "leading" }, strip, HStack({ spacing: gap }, marks));
    };
    if (!now) {
      const msg = ctx.state.err === "location" ? "Position indisponible" : ctx.loadError ? "Prévisions indisponibles" : "Localisation en cours", small = f === "small";
      const flat = Array.from({ length: small ? 8 : 12 }, () => ({ p: 0 }));
      return ZStack({ ...root, align: "topTrailing" }, VStack({ align: "leading", spacing: 4, ...FULL },
        t("Pluie", 15, "regular", { color: pal.gray }), t(msg, small ? 15 : 20, small ? "semibold" : "bold", { lineLimit: 2, ...LEFT, padding: { trailing: small ? 0 : 36 } }),
        Spacer({ minLength: 0 }), bars(flat, W, small ? 28 : 40, small ? 6 : 8, 0)), small ? null : again);
    }
    const n = f === "small" ? 8 : 12, list = ahead.slice(0, n), sum = list.reduce((s, h) => s + (h.mm || 0), 0);
    const since = Math.min(w.at, w.fix), old = ctx.now - since > 2 * 30 * 60000;
    // The temperature now: the one of the load while its hour lasts, then the one of each new hour.
    const warm = w.temp != null && w.at >= now.at ? w.temp : now.temp ?? null;
    const temp = (size = 15) => t(warm == null ? "–" : deg(warm), size, "semibold", { fixedSize: true, hidden: warm == null, ...digits });
    // The place shows from medium on, while it fits on 1 line.
    const place = ctx.state.place, label = f === "small" || !place ? "Pluie" : place.length <= 22 ? "Pluie · " + place : place.length <= 30 ? place : "Pluie";
    const tag = () => old ? HStack({ spacing: 4, ...LEFT }, Icon("clock", { font: 13, color: pal.gray, label: "Prévision ancienne" }),
        f === "small" ? t("Pluie", 15, "regular", { color: pal.gray }) : Text({ date: since, style: "relative", font: 15, color: pal.gray, lineLimit: 1 }))
      : t(label, 15, "regular", { color: pal.gray, minScale: 0.87, ...LEFT });
    const value = (size = 34) => t(pct(now.p), size, "bold", { contentTransition: "numericText", accentable: true });
    // The hero stands right under its label. The temperature: at the end of the label line in small, at the end of the hero's line from medium on.
    const head = (line, below) => VStack({ align: "leading", spacing: 2, ...LEFT }, line, below);
    // When rain is likely, in words. short: for small and medium.
    const say = short => {
      const at = h => hourOf(h.at);
      if (now.p >= LIKELY) { const end = ahead.find(h => h.p < MAYBE); return end ? (short ? "Jusqu'à " : "Pluie jusqu'à ") + at(end) : "Pluie durable"; }
      const a = list.find(h => h.p >= LIKELY);
      if (a) return (short ? "Pluie à " : "Pluie probable à ") + at(a);
      if (now.p >= MAYBE) return short ? "Risque modéré" : "Averses possibles";
      const b = list.find(h => h.p >= MAYBE);
      return b ? (short ? "Risque à " : "Averses possibles à ") + at(b) : short ? "Pas de pluie" : "Pas de pluie prévue";
    };
    if (f === "small") return VStack({ ...root, align: "leading", spacing: 0 }, head(HStack({ spacing: 8, ...LEFT }, tag(), temp()), value()), Spacer({ height: 6 }), t(say(true), 15, "semibold", LEFT), Spacer({ minLength: 0 }), bars(list, W, 28, 6, 0));
    if (f === "medium") return ZStack({ ...root, align: "topTrailing" }, VStack({ align: "leading", spacing: 0, ...FULL },
        head(HStack({ ...LEFT, padding: { trailing: 36 } }, tag()), HStack({ align: "baseline", spacing: 12, ...LEFT }, value(28), t(say(true), 15, "semibold", LEFT), temp())),
        Spacer({ minLength: 0 }), bars(list, W, C - 54 - 8 - 20, 6, 3)), again);
    // Large and extra large: the parts of the day to come, each with its highest chance and its amount.
    const today = dayOf(ctx.now, zone), per = [], hourIn = ms => +formatOf("en-US", { hour: "numeric", hourCycle: "h23", timeZone: zone }).format(new Date(ms)) % 24;
    for (const h of ahead) {
      const day = dayOf(h.at, zone), k = Math.floor(hourIn(h.at) / 6), last = per[per.length - 1];
      if (last && last.day === day && last.k === k) { last.p = Math.max(last.p, h.p); last.mm += h.mm || 0; } else per.push({ day, k, p: h.p, mm: h.mm || 0 });
    }
    const nameOf = x => x.day === today ? TODAY[x.k] : x.day === today + 1 ? (x.k === 0 && per[0].day === today && per[0].k === 0 ? "Nuit suivante" : TOMORROW[x.k]) : cap(sayDay(x.day, ctx.locale, { weekday: "long" })) + " " + PARTS[x.k];
    const rows = xl ? 6 : 4, gap = xl ? 16 : 12, rowH = xl ? 36 : 34, daysH = xl ? 62 : 0, barH = C - 85 - 20 - rows * rowH - gap * (xl ? 3 : 2) - daysH;
    const row = x => HStack({ spacing: 8, height: rowH, maxWidth: "infinity" },
      t(nameOf(x), 15, "semibold", LEFT), second(amt(x.mm), 15, { width: 76, frameAlign: "trailing", ...digits }),
      t(pct(x.p), 15, x.p >= LIKELY ? "bold" : "regular", { color: x.p >= LIKELY ? pal.accent : pal.ink, width: 56, frameAlign: "trailing", ...digits }));
    const later = (w.days || []).filter(d => d.day > today && d.p != null).slice(0, 5);
    const week = HStack({ spacing: 8, height: daysH, ...LEFT }, later.map(d => VStack({ align: "leading", spacing: 6, maxWidth: "infinity", frameAlign: "leading" },
      second(cap(sayDay(d.day, ctx.locale, { weekday: "short" })), 13), t(pct(d.p), 15, d.p >= LIKELY ? "bold" : "semibold", { color: d.p >= LIKELY ? pal.accent : pal.ink, ...digits }), t(amt(d.mm ?? 0), 13, "regular", { color: pal.muted, ...digits }))));
    return VStack({ ...root, align: "leading", spacing: gap },
      ZStack({ align: "topTrailing", maxWidth: "infinity" }, VStack({ align: "leading", spacing: 6, ...LEFT },
        head(HStack({ ...LEFT, padding: { trailing: 40 } }, tag()), HStack({ align: "baseline", spacing: 12, ...LEFT }, value(), Spacer({ minLength: 0 }), temp(20))), t(say(false), 15, "semibold", LEFT)), again),
      bars(list, W, barH, 6, 3), xl ? week : null,
      List({ id: "periods", spacing: 0 }, per.slice(0, rows).map(row)));
  },
};
