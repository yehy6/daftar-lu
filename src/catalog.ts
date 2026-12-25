export const faculties = [
  "الفنون الجميلة والعمارة",
  "العلوم الطبية",
  "الحقوق والعلوم السياسية والإدارية",
  "العلوم",
  "العلوم الاقتصادية وإدارة الأعمال",
  "التكنولوجيا",
  "الهندسة",
  "الآداب والعلوم الإنسانية",
  "الإعلام",
  "التربية",
  "الصحة العامة",
  "طب الأسنان",
  "الصيدلة",
  "الزراعة",
  "السياحة وإدارة الفنادق",
  "معهد العلوم الاجتماعية",
  "المعاهد العليا للدكتوراه",
]
export const kinds = ["ملخّصات", "أبحاث", "نماذج امتحانات", "محاضرات", "مشاريع"]
export const languages = ["العربية", "الإنجليزية", "الفرنسية", "متعدّد اللغات"]
export const covers = ["عمارة", "تشريح", "مختبر", "قانون", "برمجة", "اقتصاد", "فلسفة", "هندسة"]
export const grades = [
  "كل السنوات",
  "السنة الأولى",
  "السنة الثانية",
  "السنة الثالثة",
  "السنة الرابعة",
  "السنة الخامسة",
  "السنة السادسة",
  "السنة السابعة",
  "دراسات عليا",
]
export const price = (cents: number) => (cents ? "$" + (cents / 100).toFixed(2) : "مجاني")
export const faculty = (name: string) =>
  name.startsWith("معهد") || name.startsWith("المعاهد") ? name : "كلية " + name
export type Product = {
  featured: number
  id: string
  title: string
  faculty: string
  kind: string
  year: number
  lang: string
  pages: number
  cover: number
  author: string
  description: string
  preview: string
  cents: number
  status: string
  created: number
  withdrawn?: boolean
  archive_requested?: boolean
  downloads?: number
  rating?: number | null
  sales?: number
  gross?: number
  uni: string
  major: string
}
export type Publisher = {
  share_bps: number | null
  role: string
  uid: string
  email: string
  name: string
  faculty: string
  bio: string
  status: string
}
export type Order = {
  id: string
  state: string
  cents: number
  created: number
  url?: string
  mode: string
  titles: string
}
export type Issue = {
  delivery?: "stored" | "accepted" | "activation" | "failed"
  uid?: string
  id: string
  email: string
  content: string
  created: number
  resolved: number
}
export type EventLog = {
  id: string
  actor: string
  operation: string
  subject: string
  detail: string
  created: number
}
export type Store = {
  universityList: string[]
  majorOptions: string[]
  user: null | {
    memberId?: string
    local?: boolean
    owner: boolean
    admin: boolean
    name: string
    email: string
  }
  payment: string
  catalog: Product[]
  mine: Product[]
  own: Product[]
  publisher: Publisher | null
  orders: Order[]
  saved: string[]
  cart: string[]
  prefs: Preferences
  admin?: {
    allowOtherAdmins: boolean
    events: EventLog[]
    publishers: Publisher[]
    files: Product[]
    issues: Issue[]
    orders: Order[]
  }
}

