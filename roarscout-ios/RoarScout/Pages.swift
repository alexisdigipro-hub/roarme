import SwiftUI

// a page over the finder: its name, a round glass X
struct Sheet<C: View>: View {
    let title: String
    @ViewBuilder let content: C
    @Environment(\.dismiss) private var dismiss
    var body: some View {
        NavigationStack {
            content
                .navigationTitle(title).navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .topBarTrailing) { CloseButton { dismiss() } } }
        }
        .preferredColorScheme(.dark)
    }
}
struct CloseButton: View {
    let act: () -> Void
    var body: some View { Button(action: act) { Image(systemName: "xmark") }.tint(Theme.text).accessibilityLabel(L("Close", "Κλείσιμο")) }
}

struct Row: View {
    let title: String
    var detail = ""
    let on: Bool
    let act: () -> Void
    var body: some View {
        Button { act(); tick() } label: {
            HStack {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).foregroundStyle(Theme.text)
                    if !detail.isEmpty { Text(detail).font(.footnote).foregroundStyle(Theme.muted) }
                }
                Spacer()
                if on { Image(systemName: "checkmark").foregroundStyle(Theme.red).fontWeight(.bold) }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

struct NumberField: View {
    let title: String
    let unit: String
    @Binding var value: Double
    let range: ClosedRange<Double>
    @State private var text = ""
    @FocusState private var typing: Bool
    var body: some View {
        HStack {
            Text(title)
            Spacer()
            TextField("", text: $text).keyboardType(.decimalPad).multilineTextAlignment(.trailing).focused($typing).frame(width: 90)
                .onChange(of: text) { if typing, let v = decimal(text), range.contains(v) { value = v } }
                .onChange(of: typing) { if !typing { text = mm(value) } }
                .onAppear { text = mm(value) }
            Text(unit).foregroundStyle(Theme.muted)
        }
    }
}
func decimal(_ t: String) -> Double? { Double(t.replacingOccurrences(of: ",", with: ".").trimmingCharacters(in: .whitespaces)) }

// MARK: camera

struct CameraPage: View {
    @EnvironmentObject var finder: Finder
    @State private var find = ""
    private func size(_ m: SensorMode) -> String { String(format: "%.2f × %.2f mm", m.w, m.h) }
    var body: some View {
        Sheet(title: L("Camera", "Κάμερα")) {
            List {
                if find.isEmpty {
                    if let c = finder.camera {
                        Section("\(c.maker) \(c.name)") {
                            ForEach(c.modes) { m in Row(title: m.name, detail: size(m), on: m.name == finder.modeName) { finder.s.mode = m.name } }
                        }
                    } else {
                        Section(L("My Camera", "Δική μου")) {
                            NumberField(title: L("Sensor width", "Πλάτος αισθητήρα"), unit: "mm", value: $finder.s.customW, range: 3...80)
                            NumberField(title: L("Sensor height", "Ύψος αισθητήρα"), unit: "mm", value: $finder.s.customH, range: 2...60)
                        }
                    }
                }
                ForEach(Gear.makers, id: \.self) { k in
                    let list = Gear.cameras.filter { $0.maker == k && (find.isEmpty || "\($0.maker) \($0.name)".localizedCaseInsensitiveContains(find)) }
                    if !list.isEmpty {
                        Section(k) {
                            ForEach(list) { c in
                                Row(title: c.name, detail: size(c.modes[0]), on: c.id == finder.s.camera) { finder.s.camera = c.id; finder.s.mode = c.modes[0].name; find = "" }
                            }
                        }
                    }
                }
                if find.isEmpty {
                    Section { Row(title: L("My Camera", "Δική μου"), detail: L("Any sensor, by its size", "Όποιος αισθητήρας, με τις διαστάσεις του"), on: finder.camera == nil) { finder.s.camera = Gear.customID } }
                }
            }
            .searchable(text: $find, placement: .navigationBarDrawer(displayMode: .always), prompt: L("Find a camera", "Βρες κάμερα"))
        }
    }
}

// MARK: lens

struct LensPage: View {
    @EnvironmentObject var finder: Finder
    @State private var new = ""
    private func squeeze(_ v: Double) -> String { v == 1 ? L("Spherical", "Σφαιρικός") : "\(mm(v))x" }
    var body: some View {
        Sheet(title: L("Lens", "Φακός")) {
            List {
                Section {
                    NumberField(title: L("Focal length", "Εστιακή απόσταση"), unit: "mm", value: $finder.s.focal, range: 4...600)
                    Picker(L("Squeeze", "Αναμορφικός"), selection: $finder.s.squeeze) { ForEach(Gear.squeezes, id: \.self) { Text(squeeze($0)).tag($0) } }
                    Picker(L("Extender", "Extender"), selection: $finder.s.extender) {
                        ForEach(Gear.extenders, id: \.self) { Text($0 == 1 ? L("None", "Κανένας") : $0 < 1 ? "×\(mm($0)) speed booster" : "×\(mm($0))").tag($0) }
                    }
                }
                Section(L("Lens set", "Σετ φακών")) {
                    ForEach(Gear.lensSets) { l in
                        Row(title: l.name, detail: l.focals.map(mm).joined(separator: ", "), on: l.id == finder.s.lensSet) { finder.use(set: l.id) }
                    }
                }
                Section(L("My Lenses", "Οι φακοί μου")) {
                    Row(title: L("Use my lenses", "Με τους δικούς μου φακούς"), on: finder.s.lensSet == Gear.myLenses) { if !finder.s.myLenses.isEmpty { finder.use(set: Gear.myLenses) } }
                    ForEach(finder.s.myLenses.sorted(), id: \.self) { f in
                        HStack {
                            Text("\(mm(f)) mm")
                            Spacer()
                            if finder.s.myLenses.count > 1 {
                                Button { finder.s.myLenses.removeAll { $0 == f } } label: { Image(systemName: "trash.fill") }
                                    .buttonStyle(.borderless).foregroundStyle(Theme.muted).accessibilityLabel(L("Remove", "Αφαίρεση"))
                            }
                        }
                    }
                    HStack {
                        TextField(L("Add, in mm", "Πρόσθεσε, σε mm"), text: $new).keyboardType(.decimalPad)
                        Button {
                            if let v = decimal(new), (4...600).contains(v) { if !finder.s.myLenses.contains(v) { finder.s.myLenses.append(v) }; new = "" }
                        } label: { Image(systemName: "plus.circle.fill").font(.title2) }
                            .buttonStyle(.borderless).accessibilityLabel(L("Add", "Προσθήκη"))
                    }
                }
            }
        }
    }
}

// MARK: frame

struct FramePage: View {
    @EnvironmentObject var finder: Finder
    var body: some View {
        Sheet(title: L("Frame", "Κάδρο")) {
            List {
                Section(L("Frame lines", "Frame lines")) {
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 84), spacing: 8)], spacing: 8) {
                        ForEach(Gear.ratios, id: \.name) { r in
                            Button { finder.s.ratio = r.value; tick() } label: { Text(r.value == 0 ? L("Sensor", "Αισθητ.") : r.name).frame(maxWidth: .infinity) }
                                .buttonStyle(PillGlass(on: abs(finder.s.ratio - r.value) < 0.001))
                        }
                    }
                    .padding(.vertical, 4)
                    NumberField(title: L("Own ratio", "Δική σου αναλογία"), unit: ": 1", value: $finder.s.ratio, range: 0.3...4)
                }
                Section {
                    Toggle(L("Camera on its side", "Κάμερα στο πλάι (κάθετο)"), isOn: $finder.s.vertical)
                    Toggle(L("Thirds", "Τρίτα"), isOn: $finder.s.thirds)
                    Toggle(L("Centre cross", "Σταυρός στο κέντρο"), isOn: $finder.s.cross)
                    Toggle(L("90% safe area", "Safe area 90%"), isOn: $finder.s.safe)
                    VStack(alignment: .leading) {
                        Text(L("Darkness outside the frame", "Σκοτάδι έξω από το κάδρο"))
                        Slider(value: $finder.s.shade, in: 0...1)
                    }
                }
            }
        }
    }
}

