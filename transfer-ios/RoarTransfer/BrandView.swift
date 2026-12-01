import SwiftUI
import PhotosUI
import UIKit

// MyBrand, as roartransfer.com's (Alex, 27 Nov; in the app 1 Dec): a Pro's whole look in one page: a live preview of
// what people see when they open one of their links, then the company's name and logo, a colour, how solid the glass
// is, the face of the titles, up to 8 backgrounds, and whether their own RoarTransfer wears it too. Saved through
// roartransfer-pro 'brand' with the same body the website sends; pictures go to roartransfer-brand/<id>/ as there.

let BR_COLS = ["#d40000", "#ff5a1f", "#f5a300", "#2fbf71", "#0fb5a5", "#1e8bff", "#4f5bff", "#9b4dff", "#ff3d8b", "#e8e8e8"]

func rgbOf(_ hex: String) -> (Double, Double, Double)? {
    var s = hex.trimmingCharacters(in: .whitespaces).lowercased()
    if s.hasPrefix("#") { s.removeFirst() }
    guard s.count == 6, let n = Int(s, radix: 16) else { return nil }
    return (Double((n >> 16) & 255), Double((n >> 8) & 255), Double(n & 255))
}
func hexColor(_ hex: String) -> Color? {
    guard let c = rgbOf(hex) else { return nil }
    let (r, g, b) = c
    return Color(red: r / 255, green: g / 255, blue: b / 255)
}
func hexOf(_ c: Color) -> String {
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
    UIColor(c).getRed(&r, green: &g, blue: &b, alpha: &a)
    let k = { (v: CGFloat) -> Int in Int((min(max(v, 0), 1) * 255).rounded()) }
    return String(format: "#%02x%02x%02x", k(r), k(g), k(b))
}

