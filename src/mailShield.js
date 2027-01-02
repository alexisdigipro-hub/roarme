// The shield of an open mail (2 Jan 2027): the computer's own (roarmail repository, src/main/shield.ts, written here by
// esbuild without its types; change it there first, then here). Plain functions: a mail's sender, words, links and files
// in, its warnings out. Nothing leaves the phone for it.
export const PERSONAL = /* @__PURE__ */ new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "msn.com",
  "yahoo.com",
  "yahoo.gr",
  "ymail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "gmx.com",
  "gmx.net",
  "zoho.com",
  "yandex.com",
  "otenet.gr",
  "hol.gr",
  "windowslive.com"
])
export function baseDomain(host) {
  const p = host.split(".").filter(Boolean)
  if (p.length <= 2) return p.join(".")
  const second = ["co", "com", "org", "net", "gov", "ac", "edu", "gr"].includes(p[p.length - 2]) && p[p.length - 1].length === 2
  return p.slice(second ? -3 : -2).join(".")
}
const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ς/g, "σ")
const word = (...w) => new RegExp(`(?:^|[^a-z0-9\\u03b1-\\u03c9])(?:${w.join("|")})(?![a-z0-9\\u03b1-\\u03c9])`)
const brand = (name, words, labels, subject = words, ends) => ({ name, words: word(...words), subject: subject && subject.length ? word(...subject) : null, labels, ends })
const BRANDS = [
  brand("PayPal", ["paypal"], ["paypal"]),
  brand("Apple", ["apple", "icloud", "itunes"], ["apple", "icloud", "me", "mac", "itunes"], ["apple id", "apple account", "icloud", "itunes"]),
  brand(
    "Microsoft",
    ["microsoft", "outlook", "office 365", "office365", "onedrive", "hotmail"],
    ["microsoft", "outlook", "office", "office365", "live", "hotmail", "microsoftonline", "onedrive", "sharepoint", "msn", "windows", "xbox", "skype"],
    ["microsoft", "office 365", "office365", "onedrive", "hotmail"]
  ),
  brand("Google", ["google", "gmail"], ["google", "gmail", "googlemail", "youtube", "withgoogle"]),
  brand("Amazon", ["amazon"], ["amazon"]),
  brand("Netflix", ["netflix"], ["netflix"]),
  brand("DHL", ["dhl"], ["dhl"]),
  brand("FedEx", ["fedex"], ["fedex"]),
  brand("UPS", ["ups"], ["ups"], null),
  brand("Facebook", ["facebook"], ["facebook", "facebookmail", "fb", "meta", "metamail"]),
  brand("Instagram", ["instagram"], ["instagram", "facebookmail", "meta", "metamail"]),
  brand("Meta", ["meta"], ["meta", "metamail", "facebook", "facebookmail", "fb"], null),
  brand("WhatsApp", ["whatsapp"], ["whatsapp", "facebookmail", "meta"]),
  brand("Dropbox", ["dropbox"], ["dropbox", "dropboxmail"]),
  brand("DocuSign", ["docusign"], ["docusign"]),
  brand("WeTransfer", ["wetransfer"], ["wetransfer"]),
  brand("LinkedIn", ["linkedin"], ["linkedin"]),
  brand("Eurobank", ["eurobank"], ["eurobank"]),
  brand("Alpha Bank", ["alpha bank", "alphabank", "alpha τραπεζα"], ["alpha", "alphabank"]),
  brand("Piraeus Bank", ["piraeus", "πειραιωσ", "winbank"], ["piraeusbank", "piraeus", "winbank"], ["piraeus bank", "piraeusbank", "τραπεζα πειραιωσ", "winbank"]),
  brand("NBG", ["εθνικη τραπεζα", "nbg", "national bank of greece"], ["nbg"], ["εθνικη τραπεζα", "national bank of greece"]),
  brand("Cosmote", ["cosmote"], ["cosmote", "ote"]),
  brand("Vodafone", ["vodafone"], ["vodafone"]),
  brand("Nova", ["nova"], ["nova"], null),
  brand("ELTA", ["elta", "ελτα", "ελληνικα ταχυδρομεια"], ["elta", "elta-courier"]),
  brand("ACS", ["acs", "acs courier"], ["acscourier", "acs"], ["acs courier"]),
  brand("gov.gr", ["gov\\.gr", "gov gr"], [], ["gov\\.gr"], ["gov.gr"]),
  brand("AADE", ["aade", "ααδε", "taxisnet"], ["aade", "gsis"], ["aade", "ααδε", "taxisnet"], ["gov.gr"])
]
const CLOSE = /* @__PURE__ */ new Set([
  "paypal",
  "microsoft",
  "google",
  "amazon",
  "netflix",
  "facebook",
  "instagram",
  "whatsapp",
  "dropbox",
  "docusign",
  "wetransfer",
  "linkedin",
  "eurobank",
  "alphabank",
  "piraeusbank",
  "cosmote",
  "vodafone",
  "youtube",
  "office365",
  "onedrive",
  "sharepoint",
  "outlook"
])
const labelOf = (domain) => baseDomain(domain).split(".")[0] || ""
const owns = (b, domain) => b.labels.includes(labelOf(domain)) || !!b.ends?.some((e) => domain === e || domain.endsWith(`.${e}`))
export function distance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]
}
export function lookalikeOf(domain) {
  domain = domain.toLowerCase()
  if (PERSONAL.has(domain) || BRANDS.some((b) => owns(b, domain))) return null
  const l = labelOf(domain)
  const swapped = l.replace(/0/g, "o").replace(/1/g, "l").replace(/rn/g, "m").replace(/vv/g, "w")
  for (const b of BRANDS) {
    for (const x of b.labels) {
      if (x.length < 4 || l === x) continue
      if (swapped === x) return b.name
      if (!CLOSE.has(x)) continue
      if (swapped.split("-").includes(x)) return b.name
      const d = distance(l, x)
      if (d === 1 && x.length >= 6 || d === 2 && x.length >= 8) return b.name
    }
  }
  return null
}
const LOOSE = /* @__PURE__ */ new Set(["Apple", "Nova", "Meta", "UPS", "ACS", "Amazon", "Alpha Bank"])
const SERVICE = /\b(support|security|account|accounts|team|service|services|billing|customer|care|help|notification|notifications|alert|alerts|info|no-?reply|noreply|id|official|εξυπηρετηση|ασφαλεια|λογαριασμοσ|ομαδα)\b/g
const onlyBrand = (said, b) => said.replace(b.words, " ").replace(SERVICE, " ").replace(/[^a-z0-9\u03b1-\u03c9]+/g, "").length === 0
export function claimedBrand(name, subject, domain, withSubject) {
  const said = fold(name), sub = fold(subject)
  domain = domain.toLowerCase()
  return BRANDS.find((b) => !owns(b, domain) && (b.words.test(said) && (!LOOSE.has(b.name) || onlyBrand(said, b)) || withSubject && !!b.subject?.test(sub)))?.name || null
}
const RISKY_FILE = /\.(exe|scr|js|jse|vbs|vbe|bat|cmd|com|pif|ps1|msi|hta|jar|iso|img|vhdx?|html?|shtml|svg|lnk|one|docm|xlsm|pptm|reg|wsf)$/i
const ARCHIVE_FILE = /\.(zip|rar|7z)$/i
const DOUBLE_EXT = /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|txt|rtf|csv)\.[a-z0-9]{2,5}$/i
const PASSWORD_TEXT = /password|passcode|κωδικ|συνθηματικ/i
export function riskyFiles(names, text) {
  const password = PASSWORD_TEXT.test(fold(text))
  return names.filter((raw) => {
    const f = raw.trim().replace(/[. ]+$/, "")
    return /[‪-‮⁦-⁩]/.test(raw) || RISKY_FILE.test(f) || DOUBLE_EXT.test(f) || password && ARCHIVE_FILE.test(f)
  })
}
const URGENT_TEXT = word(
  "verify",
  "verification",
  "suspended",
  "locked",
  "password",
  "urgent",
  "invoice overdue",
  "overdue invoice",
  "payment failed",
  "confirm your account",
  "unusual activity",
  "επαληθευσ\\S*",
  "επαληθευστε",
  "κλειδωθηκε",
  "ανεσταλη",
  "αναστολη",
  "κωδικ\\S*",
  "επειγον\\S*",
  "πληρωμη απετυχε",
  "αποτυχια πληρωμησ",
  "ληξιπροθεσμ\\S*",
  "επιβεβαιωστε",
  "ασυνηθιστη δραστηριοτητα"
)
export const urgent = (subject, text) => URGENT_TEXT.test(`${fold(subject)} ${fold(text.slice(0, 6e3))}`)
const strip = (h) => h.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&#x?[0-9a-f]+;/gi, "").trim()
export function mismatchedLinks(html) {
  let n = 0
  for (const a of html.slice(0, 4e5).matchAll(/<a\b[^>]*?\bhref\s*=\s*["']?([^"'\s>]+)[^>]*>([\s\S]*?)<\/a>/gi)) {
    const shown = strip(a[2]).toLowerCase()
    const m = shown.match(/^(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/:?#]\S*)?$/)
    if (!m) continue
    let host = ""
    try {
      const u = new URL(a[1].replace(/&amp;/gi, "&"))
      if (u.protocol !== "https:" && u.protocol !== "http:") continue
      host = u.hostname.toLowerCase()
    } catch {
      continue
    }
    if (baseDomain(m[1].replace(/^www\./, "")) !== baseDomain(host.replace(/^www\./, ""))) n++
  }
  return n
}
export function shield(x) {
  const res = (k) => (x.authResults.match(new RegExp(`\\b${k}=(\\w+)`, "i")) || [])[1]?.toLowerCase()
  const dmarc = res("dmarc"), spf = res("spf"), dkim = res("dkim")
  const auth = !x.authResults ? "none" : dmarc === "fail" || spf === "fail" && (dkim === "fail" || !dkim) ? "fail" : "pass"
  const fromEmail = x.fromEmail.toLowerCase()
  const warnings = []
  if (auth === "fail") warnings.push("auth")
  const inName = (x.fromName.match(/[\w.+-]+@[\w-]+\.[\w.-]+/) || [])[0]?.toLowerCase()
  if (inName && inName !== fromEmail) warnings.push("nameSpoof")
  const replyTo = x.replyTo?.toLowerCase()
  const dom = (a) => (a || "").split("@")[1]?.split(".").slice(-2).join(".")
  if (replyTo && fromEmail && dom(replyTo) !== dom(fromEmail)) warnings.push("replyTo")
  const domain = fromEmail.split("@")[1] || ""
  let claimed
  if (domain && !x.known) {
    const b = claimedBrand(x.fromName, x.subject, domain, x.firstTime && urgent(x.subject, ""))
    if (b) {
      warnings.push("brand")
      claimed = b
    }
  }
  if (domain) {
    const puny = /(^|\.)xn--/.test(domain)
    const look = puny ? null : lookalikeOf(domain)
    if (puny || look) {
      warnings.push("lookalike")
      claimed = claimed || look || void 0
    }
  }
  const files = riskyFiles(x.files, `${x.subject} ${x.text.slice(0, 2e4)}`)
  if (files.length) warnings.push("attachment")
  const links = x.html ? mismatchedLinks(x.html) : 0
  if (links) warnings.push("links")
  if (x.firstTime && urgent(x.subject, x.text)) warnings.push("urgent")
  const strong = warnings.some((w) => w === "auth" || w === "nameSpoof" || w === "brand" || w === "lookalike" || w === "attachment")
  const usual = auth === "pass" && x.list && warnings.every((w) => w === "replyTo" || w === "links")
  const level = strong || warnings.length >= 2 && !usual ? "danger" : warnings.length ? "notice" : "ok"
  return { auth, warnings, replyTo, level, brand: claimed, files: files.length ? files : void 0, links: links || void 0 }
}

/** what the mail's page asks: the warnings as sentences, only when they add up to danger. known: in the address book */
export function dangers(mail, m, { known, mine, text }) {
  const from = mail?.from || m.from
  if (!from?.address) return []
  const x = shield({
    authResults: mail.auth || '', fromName: from.name || '', fromEmail: from.address, replyTo: mail.replyTo?.[0]?.address || '',
    subject: mail.subject || '', text: mail.text || text || '', html: mail.html || '', files: (mail.files || []).map((f) => f.name || ''), firstTime: false, known, list: !!mail.unsub,
  })
  if (x.level !== 'danger' || (mine && x.auth !== 'fail')) return []
  return x.warnings.map((w) => ({
    auth: 'The mail server could not confirm who really sent it.',
    nameSpoof: 'The sender’s name shows a different address from the real one.',
    brand: `It says it is ${x.brand}, but it does not come from a ${x.brand} address.`,
    lookalike: x.brand ? `The sender’s address is made to look like ${x.brand}.` : 'The sender’s address has letters that only look Latin.',
    replyTo: `Replies go to another address: ${x.replyTo}`,
    attachment: `A file that can run something or hide what it is: ${(x.files || []).join(', ')}`,
    links: 'A link shows one site and opens another.',
  })[w]).filter(Boolean)
}

/** List-Unsubscribe: <https://...>, <mailto:...> gives { url } or { to, subject }, the page first */
export function unsubOf(h) {
  const all = [...String(h || '').matchAll(/<([^>]+)>/g)].map((x) => x[1].trim())
  const url = all.find((x) => /^https:\/\//i.test(x))
  if (url) return { url }
  const mt = all.find((x) => /^mailto:/i.test(x))
  if (!mt) return null
  try { const u = new URL(mt); const to = decodeURIComponent(u.pathname); return /^[^\s@<>,;]+@[^\s@<>,;]+$/.test(to) ? { to, subject: (u.searchParams.get('subject') || 'unsubscribe').replace(/[\r\n]/g, ' ').slice(0, 200) } : null } catch { return null }
}