// MARK: settings

struct SettingsPage: View {
    @EnvironmentObject var finder: Finder
    @EnvironmentObject var camera: Camera
    @State private var distance = 3.0
    private var factor: Binding<Double> {
        Binding(get: { finder.s.factors[camera.lensID] ?? 1 }, set: { finder.s.factors[camera.lensID] = ($0 * 1000).rounded() / 1000 })
    }
    var body: some View {
        Sheet(title: L("Settings", "Ρυθμίσεις")) {
            List {
                Section {
                    Toggle(L("Save to Photos too", "Σώσε και στις Φωτογραφίες"), isOn: $finder.s.toPhotos)
                    VStack(alignment: .leading) {
                        HStack { Text(L("Exposure", "Έκθεση")); Spacer(); Text(String(format: "%+.1f EV", camera.bias)).foregroundStyle(Theme.muted).monospacedDigit() }
                        Slider(value: $camera.bias, in: -3...3, step: 0.5)
                    }
                }
                Section {
                    VStack(alignment: .leading) {
                        HStack { Text(L("Distance", "Απόσταση")); Spacer(); Text(String(format: "%.1f m", distance)).foregroundStyle(Theme.muted).monospacedDigit() }
                        Slider(value: $distance, in: 1...10, step: 0.5)
                    }
                    LabeledContent(L("The frame's width there", "Πλάτος κάδρου εκεί"), value: String(format: "%.2f m", finder.frame.w * distance))
                    LabeledContent(L("The frame's height there", "Ύψος κάδρου εκεί"), value: String(format: "%.2f m", finder.frame.h * distance))
                    VStack(alignment: .leading) {
                        HStack { Text(L("Correction", "Διόρθωση")); Spacer(); Text(String(format: "%+.1f%%", (factor.wrappedValue - 1) * 100)).foregroundStyle(Theme.muted).monospacedDigit() }
                        Slider(value: factor, in: 0.85...1.15, step: 0.005)
                    }
                    Button { finder.s.factors[camera.lensID] = nil } label: { Label(L("Back to iPhone's own", "Πίσω στην τιμή του iPhone"), systemImage: "arrow.counterclockwise") }
                        .disabled(finder.s.factors[camera.lensID] == nil)
                } header: { Text(L("Check it with a tape measure", "Έλεγχος με μεζούρα")) + Text(camera.lensName.isEmpty ? "" : " · \(camera.lensName)") }
                footer: { Text(L("Stand at this distance from a wall, square to it, and measure what the white frame takes in. If it takes in more than the width above, move the correction up; if less, down. Each lens of the phone keeps its own.",
                                 "Στάσου σε αυτή την απόσταση από έναν τοίχο, κάθετα, και μέτρα τι χωράει μέσα στο λευκό κάδρο. Αν χωράει περισσότερο από το πλάτος που γράφει, ανέβασε τη διόρθωση· αν λιγότερο, κατέβασέ την. Κάθε φακός του κινητού κρατάει τη δική του.")) }
                Section {
                    ForEach(camera.lenses, id: \.id) { l in LabeledContent(l.name, value: String(format: "%.1f°", l.degrees)) }
                } header: { Text(L("This iPhone's lenses", "Οι φακοί αυτού του iPhone")) }
            }
        }
    }
}

