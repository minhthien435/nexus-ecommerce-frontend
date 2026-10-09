import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { landingApi } from '@/api'
import Logo from '@/components/common/Logo'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/hooks/useAuth'
import './Header.css'

export default function Header() {
  const [keywords, setKeywords] = useState([])
  const { user, status, logout } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    landingApi.getTrendingKeywords().then(setKeywords).catch(() => setKeywords([]))
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate(ROUTES.login)
  }

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <Logo />

        <form className="site-search" role="search" onSubmit={(e) => e.preventDefault()}>
          <div className="site-search__box">
            <input type="search" placeholder="Search products, auctions, sellers..." aria-label="Search" />
            <button type="submit" className="btn btn-primary btn-sm" aria-label="Search">
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2.2" />
                <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {keywords.length > 0 && (
            <div className="site-search__trending">
              <span>Trending:</span>
              {keywords.map((keyword) => (
                <Link key={keyword} to={`${ROUTES.search}?keyword=${encodeURIComponent(keyword)}`}>
                  {keyword}
                </Link>
              ))}
            </div>
          )}
        </form>

        <nav className="site-header__nav">
          <a href={`${ROUTES.home}#auctions`} className="site-header__live">
            <span className="live-dot" />
            Live Auctions
          </a>

          {status === 'authenticated' ? (
            <>
              <span className="site-header__user">Hi, {user.fullName}</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to={ROUTES.login} className="btn btn-secondary btn-sm">
                Log in
              </Link>
              <Link to={ROUTES.register} className="btn btn-primary btn-sm">
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
