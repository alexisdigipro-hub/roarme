// the names of the legal pages; their words are legal.jsx, fetched when one is opened
import { locale } from './i18n.js'
const T = { privacy: ['Privacy Policy', 'Πολιτική Απορρήτου'], terms: ['Terms of Service', 'Όροι Χρήσης'] }
export const legalTitle = (doc) => T[doc]?.[locale() === 'el-GR' ? 1 : 0] || ''
