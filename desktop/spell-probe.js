ObjC.import('AppKit')
function run(argv) {
  var w = argv[0], lang = argv[1] || ''
  var c = $.NSSpellChecker.sharedSpellChecker
  var g = c.guessesForWordRangeInStringLanguageInSpellDocumentWithTag($.NSMakeRange(0, w.length), $(w), lang ? $(lang) : $(), 0)
  if (!g || g.isNil()) return ''
  return ObjC.deepUnwrap(g).slice(0, 5).join('\n')
}