// MARK: shots

struct ShotsPage: View {
    @EnvironmentObject var shots: Shots
    @State private var asking = false
    @State private var renaming = false
    @State private var removing = false
    @State private var name = ""
    @State private var parcel: Parcel?
    @State private var making = false
    var body: some View {
        Sheet(title: shots.project.name) {
            ScrollView {
                if shots.here.isEmpty {
                    ContentUnavailableView(L("No shots yet", "Κανένα πλάνο ακόμα"), systemImage: "camera.viewfinder",
                                           description: Text(L("Press the red button and they come here.", "Πάτα το κόκκινο κουμπί και μαζεύονται εδώ."))).padding(.top, 60)
                }
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 160), spacing: 12)], spacing: 16) {
                    ForEach(Array(shots.here.enumerated()), id: \.element.id) { i, s in
                        NavigationLink { ShotPage(id: s.id) } label: { tile(i, s) }.buttonStyle(.plain)
                    }
                }
                .padding(16)
            }
            .background(Theme.bg)
            .toolbar {
                ToolbarItemGroup(placement: .topBarLeading) {
                    Menu {
                        Picker(L("Project", "Project"), selection: $shots.current) { ForEach(shots.projects) { Text($0.name).tag($0.id) } }
                        Button { name = ""; asking = true } label: { Label(L("New Project", "Νέο project"), systemImage: "plus") }
                        Button { name = shots.project.name; renaming = true } label: { Label(L("Rename", "Μετονομασία"), systemImage: "pencil") }
                        Button(role: .destructive) { removing = true } label: { Label(L("Delete Project", "Διαγραφή project"), systemImage: "trash.fill") }
                    } label: { Image(systemName: "folder.fill") }
                        .accessibilityLabel(L("Projects", "Projects"))
                    Button(action: pdf) { Image(systemName: "doc.richtext.fill") }.disabled(shots.here.isEmpty || making).accessibilityLabel(L("Shot list as PDF", "Shotlist σε PDF"))
                }
            }
            .alert(L("New Project", "Νέο project"), isPresented: $asking) {
                TextField(L("Name", "Όνομα"), text: $name)
                Button(L("Create", "Δημιουργία")) { shots.add(project: name) }
                Button(L("Cancel", "Άκυρο"), role: .cancel) {}
            }
            .alert(L("Rename", "Μετονομασία"), isPresented: $renaming) {
                TextField(L("Name", "Όνομα"), text: $name)
                Button(L("Save", "Αποθήκευση")) { shots.rename(name) }
                Button(L("Cancel", "Άκυρο"), role: .cancel) {}
            }
            .alert(L("Delete \(shots.project.name) and its \(shots.here.count) shots?", "Διαγραφή του «\(shots.project.name)» με τα \(shots.here.count) πλάνα του;"), isPresented: $removing) {
                Button(L("Delete", "Διαγραφή"), role: .destructive) { shots.removeProject() }
                Button(L("Cancel", "Άκυρο"), role: .cancel) {}
            }
            .sheet(item: $parcel) { ShareView(items: $0.items).presentationDetents([.medium, .large]) }
        }
    }
    private func tile(_ i: Int, _ s: Shot) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            ShotPicture(shot: s, image: shots.thumb(s)).clipShape(RoundedRectangle(cornerRadius: 10))
            Text("\(i + 1). \(s.title.isEmpty ? L("Shot", "Πλάνο") : s.title)").font(.system(size: 14, weight: .semibold)).foregroundStyle(Theme.text).lineLimit(1)
            Text("\(s.lens) · \(s.ratio) · \(s.camera)").font(.system(size: 12)).foregroundStyle(Theme.muted).lineLimit(1)
        }
    }
    private func pdf() {
        making = true
        let list = shots.here, name = shots.project.name
        let files = Dictionary(uniqueKeysWithValues: list.map { ($0.id, shots.file($0).path) })
        DispatchQueue.global(qos: .userInitiated).async {
            let u = Paper.pdf(list, project: name) { UIImage(contentsOfFile: files[$0.id] ?? "") }
            DispatchQueue.main.async { making = false; if let u { parcel = Parcel(items: [u]) } }
        }
    }
}

