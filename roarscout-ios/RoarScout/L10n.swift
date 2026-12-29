import Foundation

// English, with Greek beside it, by the phone's own language
let isGreek = (Locale.preferredLanguages.first ?? "en").hasPrefix("el")
func L(_ en: String, _ el: String) -> String { isGreek ? el : en }
