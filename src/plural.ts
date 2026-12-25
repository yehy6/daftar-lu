// Format Arabic counts using CLDR rules, including counts above 100.
type Forms = {
  zero: string
  one: string
  two: string
  few: string
  many: string
  other: string
}

const rules = new Intl.PluralRules("ar")

function formatCount(n: number, forms: Forms): string {
  const rule = rules.select(n)
  const noun = forms[rule]
  if (rule === "zero" || rule === "one" || rule === "two") return noun
  return `${n} ${noun}`
}

export const countFiles = (n: number) => formatCount(n, {
  zero: "لا ملفات",
  one: "ملف واحد",
  two: "ملفان",
  few: "ملفات",
  many: "ملفًا",
  other: "ملف",
})

export const countPages = (n: number) => formatCount(n, {
  zero: "لا صفحات",
  one: "صفحة واحدة",
  two: "صفحتان",
  few: "صفحات",
  many: "صفحة",
  other: "صفحة",
})