struct MyBrandView: View {
    @EnvironmentObject var session: Session
    @EnvironmentObject var pro: ProStore
    @EnvironmentObject var router: Router
    @State private var loaded = false
    @State private var name = ""
    @State private var logo = ""
    @State private var bgs: [String] = []
    @State private var accent = ""        // "" = the site's own red
    @State private var glass: Double?     // nil = the site's own glass
    @State private var font = ""          // "" = Jost
    @State private var own = false
    @State private var logoPick: PhotosPickerItem?
    @State private var bgPick: PhotosPickerItem?
    @State private var busy = false
    @State private var msg = ""
    @State private var err = ""

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                if !session.signedIn { AuthCard() }
                else if !pro.isPro {
                    Card {
                        VStack(spacing: 14) {
                            LightBoldTitle(light: "Your ", bold: "brand.")
                            Text(t("Brand is part of Pro.")).font(.system(size: 15)).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
                            Button { router.page = "pricing" } label: { Text(t("See Pro")).frame(maxWidth: .infinity) }.buttonStyle(PillStyle())
                        }
                    }
                } else if pro.me == nil && !loaded {
                    Card { ProgressView().tint(Theme.text).padding(30) }
                } else {
                    Card { page }
                }
            }
            .padding(.horizontal, 16).padding(.top, 4).padding(.bottom, SiteFooter.room)
        }
        .refreshable { await pro.load(); loaded = false; fill(); Glass.tap(.soft) }
        .scrollDismissesKeyboard(.interactively)
        .onAppear { fill() }
        .onChange(of: pro.me?.brand) { _ in fill() }
        .onChange(of: logoPick) { it in if let it { upload(it, logo: true) } }
        .onChange(of: bgPick) { it in if let it { upload(it, logo: false) } }
    }

    private func fill() {
        guard !loaded, let me = pro.me else { return }
        loaded = true
        let b = me.brand
        name = b?.name ?? ""; logo = b?.logo ?? ""; bgs = b?.bgs ?? []
        accent = b?.style?.accent ?? ""; glass = b?.style?.glass; font = b?.style?.font ?? ""; own = b?.style?.own ?? false
    }

    private var cur: String { (accent.isEmpty ? "#d40000" : accent).lowercased() }
    private var acc: Color { hexColor(cur) ?? Theme.red }
    private var accHi: Color {
        guard let c = rgbOf(cur) else { return Theme.redHi }
        let (r, g, b) = c
        let up = { (c: Double) -> Double in (c + (255 - c) * 0.22) / 255 }
        return Color(red: up(r), green: up(g), blue: up(b))
    }
    private var onAcc: Color {
        guard let c = rgbOf(cur) else { return .white }
        let (r, g, b) = c
        let f = { (c: Double) -> Double in let v = c / 255; return v <= 0.03928 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
        let l = 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
        return l > 0.55 ? Color(red: 0.08, green: 0.09, blue: 0.11) : .white
    }
    private func tf(_ size: CGFloat, _ bold: Bool) -> Font {
        switch font {
        case "sans": return .system(size: size, weight: bold ? .bold : .regular)
        case "serif": return .system(size: size, weight: bold ? .bold : .regular, design: .serif)
        default: return jost(size, bold ? 700 : 400)
        }
    }

    private var page: some View {
        VStack(spacing: 14) {
            LightBoldTitle(light: "Your ", bold: "brand.")
            Text(t("How your company looks on every page people open from your links, and on your own RoarTransfer if you like."))
                .font(.system(size: 14)).foregroundStyle(Theme.muted).multilineTextAlignment(.center)

            Text(t("What people see").uppercased()).font(.system(size: 12, weight: .semibold)).kerning(1.2).foregroundStyle(Theme.dim)
            preview

            SectionHead(text: t("Company"))
            GlassField(placeholder: t("Company name"), text: $name)
                .onChange(of: name) { _ in msg = "" }
            HStack(spacing: 12) {
                if !logo.isEmpty {
                    tile(logo, w: 120, h: 64, fit: true) { logo = ""; msg = "" }
                } else {
                    PhotosPicker(selection: $logoPick, matching: .images) {
                        Label(t("Add logo"), systemImage: "icloud.and.arrow.up").font(.system(size: 14, weight: .medium)).foregroundStyle(Theme.text)
                            .padding(.horizontal, 16).frame(height: 44)
                            .background(Capsule().fill(Theme.glass)).overlay(Capsule().stroke(Theme.edge))
                    }
                    .buttonStyle(PressRow()).disabled(busy)
                }
                Text(t("Logo") + " · PNG, JPG, WebP").font(.system(size: 12)).foregroundStyle(Theme.dim)
                Spacer(minLength: 0)
            }

            SectionHead(text: t("Colour"))
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 36), spacing: 10)], spacing: 10) {
                ForEach(BR_COLS, id: \.self) { c in
                    Button { Glass.tap(.soft); accent = c == "#d40000" ? "" : c; msg = "" } label: { dot(hexColor(c) ?? .red, on: c == cur) }
                        .buttonStyle(FootPress()).accessibilityLabel(c)
                }
                ColorPicker("", selection: Binding(get: { acc }, set: { accent = hexOf($0); msg = "" }), supportsOpacity: false)
                    .labelsHidden()
                    .frame(width: 34, height: 34)
                    .overlay(Circle().stroke(BR_COLS.contains(cur) ? Color.clear : Color.white, lineWidth: 2).padding(-3).allowsHitTesting(false))
                    .accessibilityLabel(t("Your own colour"))
            }

            SectionHead(text: t("Glass"))
            HStack(spacing: 10) {
                Text(t("Clear")).font(.system(size: 12)).foregroundStyle(Theme.muted)
                Slider(value: Binding(get: { glass ?? 30 }, set: { glass = $0.rounded(); msg = "" }), in: 0...100).tint(accHi)
                Text(t("Solid")).font(.system(size: 12)).foregroundStyle(Theme.muted)
            }
            .padding(.horizontal, 6)

            SectionHead(text: t("Titles"))
            HStack(spacing: 8) {
                ForEach(["", "sans", "serif"], id: \.self) { f in
                    let on = font == f
                    Button { Glass.tap(.soft); font = f; msg = "" } label: {
                        Text(f == "sans" ? "Sans" : f == "serif" ? "Serif" : "Jost").font(f == "sans" ? Font.system(size: 16, weight: .semibold) : f == "serif" ? Font.system(size: 16, weight: .semibold, design: .serif) : jost(16, 600))
                            .foregroundStyle(on ? Theme.text : Theme.muted)
                            .frame(maxWidth: .infinity, minHeight: 42)
                            .background(Capsule().fill(on ? Color.white.opacity(0.16) : Theme.glass))
                            .overlay(Capsule().stroke(on ? Color.white.opacity(0.3) : Theme.edge))
                    }
                    .buttonStyle(FootPress())
                }
            }

            HStack {
                SectionHead(text: t("Backgrounds"))
                Text("\(bgs.count)/8").font(.system(size: 12, design: .monospaced)).foregroundStyle(Theme.dim)
            }
            Text(t("Up to 8 pictures, one shown at a time.")).font(.system(size: 12)).foregroundStyle(Theme.dim).frame(maxWidth: .infinity, alignment: .leading).padding(.leading, 6)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 92), spacing: 10)], spacing: 10) {
                ForEach(Array(bgs.enumerated()), id: \.offset) { i, u in tile(u, w: 92, h: 64, fit: false) { if bgs.indices.contains(i) { bgs.remove(at: i) }; msg = "" } }
                if bgs.count < 8 {
                    PhotosPicker(selection: $bgPick, matching: .images) {
                        VStack(spacing: 4) { Image(systemName: "plus").font(.system(size: 18, weight: .semibold)); Text(t("Add")).font(.system(size: 12)) }
                            .foregroundStyle(Theme.muted).frame(width: 92, height: 64)
                            .background(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(style: StrokeStyle(lineWidth: 1, dash: [4, 3])).foregroundStyle(Color.white.opacity(0.25)))
                    }
                    .buttonStyle(PressRow()).disabled(busy)
                }
            }

            RowBox {
                SwitchRow(title: t("My RoarTransfer in my brand"), sub: t("Your own pages wear your colour, logo and backgrounds too."), on: Binding(get: { own }, set: { own = $0; msg = "" }))
            }

            if busy { ProgressView().tint(Theme.text) }
            if !err.isEmpty { Text(err).font(.system(size: 13)).foregroundStyle(Theme.redHi).multilineTextAlignment(.center) }
            if !msg.isEmpty { Text(msg).font(.system(size: 13)).foregroundStyle(Theme.ok).multilineTextAlignment(.center) }
            HStack(spacing: 10) {
                Button { Glass.tap(.soft); accent = ""; glass = nil; font = ""; msg = "" } label: { Text(t("Reset the look")).frame(maxWidth: .infinity) }.buttonStyle(PillStyle())
                Button { save() } label: { Text(t("Save")).frame(maxWidth: .infinity) }.buttonStyle(PillStyle(main: true)).disabled(busy)
            }
        }
    }

    private func dot(_ c: Color, on: Bool) -> some View {
        Circle().fill(c).frame(width: 30, height: 30)
            .overlay(Circle().stroke(Color.white.opacity(0.25), lineWidth: 1))
            .padding(3)
            .overlay(Circle().stroke(on ? Color.white : Color.clear, lineWidth: 2))
            .contentShape(Circle())
    }

    private func tile(_ u: String, w: CGFloat, h: CGFloat, fit: Bool, remove: @escaping () -> Void) -> some View {
        AsyncImage(url: URL(string: u)) { img in
            img.resizable().aspectRatio(contentMode: fit ? .fit : .fill).padding(fit ? 6 : 0)
        } placeholder: { Color.white.opacity(0.06) }
            .frame(width: w, height: h)
            .background(Color.white.opacity(0.04))
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(Theme.edge))
            .overlay(alignment: .topTrailing) {
                Button { Glass.tap(.soft); withAnimation(Glass.spring) { remove() } } label: { Image(systemName: "xmark") }.buttonStyle(RoundStyle(size: 24)).padding(4)
            }
            .transition(.glassDrop)
    }

    // the website's brPreview: a link's page in this look
    private var preview: some View {
        let nm = !name.isEmpty ? name : (session.email.split(separator: "@").first.map(String.init) ?? "Studio")
        let g = (glass ?? 30) / 100
        return ZStack {
            if let b = bgs.first, let u = URL(string: b) {
                AsyncImage(url: u) { img in img.resizable().scaledToFill() } placeholder: { Theme.bg }
            } else if let img = UIImage(named: "still-\(Stills.pick).jpg") {
                Image(uiImage: img).resizable().scaledToFill()
            } else { Theme.bg }
            Color.black.opacity(0.3)
            VStack(spacing: 8) {
                if !logo.isEmpty, let u = URL(string: logo) {
                    AsyncImage(url: u) { img in img.resizable().scaledToFit() } placeholder: { Color.clear }
                        .frame(maxWidth: 170, maxHeight: 54)
                } else {
                    Text(nm).font(tf(20, true)).foregroundStyle(Theme.text).lineLimit(1)
                }
                SenderLines(name: nm, size: 13)
                Text(verbatim: "Night Ferry").font(tf(23, true)).foregroundStyle(Theme.text).padding(.top, 2)
                HStack(spacing: 10) {
                    Image(systemName: "play.rectangle").font(.system(size: 13, weight: .medium)).foregroundStyle(accHi)
                        .frame(width: 32, height: 32).background(RoundedRectangle(cornerRadius: 9, style: .continuous).fill(acc.opacity(0.22)))
                    VStack(alignment: .leading, spacing: 1) {
                        Text(verbatim: "Final grade v2.mov").font(.system(size: 13, weight: .semibold)).foregroundStyle(Theme.text)
                        Text(t("3 files · 2.4 GB")).font(.system(size: 11)).foregroundStyle(Theme.muted)
                    }
                    Spacer(minLength: 0)
                }
                .padding(8)
                .background(RoundedRectangle(cornerRadius: 12, style: .continuous).fill(Color.black.opacity(0.22)))
                Text(t("Expires in 7 days")).font(.system(size: 11, weight: .medium)).foregroundStyle(Theme.text.opacity(0.85))
                    .padding(.horizontal, 10).frame(height: 22).background(Capsule().fill(Color.white.opacity(0.1)))
                Text(t("Download all")).font(.system(size: 14, weight: .semibold)).foregroundStyle(onAcc)
                    .frame(maxWidth: .infinity, minHeight: 40)
                    .background(Capsule().fill(LinearGradient(colors: [accHi, acc], startPoint: .top, endPoint: .bottom)))
                    .shadow(color: acc.opacity(0.45), radius: 12, y: 5)
            }
            .padding(16)
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(.ultraThinMaterial).opacity(1 - g * 0.5))
            .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Color(red: 0.09, green: 0.09, blue: 0.1).opacity(0.12 + g * 0.78)))
            .overlay(RoundedRectangle(cornerRadius: 20, style: .continuous).stroke(Color.white.opacity(0.16)))
            .padding(.horizontal, 22)
        }
        .frame(maxWidth: .infinity)
        .frame(height: 380)
        .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 22, style: .continuous).stroke(Theme.edge))
        .animation(.easeOut(duration: 0.2), value: cur)
    }

    private func upload(_ it: PhotosPickerItem, logo isLogo: Bool) {
        err = ""; busy = true
        Task {
            defer { busy = false; logoPick = nil; bgPick = nil }
            do {
                guard let data = try await it.loadTransferable(type: Data.self), let img = UIImage(data: data) else { throw APIError(message: "Could not read this picture.") }
                // made smaller on the phone, as the website does (logo 600 px, background 2400 px); a logo keeps its
                // transparency as a PNG
                let maxSide: CGFloat = isLogo ? 600 : 2400
                let s = min(1, maxSide / max(img.size.width, img.size.height))
                let size = CGSize(width: img.size.width * s, height: img.size.height * s)
                let fmt = UIGraphicsImageRendererFormat.default(); fmt.scale = 1
                fmt.opaque = !isLogo
                let small = UIGraphicsImageRenderer(size: size, format: fmt).image { _ in img.draw(in: CGRect(origin: .zero, size: size)) }
                let body: Data?
                let type: String
                if isLogo { body = small.pngData(); type = "image/png" } else { body = small.jpegData(compressionQuality: 0.86); type = "image/jpeg" }
                guard let body else { throw APIError(message: "Could not read this picture.") }
                let u = try await API.uploadBrandPicture(body, type: type)
                withAnimation(Glass.spring) { if isLogo { logo = u } else if bgs.count < 8 { bgs.append(u) } }
                msg = ""
            } catch { err = t(error.localizedDescription) }
        }
    }

    // the website's brSave: only what is set goes in the look
    private func save() {
        err = ""; msg = ""; busy = true
        var style: [String: Any] = [:]
        if !accent.isEmpty { style["accent"] = accent }
        if let glass { style["glass"] = Int(glass) }
        if !font.isEmpty { style["font"] = font }
        if own { style["self"] = true }
        Task {
            do {
                _ = try await API.pro(["action": "brand", "name": name, "logo": logo, "bgs": bgs, "style": style], as: AnyCodable.self)
                msg = t("Saved. Your links show it now.")
                Glass.tap(.medium)
                await pro.load()
            } catch { err = t(error.localizedDescription) }
            busy = false
        }
    }
}