struct ShotPicture: View {
    let shot: Shot
    let image: UIImage?
    var body: some View {
        ZStack {
            if let image { Image(uiImage: image).resizable() } else { Color.black }
            GeometryReader { g in
                let f = Paper.frameRect(shot, in: CGRect(origin: .zero, size: g.size))
                if shot.frameView != shot.sensorView {
                    Outside(hole: f.size).fill(.black.opacity(0.6), style: FillStyle(eoFill: true))
                    Rectangle().stroke(.white, lineWidth: 1).frame(width: f.width, height: f.height).position(x: g.size.width / 2, y: g.size.height / 2)
                }
            }
        }
        .aspectRatio(shot.sensorView.ratio, contentMode: .fit)
    }
}

struct ShotPage: View {
    let id: String
    @EnvironmentObject var shots: Shots
    @Environment(\.dismiss) private var dismiss
    @State private var title = ""
    @State private var note = ""
    @State private var full: UIImage?
    @State private var parcel: Parcel?
    @State private var removing = false
    private var shot: Shot? { shots.all.first { $0.id == id } }
    var body: some View {
        List {
            if let s = shot {
                Section { ShotPicture(shot: s, image: full).listRowInsets(EdgeInsets()) }
                Section {
                    TextField(L("Scene and shot", "Σκηνή και πλάνο"), text: $title).onChange(of: title) { save() }
                    TextField(L("Note", "Σημείωση"), text: $note, axis: .vertical).lineLimit(2...6).onChange(of: note) { save() }
                }
                Section {
                    LabeledContent(L("Camera", "Κάμερα"), value: s.camera)
                    LabeledContent(L("Mode", "Mode"), value: s.mode)
                    LabeledContent(L("Lens", "Φακός"), value: s.lens)
                    LabeledContent(L("Frame", "Κάδρο"), value: s.ratio)
                    LabeledContent(L("Angle of view", "Οριζόντια γωνία"), value: String(format: "%.1f°", s.degrees))
                    if let t = s.tilt { LabeledContent(L("Tilt", "Κλίση πάνω/κάτω"), value: String(format: "%+.0f°", t)) }
                    LabeledContent(L("Taken", "Λήψη"), value: s.date.formatted(date: .abbreviated, time: .shortened))
                }
            }
        }
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItemGroup(placement: .topBarTrailing) {
                Button { if let s = shot, let full { parcel = Parcel(items: [Paper.card(s, full, project: shots.project.name)]) } } label: { Image(systemName: "square.and.arrow.up.fill") }
                    .accessibilityLabel(L("Share", "Κοινοποίηση"))
                Button { removing = true } label: { Image(systemName: "trash.fill") }.accessibilityLabel(L("Delete", "Διαγραφή"))
            }
        }
        .alert(L("Delete this shot?", "Διαγραφή αυτού του πλάνου;"), isPresented: $removing) {
            Button(L("Delete", "Διαγραφή"), role: .destructive) { if let s = shot { dismiss(); shots.remove(s) } }
            Button(L("Cancel", "Άκυρο"), role: .cancel) {}
        }
        .sheet(item: $parcel) { ShareView(items: $0.items).presentationDetents([.medium, .large]) }
        .onAppear { if let s = shot, full == nil { title = s.title; note = s.note; full = shots.picture(s) } }
    }
    private func save() { if var s = shot { s.title = title; s.note = note; shots.update(s) } }
}
