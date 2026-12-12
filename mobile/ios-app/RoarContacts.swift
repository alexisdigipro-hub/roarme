// RoarMe's contacts into the iPhone's own Contacts, both new and changed (Alex, 12 Dec 2026, two-way contact sync).
// RoarContacts.save { id?, contact } writes one contact: with id (the iPhone contact it is bound to) it updates that
// very contact in place (CNSaveRequest update), keeping whatever the iPhone holds that RoarMe does not know (notes,
// photo, ringtone); without id, or when that contact is gone, it adds a new one. Answers { id } (the contact's
// identifier, which the page keeps as roar_book.phone_id). Nothing is ever deleted from the iPhone.
import Foundation
import Contacts
import Capacitor

@objc(RoarContactsPlugin)
public class RoarContactsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "RoarContactsPlugin"
    public let jsName = "RoarContacts"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "save", returnType: CAPPluginReturnPromise),
    ]
    private let store = CNContactStore()

    private static let keys: [CNKeyDescriptor] = [
        CNContactGivenNameKey, CNContactFamilyNameKey, CNContactOrganizationNameKey, CNContactJobTitleKey,
        CNContactPhoneNumbersKey, CNContactEmailAddressesKey, CNContactUrlAddressesKey, CNContactPostalAddressesKey,
        CNContactBirthdayKey,
    ].map { $0 as CNKeyDescriptor }

    private func label(_ s: String?) -> String {
        switch (s ?? "").lowercased() {
        case "mobile", "cell": return CNLabelPhoneNumberMobile
        case "iphone": return CNLabelPhoneNumberiPhone
        case "main": return CNLabelPhoneNumberMain
        case "home": return CNLabelHome
        case "work": return CNLabelWork
        case "school": return CNLabelSchool
        default: return CNLabelOther
        }
    }

    @objc func save(_ call: CAPPluginCall) {
        guard let c = call.getObject("contact") else { call.reject("no contact"); return }
        let run = { [weak self] in
            guard let self = self else { return }
            do {
                var existing: CNMutableContact? = nil
                if let id = call.getString("id"), !id.isEmpty {
                    if let found = try? self.store.unifiedContact(withIdentifier: id, keysToFetch: RoarContactsPlugin.keys) {
                        existing = found.mutableCopy() as? CNMutableContact
                    }
                }
                let m = existing ?? CNMutableContact()
                let name = c["name"] as? [String: Any] ?? [:]
                m.givenName = name["given"] as? String ?? ""
                m.familyName = name["family"] as? String ?? ""
                let org = c["organization"] as? [String: Any] ?? [:]
                m.organizationName = org["company"] as? String ?? ""
                m.jobTitle = org["jobTitle"] as? String ?? ""
                m.phoneNumbers = (c["phones"] as? [[String: Any]] ?? []).compactMap { p in
                    guard let n = p["number"] as? String, !n.isEmpty else { return nil }
                    return CNLabeledValue(label: self.label(p["label"] as? String), value: CNPhoneNumber(stringValue: n))
                }
                m.emailAddresses = (c["emails"] as? [[String: Any]] ?? []).compactMap { e in
                    guard let a = e["address"] as? String, !a.isEmpty else { return nil }
                    return CNLabeledValue(label: self.label(e["label"] as? String), value: a as NSString)
                }
                m.urlAddresses = (c["urls"] as? [String] ?? []).filter { !$0.isEmpty }.map {
                    CNLabeledValue(label: CNLabelURLAddressHomePage, value: $0 as NSString)
                }
                m.postalAddresses = (c["postalAddresses"] as? [[String: Any]] ?? []).map { a in
                    let p = CNMutablePostalAddress()
                    p.street = a["street"] as? String ?? ""
                    p.city = a["city"] as? String ?? ""
                    p.postalCode = a["postcode"] as? String ?? ""
                    p.country = a["country"] as? String ?? ""
                    return CNLabeledValue(label: self.label(a["label"] as? String), value: p.copy() as! CNPostalAddress)
                }
                if let b = c["birthday"] as? [String: Any], let d = b["day"] as? Int, let mo = b["month"] as? Int {
                    var dc = DateComponents(); dc.day = d; dc.month = mo
                    if let y = b["year"] as? Int { dc.year = y }
                    m.birthday = dc
                }
                let req = CNSaveRequest()
                if existing != nil { req.update(m) } else { req.add(m, toContainerWithIdentifier: nil) }
                try self.store.execute(req)
                call.resolve(["id": m.identifier, "updated": existing != nil])
            } catch {
                call.reject(error.localizedDescription)
            }
        }
        let status = CNContactStore.authorizationStatus(for: .contacts)
        if status == .authorized || (status.rawValue == 4) { DispatchQueue.global(qos: .userInitiated).async(execute: run); return }
        store.requestAccess(for: .contacts) { ok, _ in
            if ok { DispatchQueue.global(qos: .userInitiated).async(execute: run) } else { call.reject("Contacts not allowed") }
        }
    }
}
