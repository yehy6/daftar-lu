import assert from "node:assert/strict"
import { countFiles, countPages } from "../src/plural"

assert.deepEqual([0, 1, 2, 3, 10, 11, 100, 101, 103, 111].map(countFiles), [
  "لا ملفات", "ملف واحد", "ملفان", "3 ملفات", "10 ملفات", "11 ملفًا",
  "100 ملف", "101 ملف", "103 ملفات", "111 ملفًا",
])
assert.deepEqual([0, 1, 2, 3, 10, 11, 100, 102, 103, 111].map(countPages), [
  "لا صفحات", "صفحة واحدة", "صفحتان", "3 صفحات", "10 صفحات", "11 صفحة",
  "100 صفحة", "102 صفحة", "103 صفحات", "111 صفحة",
])
console.log("PASS Arabic file and page counts, including counts over 100")
