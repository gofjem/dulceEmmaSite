import { useEffect, useRef, useState } from 'react'
import { ShoppingBag, Star } from 'lucide-react'
import { getProductos } from '../services/api'

const formatPrecio = (n) => `$${n.toLocaleString('es-CL')}`

const DISP_STYLES = {
  'Disponible':  'bg-green-100 text-green-700',
  'Agotado':     'bg-red-100 text-red-700',
  'Por encargo': 'bg-amber-100 text-amber-800',
}

const GRUPOS = [
  { label: 'Tortas & Postres', cats: ['Torta', 'Brownie', 'Postres Artesanales'] },
  { label: 'Galletas',         cats: ['Cookie'] },
]

function ProductCard({ producto, index }) {
  const ref = useRef(null)
  const [selectedVar, setSelectedVar] = useState(0)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => {
            entry.target.classList.add('visible')
          }, index * 100)
        }
      },
      { threshold: 0.1 }
    )
    if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
  }, [index])

  const vars = producto.variaciones
  const activeImg = vars?.length > 0 && vars[selectedVar]?.imagen ? vars[selectedVar].imagen : producto.imagen
  const activeImgWebP = activeImg?.replace(/\.(png|jpe?g)$/i, '.webp')
  const activePrecio = vars?.length > 0 ? vars[selectedVar].precio : producto.precio

  return (
    <div ref={ref} className="reveal card-hover bg-white rounded-2xl overflow-hidden shadow-md group">
      {/* Image */}
      <div className="relative overflow-hidden h-52">
        {activeImg ? (
          <picture>
            <source srcSet={activeImgWebP} type="image/webp" />
            <img
              src={activeImg}
              alt={producto.nombre}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            />
          </picture>
        ) : (
          <div className="w-full h-full bg-crema flex items-center justify-center">
            <ShoppingBag size={40} className="text-dorado/40" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-chocolate/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        <span className="absolute top-3 left-3 bg-dorado text-chocolate text-xs font-montserrat font-semibold px-3 py-1 rounded-full">
          {producto.tag}
        </span>
        <span className="absolute top-3 right-3 text-2xl">{producto.emoji}</span>
      </div>

      {/* Content */}
      <div className="p-5">
        <div className="flex items-start justify-between mb-2">
          <h3 className="font-playfair text-lg text-chocolate font-semibold leading-tight">
            {producto.nombre}
          </h3>
          <div className="flex items-center gap-0.5 shrink-0 ml-2">
            {[...Array(5)].map((_, i) => (
              <Star key={i} size={12} className="fill-dorado text-dorado" />
            ))}
          </div>
        </div>

        <p className="font-montserrat text-cafe/80 text-sm leading-relaxed mb-4">
          {producto.descripcion}
        </p>

        <span className={`inline-block text-xs font-montserrat font-semibold px-2.5 py-0.5 rounded-full mb-3 ${DISP_STYLES[producto.disponibilidad] ?? DISP_STYLES['Disponible']}`}>
          {producto.disponibilidad ?? 'Disponible'}
        </span>

        {vars?.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {vars.map((v, vi) => (
              <button
                key={vi}
                type="button"
                onClick={() => setSelectedVar(vi)}
                className={`text-xs font-montserrat px-3 py-1 rounded-full border transition-colors ${
                  selectedVar === vi
                    ? 'bg-cafe text-white border-cafe'
                    : 'bg-white text-cafe border-cafe/30 hover:border-cafe'
                }`}
              >
                {v.nombre}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="font-playfair text-2xl text-cafe font-bold">{formatPrecio(activePrecio)}</span>
          <a
            href="#pedidos"
            className="flex items-center gap-2 bg-rosa/40 hover:bg-cafe hover:text-crema text-cafe text-sm font-montserrat font-semibold px-4 py-2 rounded-full transition-all duration-300"
          >
            <ShoppingBag size={15} />
            Pedir
          </a>
        </div>
      </div>
    </div>
  )
}

export default function Catalogo() {
  const titleRef = useRef(null)
  const [productos, setProductos] = useState([])

  useEffect(() => {
    getProductos().then(setProductos).catch(console.error)
  }, [])

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) entry.target.classList.add('visible') },
      { threshold: 0.1 }
    )
    if (titleRef.current) observer.observe(titleRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <section id="catalogo" className="py-20 md:py-28 bg-crema">
      <div className="max-w-6xl mx-auto px-4">
        {/* Header */}
        <div ref={titleRef} className="reveal text-center mb-14">
          <p className="font-montserrat text-cafe tracking-widest uppercase text-sm mb-2">✦ Nuestros postres ✦</p>
          <h2 className="section-title">Catálogo Artesanal</h2>
          <div className="gold-line" />
          <p className="font-montserrat text-cafe/70 mt-4 max-w-lg mx-auto text-sm md:text-base">
            Cada postre es elaborado a pedido con ingredientes frescos y seleccionados con cariño.
          </p>
        </div>

        {/* Grupos por categoría */}
        {GRUPOS.map((grupo) => {
          const items = productos.filter(p => grupo.cats.includes(p.categoria))
          if (!items.length) return null
          return (
            <div key={grupo.label} className="mb-14 last:mb-0">
              <div className="flex items-center gap-4 mb-8">
                <h3 className="font-playfair text-xl md:text-2xl text-chocolate font-semibold shrink-0">
                  {grupo.label}
                </h3>
                <div className="flex-1 h-px bg-dorado/30" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
                {items.map((p, i) => (
                  <ProductCard key={p.id} producto={p} index={i} />
                ))}
              </div>
            </div>
          )
        })}

        {/* Productos sin categoría reconocida */}
        {(() => {
          const todasCats = GRUPOS.flatMap(g => g.cats)
          const huerfanos = productos.filter(p => !todasCats.includes(p.categoria))
          if (!huerfanos.length) return null
          return (
            <div className="mb-14">
              <div className="flex items-center gap-4 mb-8">
                <h3 className="font-playfair text-xl md:text-2xl text-chocolate font-semibold shrink-0">Otros</h3>
                <div className="flex-1 h-px bg-dorado/30" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
                {huerfanos.map((p, i) => <ProductCard key={p.id} producto={p} index={i} />)}
              </div>
            </div>
          )
        })()}

        <div className="text-center mt-12">
          <a href="#pedidos" className="btn-primary">
            Hacer un pedido especial ♥
          </a>
        </div>
      </div>
    </section>
  )
}
