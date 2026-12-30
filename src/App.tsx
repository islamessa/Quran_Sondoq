import { CalendarClock, ChartColumn, House, Plus, Settings as SettingsIcon } from 'lucide-react'
import { useEffect } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { useStore } from './data/store'
import { BoxDetail } from './pages/BoxDetail'
import { Boxes } from './pages/Boxes'
import { BoxForm } from './pages/BoxForm'
import { CollectForm } from './pages/CollectForm'
import { FollowUp } from './pages/FollowUp'
import { Home } from './pages/Home'
import { Log } from './pages/Log'
import { Reports } from './pages/Reports'
import { Settings } from './pages/Settings'
import { BoxIcon } from './ui/icons'
import { Empty, PageHead } from './ui/kit'

export function App() {
  const { boxes, data, user } = useStore()
  const { pathname } = useLocation()
  const due = boxes.filter((b) => b.level === 'due').length

  useEffect(() => {
    // المتصفحات الحديثة تعيد Promise من scrollTo، فلا نعيدها إلى React
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand">
          <BoxIcon size={26} />
          <span>
            <strong>صندوق القرآن</strong>
            <small>{data.settings.orgName}</small>
          </span>
        </Link>
        <Link to="/settings" className="me">
          <span>{user.name}</span>
          <SettingsIcon size={20} aria-hidden="true" />
          <span className="sr-only">الإعدادات</span>
        </Link>
      </header>

      <nav className="nav" aria-label="القائمة الرئيسية">
        <NavLink to="/" end>
          <House size={22} aria-hidden="true" /> الرئيسية
        </NavLink>
        <NavLink to="/boxes">
          <BoxIcon size={22} /> السقاطات
        </NavLink>
        <Link to="/collect" className="nav-collect">
          <span>
            <Plus size={26} aria-hidden="true" />
          </span>
          <b>
            تسجيل <i>تفريغ</i>
          </b>
        </Link>
        <NavLink to="/follow">
          <span className="nav-icon">
            <CalendarClock size={22} aria-hidden="true" />
            {due > 0 && (
              <span className="badge">
                {due}
                <span className="sr-only"> حان موعدها</span>
              </span>
            )}
          </span>
          المتابعة
        </NavLink>
        <NavLink to="/reports">
          <ChartColumn size={22} aria-hidden="true" /> التقارير
        </NavLink>
      </nav>

      <main className="main">
        <p className="demo-note">نسخة تجريبية: بياناتك محفوظة على هذا الجهاز فقط.</p>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/boxes" element={<Boxes />} />
          <Route path="/boxes/new" element={<BoxForm key="new" />} />
          <Route path="/boxes/:id" element={<BoxDetail />} />
          <Route path="/boxes/:id/edit" element={<BoxForm key="edit" />} />
          <Route path="/collect" element={<CollectForm />} />
          <Route path="/collect/:id" element={<CollectForm />} />
          <Route path="/follow" element={<FollowUp />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/log" element={<Log />} />
          <Route
            path="*"
            element={
              <>
                <PageHead title="صفحة غير موجودة" />
                <Empty title="لم نجد هذه الصفحة">
                  <Link className="btn" to="/">
                    الرئيسية
                  </Link>
                </Empty>
              </>
            }
          />
        </Routes>
      </main>
    </div>
  )
}
