"use client"
import Reports from "./reports"
import { useState } from "react"
import {
  ShieldCheck,
  CloudUpload,
  CreditCard,
  Download,
  Mail,
  Inbox,
  Eye,
  FilePlus2,
  RefreshCw,
} from "lucide-react"
import { FileInfo, fileUrl, Empty, labels } from "./components"
import { price, type Store, type Product, type Order } from "./catalog"
export type Send = (
  data: FormData | Record<string, unknown>,
  message?: string,
  next?: string,
) => Promise<boolean>
const op: Record<string, string> = {
  editDraft: "تعديل ملف",
  deleteDraft: "حذف مسوّدة",
  withdraw: "سحب من المراجعة",
  resubmit: "إعادة للمراجعة",
  requestArchive: "طلب أرشفة",
  share: "تحديد حصة الناشر",
  submit: "رفع ملف",
  addMember: "إضافة عضو",
  reviewPublisher: "مراجعة عضوية",
  role: "تعديل صلاحية",
  removeMember: "إزالة عضو",
  reviewFile: "مراجعة ملف",
  feature: "تمييز ملف",
  publisher: "ناشر",
  admin: "مسؤول",
  on: "مفعّل",
  off: "متوقّف",
}
const date = (n: number) =>
  new Date(n).toLocaleDateString("ar-LB", { year: "numeric", month: "short", day: "numeric" })
