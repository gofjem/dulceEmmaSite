import { useEffect, lazy, Suspense, Component } from 'react'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import Catalogo from './components/Catalogo'
import Galeria from './components/Galeria'
import Nosotras from './components/Nosotras'
import Promociones from './components/Promociones'
import Pedidos from './components/Pedidos'
import Contacto from './components/Contacto'
import Footer from './components/Footer'
import WhatsAppButton from './components/WhatsAppButton'

const Admin = lazy(() => import('./components/Admin'))

class AdminErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(e) { return { error: e } }
  render() {
    if (this.state.error) return (
      <div className="min-h-screen flex items-center justify-center font-montserrat text-cafe">
        Error al cargar el panel.{' '}
        <button onClick={() => window.location.reload()} className="underline ml-1">Recargar</button>
      </div>
    )
    return this.props.children
  }
}

export default function App() {
  if (window.location.pathname === '/admin') return <AdminErrorBoundary><Suspense fallback={null}><Admin /></Suspense></AdminErrorBoundary>

  // Global scroll reveal
  useEffect(() => {
    const elements = document.querySelectorAll('.reveal')
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      elements.forEach(el => el.classList.add('visible'))
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add('visible')
        })
      },
      { threshold: 0.1 }
    )
    elements.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="min-h-screen">
      <Navbar />
      <main>
        <Hero />
        <Catalogo />
        <Promociones />
        <Galeria />
        <Nosotras />
        <Pedidos />
        <Contacto />
      </main>
      <Footer />
      <WhatsAppButton />
    </div>
  )
}