export const programs: Record<string, string[]> = Object.fromEntries(
  [
    [
      "الهندسة المعمارية",
      "الفنون التشكيلية",
      "الفنون التطبيقية",
      "التصميم الداخلي",
      "الفنون المسرحية",
      "السينما والتلفزيون",
    ],
    ["الطب البشري"],
    ["الحقوق", "العلوم السياسية", "العلوم الإدارية"],
    ["الرياضيات", "المعلوماتية", "الفيزياء", "الكيمياء", "علوم الحياة", "الإلكترونيك", "الإحصاء"],
    ["إدارة الأعمال", "الاقتصاد", "المحاسبة", "التسويق", "التمويل والمصارف", "نظم المعلومات الإدارية"],
    ["المعلوماتية الإدارية", "هندسة الشبكات", "الهندسة الصناعية", "الهندسة المدنية"],
    [
      "الهندسة المدنية",
      "الهندسة الميكانيكية",
      "الهندسة الكهربائية",
      "هندسة الاتصالات",
      "الهندسة الكيميائية",
    ],
    [
      "اللغة العربية",
      "اللغة الفرنسية",
      "اللغة الإنجليزية",
      "الترجمة",
      "الفلسفة",
      "التاريخ",
      "الجغرافيا",
      "علم النفس",
    ],
    ["الصحافة", "العلاقات العامة", "الإعلان", "إدارة المعلومات"],
    ["التعليم الأساسي", "التربية الخاصة", "التربية الرياضية", "رياض الأطفال"],
    ["التمريض", "العلاج الفيزيائي", "علوم المختبرات", "التغذية", "القبالة", "العمل الصحي الاجتماعي"],
    ["طب الأسنان"],
    ["الصيدلة"],
    ["الهندسة الزراعية", "الطب البيطري"],
    ["السياحة", "إدارة الفنادق", "الإرشاد السياحي"],
    ["علم الاجتماع", "الأنثروبولوجيا", "الديموغرافيا"],
    [
      "العلوم والتكنولوجيا",
      "الآداب والعلوم الإنسانية والاجتماعية",
      "الحقوق والعلوم السياسية والإدارية والاقتصادية",
    ],
  ].map((a, i) => [faculties[i], a]),
)
export type Preferences = { nickname: string; faculty: string; uni: string; major: string; year: number }
export const blank: Preferences = {
  nickname: "",
  uni: "الجامعة اللبنانية",
  faculty: "",
  major: "",
  year: 0,
}
export const universities = [
  "الجامعة اللبنانية",
  "الجامعة الأميركية في بيروت",
  "الجامعة اللبنانية الأميركية",
  "جامعة بيروت العربية",
  "جامعة القديس يوسف",
  "جامعة البلمند",
  "الجامعة اللبنانية الدولية",
  "جامعة الروح القدس – الكسليك",
  "جامعة اللويزة",
  "الجامعة الأنطونية",
  "جامعة الجنان",
  "جامعة طرابلس",
  "جامعة المدينة",
  "جامعة الشرق الأوسط",
  "الجامعة العربية المفتوحة",
  "جامعة العلوم والآداب اللبنانية",
  "الجامعة الأميركية للعلوم والتكنولوجيا",
  "الجامعة الحديثة للإدارة والعلوم",
]
export const featured = [
  "الطب البشري",
  "الهندسة المعمارية",
  "الحقوق",
  "علوم الحياة",
  "إدارة الأعمال",
  "المعلوماتية",
  "الهندسة الميكانيكية",
  "الفلسفة",
]
export const majorList = [...new Set([...featured, ...Object.values(programs).flat()])]
export const college = (major: string) => faculties.find((f) => programs[f].includes(major)) || faculties[0]
export const artFor = (m: string) =>
  [1, 0, 3, 2, 5, 4, 7, 6][featured.indexOf(m)] ??
  [0, 1, 3, 2, 5, 4, 7, 6, 6, 6, 1, 1, 2, 2, 5, 6, 6][faculties.indexOf(college(m))]
export const uniOther = "جامعة أخرى"
export const empty: Store = {
  universityList: [],
  majorOptions: [],
  user: null,
  payment: "off",
  catalog: [],
  mine: [],
  own: [],
  orders: [],
  publisher: null,
  saved: [],
  cart: [],
  prefs: blank,
}
type Totals = { gross: number; units: number; orders: number }
export type Report = {
  months: (Totals & { start: number; month: string })[]
  majors: (Totals & { name: string })[]
  publishers: (Totals & { uid: string; name: string; due: number; missing: number })[]
}

export function canPublish(d: Store) {
  return (
    !!d.user && (d.user.admin || (d.publisher?.status === "approved" && d.publisher.email === d.user.email))
  )
}
export function canOpenPanel(d: Store, view: string) {
  if (view === "admin") return !!d.user?.admin
  if (view === "team" || view === "upload") return canPublish(d)
  if (view === "invitation") return !!d.user && !d.user.local && d.publisher?.status === "invited"
  return true
}