export function Orders({ orders, send, admin = false }: { orders: Order[]; send: Send; admin?: boolean }) {
  return orders.length ? (
    <div className="stack">
      {orders.map((o) => (
        <div className="box" key={o.id}>
          <div className="row">
            <b>{labels[o.state]}</b>
            <strong dir="auto">{price(o.cents)}</strong>
          </div>
          <p>{o.titles}</p>
          <small>
            {date(o.created)} · {o.mode === "live" ? "Visa" : o.mode === "free" ? "مجاني" : "تجريبي"}
          </small>
          <small className="code" dir="ltr">
            {o.id}
          </small>
          <div className="actions">
            {o.url && o.state === "pending" && !admin && (
              <a className="primary" target="_top" href={o.url}>
                متابعة الدفع
              </a>
            )}
            {["live", "test"].includes(o.mode) && (
              <button
                className="secondary"
                onClick={() => send({ action: "verify", id: o.id }, "تمّت مراجعة حالة الطلب")}
              >
                <RefreshCw />
                تحقّق من الحالة
              </button>
            )}
            {o.state === "demo" && (
              <button
                className="secondary"
                onClick={() => send({ action: "clearDemo", id: o.id }, "ألغيت التجربة")}
              >
                إلغاء التجربة
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  ) : (
    <Empty title="لا توجد طلبات بعد" icon={<CreditCard />} />
  )
}
function Manuscripts({ files, admin, send }: { files: Product[]; admin?: boolean; send: Send }) {
  const [shown, set] = useState(""),
    [editing, edit] = useState("")
  if (!files.length) return <Empty title="لا توجد ملفات هنا بعد" />
  return (
    <div className="stack">
      {files.map((p) => (
        <div className="box" key={p.id}>
          <div className="row">
            <span className="tag">
              {p.withdrawn ? "مسوّدة مسحوبة" : p.archive_requested ? "طلب أرشفة" : labels[p.status]}
            </span>
            <strong dir="auto">{price(p.cents)}</strong>
          </div>
          <h3>{p.title}</h3>
          <small>
            {p.author} • {date(p.created)} • {p.sales || 0} مبيعات • الإجمالي{" "}
            <bdi>${((p.gross || 0) / 100).toFixed(2)}</bdi>
          </small>
          {shown === p.id && <FileInfo p={p} />}
          {editing === p.id && (p.status === "review" || p.status === "published") && !admin && (
            <form
              className="stack"
              onSubmit={async (ev) => {
                ev.preventDefault()
                const b = new FormData(ev.currentTarget)
                if (
                  await send(
                    {
                      action: "editDraft",
                      id: p.id,
                      title: b.get("title"),
                      cents: Math.round(Number(b.get("cost")) * 100),
                      description: b.get("description"),
                      preview: b.get("preview"),
                    },
                    "حُفظت التعديلات",
                  )
                )
                  edit("")
              }}
            >
              <label>
                العنوان
                <input name="title" required minLength={3} maxLength={100} defaultValue={p.title} />
              </label>
              <label>
                السعر بالدولار
                <input
                  name="cost"
                  type="number"
                  min={0}
                  max={500}
                  step=".01"
                  defaultValue={p.cents / 100}
                  required
                />
              </label>
              <label>
                الوصف
                <textarea
                  name="description"
                  required
                  minLength={15}
                  maxLength={1600}
                  defaultValue={p.description}
                />
              </label>
              <label>
                مقتطف المعاينة
                <textarea name="preview" required minLength={20} maxLength={1500} defaultValue={p.preview} />
              </label>
              <button className="primary">حفظ التعديلات</button>
              <button type="button" onClick={() => edit("")}>
                إلغاء
              </button>
            </form>
          )}
          <div className="actions">
            <button className="secondary" onClick={() => set(shown === p.id ? "" : p.id)}>
              <Eye />
              {p.id === shown ? "إخفاء" : "تفاصيل"}
            </button>
            <a className="secondary" download href={fileUrl(p)}>
              <Download />
              PDF
            </a>
            {!admin && p.status === "review" && editing !== p.id && (
              <>
                <button className="secondary" onClick={() => edit(p.id)}>
                  تعديل
                </button>
                <button
                  className="secondary"
                  onClick={() =>
                    send(
                      { action: p.withdrawn ? "resubmit" : "withdraw", id: p.id },
                      p.withdrawn ? "أُعيد الملف للمراجعة" : "سُحب الملف من المراجعة",
                    )
                  }
                >
                  {p.withdrawn ? "إعادة للمراجعة" : "سحب من المراجعة"}
                </button>
                <button
                  className="secondary warn"
                  onClick={() => {
                    if (confirm("حذف المسوّدة وملف PDF نهائيًا؟"))
                      send({ action: "deleteDraft", id: p.id }, "حُذفت المسوّدة")
                  }}
                >
                  حذف المسوّدة
                </button>
              </>
            )}
            {!admin && p.status === "published" && editing !== p.id && (
              <button className="secondary" onClick={() => edit(p.id)}>
                تعديل
              </button>
            )}
            {!admin && p.status === "published" && !p.archive_requested && (
              <button
                className="secondary"
                onClick={() => send({ action: "requestArchive", id: p.id }, "أُرسل طلب الأرشفة للإدارة")}
              >
                طلب أرشفة
              </button>
            )}
            {admin && p.status === "published" && (
              <button
                className="secondary"
                onClick={() =>
                  send(
                    { action: "feature", id: p.id, on: !p.featured },
                    p.featured ? "أزيل من المميّز" : "يظهر الآن في الملفات المميّزة",
                  )
                }
              >
                {p.featured ? "إلغاء التمييز" : "تمييز الملف"}
              </button>
            )}
            {admin &&
              (p.status === "published" ? (
                <button
                  className="secondary warn"
                  onClick={() =>
                    send({ action: "reviewFile", id: p.id, status: "archived" }, "تم سحب الملف من المتجر")
                  }
                >
                  أرشفة الملف
                </button>
              ) : (
                <>
                  <button
                    className="primary"
                    onClick={() =>
                      send({ action: "reviewFile", id: p.id, status: "published" }, "تم نشر الملف")
                    }
                  >
                    نشر
                  </button>
                  {p.status === "review" && (
                    <button
                      className="secondary warn"
                      onClick={() =>
                        send({ action: "reviewFile", id: p.id, status: "declined" }, "تم رفض الملف")
                      }
                    >
                      رفض
                    </button>
                  )}
                </>
              ))}
          </div>
        </div>
      ))}
    </div>
  )
}
export function Admin({ d, send, open }: { d: Store; send: Send; open: (s: string) => void }) {
  const [tab, set] = useState(d.user?.owner ? 0 : 1)
  const m = d.admin
  if (!m) return <p>جارٍ تحميل لوحة الإدارة…</p>
  const active = m.publishers.filter((x) => x.status === "approved").length
  const waiting = m.files.filter((p) => (p.status === "review" && !p.withdrawn) || p.archive_requested).length
  const income = m.files.reduce((s, p) => s + (p.gross || 0), 0)
  const unread = m.issues.filter((x) => !x.resolved).length
  return (
    <div className="stack">
      <div className="row">
        <span className="flex purple">
          <ShieldCheck />
          مسؤول المتجر
        </span>
        <button className="primary" onClick={() => open("upload")}>
          <FilePlus2 />
          إضافة ملف
        </button>
      </div>
      {tab !== 6 && (
        <div className="stats">
          <div>
            الناشرون المعتمدون<b>{active}</b>
          </div>
          <div>
            ملفات للمراجعة<b>{waiting}</b>
          </div>
          <div>
            إجمالي المبيعات<b dir="ltr">${(income / 100).toFixed(2)}</b>
          </div>
        </div>
      )}
      <div className="tabs">
        {[
          d.user?.owner ? "الفريق" : "",
          "الملفات",
          "الطلبات",
          "الدفع",
          "الرسائل" + (unread ? " (" + unread + ")" : ""),
          d.user?.owner ? "سجلّ النشاط" : "",
          d.user?.owner ? "التحليلات" : "",
        ].map(
          (t, i) =>
            t && (
              <button key={t} onClick={() => set(i)} aria-pressed={i === tab}>
                {t}
              </button>
            ),
        )}
      </div>
      {tab === 6 && d.user?.owner && <Reports members={m.publishers} send={send} />}
      {tab === 5 &&
        d.user?.owner &&
        (m.events.length ? (
          m.events.map((e) => (
            <div className="box" key={e.id}>
              <div className="row">
                <b>{op[e.operation] || e.operation}</b>
                <small>{new Date(e.created).toLocaleString("ar-LB")}</small>
              </div>
              <span>
                <bdi>{e.subject}</bdi>　{labels[e.detail] || op[e.detail] || e.detail}
              </span>
              <small>{e.actor}</small>
            </div>
          ))
        ) : (
          <Empty title="لا يوجد نشاط إداري بعد" />
        ))}
      {tab === 0 && d.user?.owner && <Team d={d} send={send} />}
      {tab === 1 && (
        <Manuscripts
          admin
          files={m.files
            .filter((p) => !p.withdrawn)
            .sort((a, b) => Number(b.archive_requested) - Number(a.archive_requested))}
          send={send}
        />
      )}
      {tab === 2 && <Orders admin orders={m.orders} send={send} />}
      {tab === 3 && (
        <>
          <div className="box">
            <h3 className="flex">
              <CreditCard />
              MontyPay · Visa
            </h3>
            <strong className="purple">
              {d.payment === "off"
                ? "الدفع الإلكتروني غير مفعّل"
                : d.payment === "test"
                  ? "بيئة اختبار للمسؤول"
                  : "الدفع الإلكتروني مفعّل"}
            </strong>
            <p>
              يتطلّب التفعيل حساب تاجر يقبل الدولار مع خدمة Checkout، ورابطًا عامًا لاستقبال إشعار الدفع. أدخل
              بيانات الربط في أسرار الاستضافة فقط.
            </p>
            <a
              className="secondary"
              href="https://mymonty.com.lb/business/online-payment-gateway"
              target="_blank"
              rel="noreferrer"
            >
              بوابة التاجر في لبنان
            </a>
          </div>
          <div className="note">
            <b>تجربة الشراء</b>
            <p>
              انشر ملفًا بسعر أعلى من صفر وأضفه إلى السلّة. اختر «تجربة الشراء» لتختبر تسليمه من دون خصم. يمكنك
              إلغاء التجربة من سجلّ الطلبات.
            </p>
          </div>
          <p>
            تُحتسب المبيعات المؤكّدة فقط، قبل الرسوم. تذهب المدفوعات إلى حساب تاجر المتجر، وتسوية مستحقات
            الناشرين تتمّ يدويًا.
          </p>
        </>
      )}
      {tab === 4 &&
        (m.issues.length ? (
          m.issues.map((i) => (
            <div key={i.id} className="box">
              <small>
                {date(i.created)} · <bdi>{i.email}</bdi> {i.uid?.startsWith("member-") && " · بريد غير مؤكّد"}
              </small>
              <p>{i.content}</p>
              <small>
                {
                  {
                    accepted: "قبِلَت خدمة البريد الرسالة",
                    activation: "بانتظار تفعيل بريد التواصل",
                    failed: "تعذّر تحويل الرسالة للبريد",
                    stored: "محفوظة في الموقع",
                  }[i.delivery || "stored"]
                }
              </small>
              <div className="actions">
                <a className="secondary" href={"mailto:" + i.email}>
                  <Mail />
                  ردّ بالبريد
                </a>
                {i.resolved ? (
                  <span>تمّت المعالجة</span>
                ) : (
                  <button
                    className="primary"
                    onClick={() => send({ action: "resolve", id: i.id }, "أُغلقت الرسالة")}
                  >
                    إغلاق الرسالة
                  </button>
                )}
              </div>
            </div>
          ))
        ) : (
          <Empty title="لا توجد رسائل" icon={<Mail />} />
        ))}
    </div>
  )
}
export function Publisher({ d, open, send }: { d: Store; open: (s: string) => void; send: Send }) {
  const p = d.publisher
  if (p?.status === "invited")
    return (
      <div className="stack">
        <h3>دعوة للانضمام إلى فريق دَفتر</h3>
        <p>
          دعاك مالك الموقع بصفتك {p.role === "admin" ? "مسؤولًا" : "ناشرًا"}. عند قبول الدعوة ستتمكّن من الدخول
          إلى مساحة الفريق.
        </p>
        <button
          className="primary"
          onClick={() => send({ action: "accept" }, "أصبحت الآن ضمن الفريق", "account")}
        >
          قبول الدعوة
        </button>
      </div>
    )
  if (d.user?.admin || p?.status === "approved")
    return (
      <div className="stack">
        <button className="primary" onClick={() => open("upload")}>
          <CloudUpload />
          رفع ملف جديد
        </button>
        <p>
          {d.user?.admin
            ? "تُنشر ملفات الإدارة مباشرة. يمكنك مراجعة جميع المنشورات من لوحة الإدارة."
            : "تراجع الإدارة كل ملف قبل نشره. يُظهر السجل إجمالي المبيعات قبل الرسوم، وتتمّ التسوية بالتنسيق مع الإدارة."}
        </p>
        <h3>ملفاتي المنشورة والمُرسلة</h3>
        <Manuscripts files={d.mine} send={send} />
      </div>
    )
  return null
}
export function Team({ d, send }: { d: Store; send: Send }) {
  const [show, toggle] = useState(false)
  const [direct, useDirect] = useState(true)
  const [find, search] = useState("")
  const delegate = d.admin!.allowOtherAdmins
  const people = d.admin!.publishers.filter((x) =>
    (x.name + x.email).toLowerCase().includes(find.toLowerCase()),
  )
  return (
    <div className="stack">
      <div className="row">
        <h3>فريق العمل</h3>
        <button className="primary" onClick={() => toggle(!show)}>
          {show ? "إغلاق النموذج" : "إضافة عضو"}
        </button>
      </div>
      {show && (
        <form
          className="box"
          onSubmit={async (e) => {
            e.preventDefault()
            if (
              await send(
                { action: "addMember", ...Object.fromEntries(new FormData(e.currentTarget)) },
                direct ? "تمّ منح صلاحية النشر لهذا الحساب." : "تمّت إضافة الدعوة للحساب المؤكّد.",
              )
            )
              toggle(false)
          }}
        >
          <label>
            اسم العضو
            <input name="name" minLength={2} maxLength={50} required />
          </label>
          <label>
            بريد تسجيل الدخول
            <input type="email" dir="ltr" name="email" required />
          </label>
          <label>
            طريقة الإضافة
            <select
              value={direct ? "member" : "verified"}
              onChange={(e) => useDirect(e.currentTarget.value === "member")}
            >
              <option value="member">منح حساب طالب صلاحية النشر</option>
              <option value="verified">دعوة حساب ببريد مؤكّد</option>
            </select>
          </label>
          {direct && (
            <label>
              معرّف حساب الطالب
              <input
                name="memberId"
                required
                dir="ltr"
                autoComplete="off"
                placeholder="member-…"
                maxLength={100}
              />
            </label>
          )}
          {delegate && !direct ? (
            <label>
              الدور
              <div className="select">
                <select name="role">
                  <option value="publisher">ناشر</option>
                  <option value="admin">مسؤول</option>
                </select>
              </div>
            </label>
          ) : (
            <input type="hidden" name="role" value="publisher" />
          )}
          <small>
            {direct
              ? "اطلب من الشخص الذي اخترته نسخ معرّف حسابه من «حسابي ← الملف الشخصي». تحقّق من هويّته ومن البريد قبل منح الصلاحية."
              : "تظهر الدعوة في «حسابي» بعد تسجيل الدخول بالحساب المؤكّد. لا تُرسل دعوة تلقائيّة بالبريد."}
          </small>
          <button className="primary">{direct ? "منح صلاحية النشر" : "إضافة الدعوة"}</button>
        </form>
      )}
      <div className="note">
        <b>إدارة الفريق لك وحدك.</b>
        <p>
          {delegate
            ? "المسؤول ينشر مباشرة ويراجع الملفات والطلبات والرسائل."
            : "تُضاف العضويات الجديدة بصلاحية ناشر فقط."}{" "}
          يرفع الناشر ملفاته بانتظار موافقتك.
        </p>
      </div>
      <div className="row">
        <b>{d.user?.name}</b>
        <span className="tag">المالك</span>
      </div>
      {d.admin!.publishers.length > 4 && (
        <input placeholder="ابحث بالاسم أو البريد" value={find} onChange={(e) => search(e.target.value)} />
      )}
      {people.map((p) => (
        <div className="box" key={p.uid}>
          <div className="row">
            <b>
              {p.name} · {p.role === "admin" ? "مسؤول" : "ناشر"}
            </b>
            <span className="tag">{labels[p.status]}</span>
          </div>
          <small>
            <bdi>{p.email}</bdi> {p.faculty}
          </small>
          {p.uid.startsWith("member-") && (
            <small className="warn">البريد غير مؤكّد. تحقّق من هوية العضو قبل منحه حقّ النشر.</small>
          )}
          {p.bio && <p>{p.bio}</p>}
          <div className="actions">
            {p.status !== "approved" && p.status !== "invited" && (
              <button
                className="primary"
                onClick={() =>
                  send({ action: "reviewPublisher", id: p.uid, status: "approved" }, "تم اعتماد العضو")
                }
              >
                قبول
              </button>
            )}
            {p.status === "pending" && (
              <button
                className="secondary warn"
                onClick={() =>
                  send({ action: "reviewPublisher", id: p.uid, status: "denied" }, "تم رفض الطلب")
                }
              >
                رفض
              </button>
            )}
            {delegate && ["approved", "invited", "pending"].includes(p.status) && (
              <button
                className="secondary"
                onClick={() => {
                  const admin = p.role !== "admin"
                  if (
                    !admin ||
                    confirm("منح " + p.name + " صلاحيات الإدارة بما فيها مراجعة الملفات والطلبات والرسائل؟")
                  )
                    send({ action: "role", id: p.uid, role: admin ? "admin" : "publisher" }, "حُدّث الدور")
                }}
              >
                {p.role === "admin" ? "تغيير إلى ناشر" : "تعيين كمسؤول"}
              </button>
            )}
            {p.status === "approved" && (
              <button
                className="secondary"
                onClick={() => {
                  if (confirm("إيقاف العضو وسحب ملفاته من البيع؟"))
                    send({ action: "reviewPublisher", id: p.uid, status: "suspended" }, "تم إيقاف العضو")
                }}
              >
                إيقاف
              </button>
            )}
            <button
              className="secondary warn"
              onClick={() => {
                if (
                  confirm(
                    "إزالة " + p.name + " من الفريق وسحب ملفاته من البيع؟ تبقى المشتريات السابقة محفوظة.",
                  )
                )
                  send({ action: "removeMember", id: p.uid }, "تمت إزالة العضو")
              }}
            >
              {p.status === "invited" ? "إلغاء الدعوة" : "إزالة"}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
