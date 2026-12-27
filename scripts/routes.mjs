import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
const home = readFileSync("dist/index.html", "utf8")
const routes = {
  explore: "استكشف الملفات",
  signup: "إنشاء حساب",
  login: "تسجيل الدخول",
  library: "مكتبتي",
  contact: "تواصل معنا",
  publish: "مساحة النشر",
  cart: "سلّة المشتريات",
  admin: "لوحة الإدارة",
  profile: "الملف الشخصي",
  saved: "المفضّلة",
  account: "حسابي",
  orders: "طلباتي",
  privacy: "الخصوصية والاستخدام",
}
mkdirSync("dist/routes", { recursive: true })
for (const [slug, name] of Object.entries(routes)) {
  const page = home
    .replaceAll("دَفتر | مكتبتك الجامعيّة", name + " | دَفتر")
    .replaceAll('https://daftar-lu.netlify.app/"', "https://daftar-lu.netlify.app/" + slug + '"')
    .replaceAll(
      "مكتبة جامعية للطلّاب تجمع الملخّصات والأبحاث ونماذج الامتحانات حسب الجامعة والاختصاص والسنة.",
      slug === "explore"
        ? "ابحث عن المراجع والملخصات حسب جامعتك واختصاصك والسنة ونوع الملف ولغته."
        : name + " في مكتبة دَفتر الجامعية.",
    )
  writeFileSync(
    "dist/routes/" + slug + ".html",
    ["explore", "contact", "privacy"].includes(slug) ? page : page.replace("index,follow", "noindex,nofollow"),
  )
}
